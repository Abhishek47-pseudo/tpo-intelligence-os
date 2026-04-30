/**
 * Matcher Agent Service
 * Embeds a Job Description and finds top matching student resumes via Pinecone.
 */
import { embed } from './llm.js';
import { queryMatches } from './pinecone.js';
import { emitAgentEvent } from './agentEventBus.js';

/**
 * Find top-k matching students for a given Job Description.
 * @param {string} jobDescription
 * @param {number} topK
 * @returns {Promise<MatchResult[]>}
 */
export async function matchCandidates(jobDescription, topK = 10) {
  emitAgentEvent('MATCHER', 'info', `Embedding Job Description for vector search (${jobDescription.length} chars)...`);

  const embedding = await embed(jobDescription);

  emitAgentEvent('MATCHER', 'info', `Querying Pinecone for top ${topK} matching resumes...`);

  const matches = await queryMatches(embedding, topK);

  emitAgentEvent('MATCHER', 'success', `Found ${matches.length} matching candidates.`, { count: matches.length });

  return matches.map((m) => ({
    student_id: m.id,
    score: parseFloat((m.score * 100).toFixed(1)),
    ...m.metadata,
  }));
}
