import { supabase } from '../config/supabase.js';
import { upsertResume, deleteResume, getIndexStats } from '../services/pinecone.js';
import { embed } from '../services/llm.js';
import { emitAgentEvent } from '../services/agentEventBus.js';
import { v4 as uuidv4 } from 'uuid';

export async function listStudents(req, res, next) {
  try {
    const { page = 1, limit = 20, search } = req.query;
    let query = supabase.from('students').select('*', { count: 'exact' }).range((page - 1) * limit, page * limit - 1);
    if (search) query = query.ilike('name', `%${search}%`);
    const { data, count, error } = await query;
    if (error) throw error;
    res.json({ data, total: count, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getStudent(req, res, next) {
  try {
    const { data, error } = await supabase.from('students').select('*').eq('id', req.params.id).single();
    if (error) throw error;
    res.json(data);
  } catch (err) { next(err); }
}

export async function uploadResume(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });
    const { name, email, branch, cgpa, graduation_year, skills } = req.body;

    emitAgentEvent('SYSTEM', 'info', `Processing resume for ${name}...`);

    // Extract text from PDF buffer (basic extraction)
    const resumeText = req.file.buffer.toString('utf-8').replace(/[^\x20-\x7E\n]/g, ' ').slice(0, 6000);
    const textToEmbed = `Name: ${name}\nBranch: ${branch}\nSkills: ${skills}\nCGPA: ${cgpa}\n\n${resumeText}`;

    const embedding = await embed(textToEmbed);
    const studentId = uuidv4();

    const metadata = { name, email, branch, cgpa: parseFloat(cgpa), graduation_year: parseInt(graduation_year), skills };

    // Upsert to Pinecone
    await upsertResume(studentId, embedding, metadata);

    // Store metadata in Supabase
    const { data, error } = await supabase
      .from('students')
      .insert({ id: studentId, ...metadata, vector_indexed: true })
      .select()
      .single();
    if (error) throw error;

    emitAgentEvent('SYSTEM', 'success', `Resume for ${name} vectorized and stored.`, { student_id: studentId });
    res.status(201).json(data);
  } catch (err) { next(err); }
}

export async function deleteStudent(req, res, next) {
  try {
    await deleteResume(req.params.id);
    const { error } = await supabase.from('students').delete().eq('id', req.params.id);
    if (error) throw error;
    res.json({ message: 'Student deleted.' });
  } catch (err) { next(err); }
}

export async function getVaultStats(req, res, next) {
  try {
    const [{ count }, pineconeStats] = await Promise.all([
      supabase.from('students').select('*', { count: 'exact', head: true }),
      getIndexStats().catch(() => null),
    ]);
    res.json({ total_students: count, vector_count: pineconeStats?.totalVectorCount || count });
  } catch (err) { next(err); }
}
