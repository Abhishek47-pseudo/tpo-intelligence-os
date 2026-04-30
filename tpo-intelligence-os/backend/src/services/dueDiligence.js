/**
 * Due Diligence Agent Service
 * Uses Tavily for web research and LLM for Trust Score generation.
 */
import { chat } from './llm.js';
import { emitAgentEvent } from './agentEventBus.js';

const TAVILY_API = 'https://api.tavily.com/search';

/**
 * Research a company and return a structured due diligence report.
 * @param {string} companyName
 * @returns {Promise<DueDiligenceReport>}
 */
export async function runDueDiligence(companyName) {
  emitAgentEvent('DUE_DILIGENCE', 'info', `Starting due diligence for "${companyName}"...`);

  // --- Step 1: Tavily Web Research ---
  const queries = [
    `${companyName} Glassdoor reviews employee rating`,
    `${companyName} recent layoffs news 2024 2025`,
    `${companyName} office locations India Chandigarh North India hiring`,
    `${companyName} financial health funding revenue`,
  ];

  const searchResults = await Promise.allSettled(queries.map(tavilySearch));

  const rawContext = searchResults
    .filter((r) => r.status === 'fulfilled')
    .map((r, i) => `### Query ${i + 1}\n${r.value}`)
    .join('\n\n');

  emitAgentEvent('DUE_DILIGENCE', 'info', `Web research complete for "${companyName}". Generating Trust Score...`);

  // --- Step 2: LLM Analysis ---
  const systemPrompt = `You are a Corporate Due Diligence Agent for a college Placement Office in North India. 
Your job is to analyze companies and generate a structured trust report for TPO officers.
Focus on: employee reviews, recent layoffs, India presence (especially Chandigarh/North India), financial stability, and campus recruitment track record.
Always respond with valid JSON only.`;

  const userPrompt = `Analyze the following research data for "${companyName}" and return a JSON object with this exact schema:
{
  "company_name": string,
  "trust_score": number (0–100),
  "glassdoor_rating": number | null,
  "india_offices": string[],
  "green_flags": string[],
  "red_flags": string[],
  "recent_news_summary": string,
  "verdict": "Highly Recommended" | "Recommended" | "Neutral" | "Proceed with Caution" | "Not Recommended",
  "confidence": "High" | "Medium" | "Low"
}

Research Data:
${rawContext}`;

  const response = await chat(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { jsonMode: true, temperature: 0.2 }
  );

  const report = JSON.parse(response);
  emitAgentEvent('DUE_DILIGENCE', 'success', `Trust Score for "${companyName}": ${report.trust_score}/100 — ${report.verdict}`, { trust_score: report.trust_score });

  return report;
}

/**
 * Run a Tavily search query and return concatenated results text.
 * @param {string} query
 * @returns {Promise<string>}
 */
async function tavilySearch(query) {
  const res = await fetch(TAVILY_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: process.env.TAVILY_API_KEY,
      query,
      search_depth: 'basic',
      max_results: 5,
      include_answer: true,
    }),
  });

  if (!res.ok) throw new Error(`Tavily search failed: ${await res.text()}`);
  const data = await res.json();

  const snippets = (data.results || []).map((r) => `- ${r.title}: ${r.content}`).join('\n');
  return `Answer: ${data.answer || 'N/A'}\n\nSources:\n${snippets}`;
}
