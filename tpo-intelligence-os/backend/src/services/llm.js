/**
 * LLM Service
 * Provider: Groq (llama-3.1-70b-versatile)
 */
import Groq from 'groq-sdk';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const MAX_RETRIES = 2;

/**
 * @param {Array} messages - Chat-style message array
 * @param {Object} options - { temperature, maxTokens, jsonMode }
 * @returns {Promise<string>}
 */
export async function chat(messages, options = {}) {
  const { temperature = 0.3, maxTokens = 2048, jsonMode = false } = options;

  const model = process.env.GROQ_MODEL || 'llama-3.1-70b-versatile';
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await groq.chat.completions.create({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
      });
      return res.choices[0].message.content;
    } catch (err) {
      console.warn(`[LLM] Groq attempt ${attempt} failed: ${err.message}`);
      if (attempt === MAX_RETRIES) throw new Error(`LLM provider failed: ${err.message}`);
      await sleep(500 * attempt);
    }
  }
}

/**
 * Generate text embeddings using Groq
 */
export async function embed(text) {
  const res = await groq.embeddings.create({
    model: process.env.GROQ_EMBED_MODEL || 'nomic-embed-text-v1_5',
    input: text,
  });
  return res.data[0].embedding;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
