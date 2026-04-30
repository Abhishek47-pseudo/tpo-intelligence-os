/**
 * Response Architect Agent Service
 * Drafts professional email replies to recruiters after HITL approval.
 */
import { chat } from './llm.js';
import { emitAgentEvent } from './agentEventBus.js';

/**
 * Draft a recruiter reply email with the shortlisted candidates.
 * @param {Object} params
 * @param {string} params.recruiterName
 * @param {string} params.companyName
 * @param {string} params.roleName
 * @param {Array}  params.candidates
 * @param {string} params.dashboardUrl
 * @returns {Promise<{ subject: string, body: string }>}
 */
export async function draftRecruiterEmail({ recruiterName, companyName, roleName, candidates, dashboardUrl }) {
  emitAgentEvent('RESPONSE_ARCHITECT', 'info', `Drafting reply email for ${companyName} — ${roleName}...`);

  const candidateList = candidates
    .map((c, i) => `${i + 1}. ${c.name} | ${c.branch} | CGPA: ${c.cgpa || 'N/A'} | Match: ${c.score}%`)
    .join('\n');

  const systemPrompt = `You are the Response Architect for a college Placement Office. 
Write professional, concise, and warm emails to corporate recruiters on behalf of the TPO.
The tone should be formal but approachable. Sign off as "TPO Office, [College Name]".`;

  const userPrompt = `Draft an email reply to a recruiter with the following context:

Recruiter Name: ${recruiterName}
Company: ${companyName}
Role: ${roleName}
Dashboard Link: ${dashboardUrl}

Shortlisted Candidates:
${candidateList}

Return a JSON object with:
{
  "subject": string,
  "body": string (plain text, with newlines as \\n)
}`;

  const response = await chat(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { jsonMode: true, temperature: 0.5 }
  );

  const draft = JSON.parse(response);
  emitAgentEvent('RESPONSE_ARCHITECT', 'success', `Email draft ready for "${roleName}" at ${companyName}.`);

  return draft;
}
