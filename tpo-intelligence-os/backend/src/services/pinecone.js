/**
 * Pinecone Vector DB Service
 * Handles upsert and query for student resume embeddings.
 */

const PINECONE_BASE = `https://${process.env.PINECONE_INDEX}-${process.env.PINECONE_ENVIRONMENT}.svc.pinecone.io`;

const headers = {
  'Api-Key': process.env.PINECONE_API_KEY,
  'Content-Type': 'application/json',
};

/**
 * Upsert a student's resume embedding into Pinecone.
 * @param {string} studentId
 * @param {number[]} embedding
 * @param {Object} metadata - { name, email, skills, graduation_year, branch }
 */
export async function upsertResume(studentId, embedding, metadata) {
  const res = await fetch(`${PINECONE_BASE}/vectors/upsert`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      vectors: [{ id: studentId, values: embedding, metadata }],
    }),
  });
  if (!res.ok) throw new Error(`Pinecone upsert failed: ${await res.text()}`);
  return res.json();
}

/**
 * Query Pinecone for the top-k matching students for a given JD embedding.
 * @param {number[]} embedding
 * @param {number} topK
 * @returns {Promise<Array>}
 */
export async function queryMatches(embedding, topK = 10) {
  const res = await fetch(`${PINECONE_BASE}/query`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      vector: embedding,
      topK,
      includeMetadata: true,
    }),
  });
  if (!res.ok) throw new Error(`Pinecone query failed: ${await res.text()}`);
  const data = await res.json();
  return data.matches || [];
}

/**
 * Delete a student's vector from Pinecone.
 */
export async function deleteResume(studentId) {
  const res = await fetch(`${PINECONE_BASE}/vectors/delete`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ ids: [studentId] }),
  });
  if (!res.ok) throw new Error(`Pinecone delete failed: ${await res.text()}`);
  return res.json();
}

/**
 * Fetch Pinecone index stats.
 */
export async function getIndexStats() {
  const res = await fetch(`${PINECONE_BASE}/describe_index_stats`, { method: 'POST', headers, body: '{}' });
  if (!res.ok) throw new Error(`Pinecone stats failed: ${await res.text()}`);
  return res.json();
}
