/**
 * LLM Service
 * Primary: OpenAI (gpt-4o)
 * Fallback: Groq (llama-3.1-70b-versatile)
 */
import OpenAI from 'openai';
import Groq from 'groq-sdk';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const MAX_RETRIES = 2;

/**
 * @param {Array} messages - OpenAI-format messages array
 * @param {Object} options - { temperature, maxTokens, jsonMode }
 * @returns {Promise<string>}
 */
export async function chat(messages, options = {}) {
  const { temperature = 0.3, maxTokens = 2048, jsonMode = false } = options;

  // --- Attempt Primary: OpenAI ---
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4o',
        messages,
        temperature,
        max_tokens: maxTokens,
        ...(jsonMode && { response_format: { type: 'json_object' } }),
      });
      return res.choices[0].message.content;
    } catch (err) {
      console.warn(`[LLM] OpenAI attempt ${attempt} failed: ${err.message}`);
      if (attempt === MAX_RETRIES) break;
      await sleep(500 * attempt);
    }
  }

  // --- Fallback: Groq ---
  console.info('[LLM] Falling back to Groq...');
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await groq.chat.completions.create({
        model: process.env.GROQ_MODEL || 'llama-3.1-70b-versatile',
        messages,
        temperature,
        max_tokens: maxTokens,
      });
      return res.choices[0].message.content;
    } catch (err) {
      console.warn(`[LLM] Groq attempt ${attempt} failed: ${err.message}`);
      if (attempt === MAX_RETRIES) throw new Error(`All LLM providers failed. Last error: ${err.message}`);
      await sleep(500 * attempt);
    }
  }
}

/**
 * Generate text embeddings (OpenAI only — no Groq fallback for embeddings)
 */
export async function embed(text) {
  const res = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: text,
  });
  return res.data[0].embedding;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
