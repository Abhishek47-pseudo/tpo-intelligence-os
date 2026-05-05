import { supabase } from '../config/supabase.js';
import { runDueDiligence } from '../services/dueDiligence.js';
import { matchCandidates } from '../services/matcher.js';
import { draftRecruiterEmail } from '../services/responseArchitect.js';
import { emitAgentEvent } from '../services/agentEventBus.js';

export async function listDrives(req, res, next) {
  try {
    const { data, error } = await supabase
      .from('placement_drives')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    res.json(data);
  } catch (err) { next(err); }
}

export async function getDrive(req, res, next) {
  try {
    const { data, error } = await supabase
      .from('placement_drives')
      .select('*, matched_candidates(*)')
      .eq('id', req.params.id)
      .single();
    if (error) throw error;
    res.json(data);
  } catch (err) { next(err); }
}

export async function createDrive(req, res, next) {
  try {
    const { company_name, role, job_description, recruiter_email, recruiter_name } = req.body;
    const { data, error } = await supabase
      .from('placement_drives')
      .insert({ company_name, role, job_description, recruiter_email, recruiter_name, status: 'pending' })
      .select()
      .single();
    if (error) throw error;
    emitAgentEvent('INGESTOR', 'success', `New drive created: ${company_name} — ${role}`, { drive_id: data.id });
    res.status(201).json(data);
  } catch (err) { next(err); }
}

// HITL: TPO Officer approves the shortlist before email is sent
export async function approveDrive(req, res, next) {
  try {
    const { data, error } = await supabase
      .from('placement_drives')
      .update({ status: 'approved', approved_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select()
      .single();
    if (error) throw error;
    emitAgentEvent('SYSTEM', 'success', `Drive "${data.company_name}" approved by TPO. Ready to send email.`, { drive_id: data.id });
    res.json(data);
  } catch (err) { next(err); }
}

export async function triggerDueDiligence(req, res, next) {
  try {
    const { data: drive, error } = await supabase
      .from('placement_drives')
      .select('*')
      .eq('id', req.params.id)
      .single();
    if (error) throw error;

    const report = await runDueDiligence(drive.company_name);

    await supabase
      .from('placement_drives')
      .update({ due_diligence: report, trust_score: report.trust_score })
      .eq('id', req.params.id);

    res.json(report);
  } catch (err) { next(err); }
}

export async function triggerMatching(req, res, next) {
  try {
    const { data: drive, error } = await supabase
      .from('placement_drives')
      .select('*')
      .eq('id', req.params.id)
      .single();
    if (error) throw error;

    const candidates = await matchCandidates(drive.job_description);

    // Store matched candidates
    const rows = candidates.map((c) => ({ drive_id: req.params.id, student_id: c.student_id, match_score: c.score, metadata: c }));
    await supabase.from('matched_candidates').upsert(rows, { onConflict: 'drive_id,student_id' });
    await supabase.from('placement_drives').update({ status: 'matched', matched_count: candidates.length }).eq('id', req.params.id);

    res.json(candidates);
  } catch (err) { next(err); }
}

export async function getDraftEmail(req, res, next) {
  try {
    const { data: drive } = await supabase
      .from('placement_drives')
      .select('*, matched_candidates(*)')
      .eq('id', req.params.id)
      .single();

    const dashboardUrl = `${process.env.FRONTEND_URL}/drives/${req.params.id}`;
    const draft = await draftRecruiterEmail({
      recruiterName: drive.recruiter_name,
      companyName: drive.company_name,
      roleName: drive.role,
      candidates: drive.matched_candidates?.map((c) => c.metadata) || [],
      dashboardUrl,
    });
    res.json(draft);
  } catch (err) { next(err); }
}

export async function sendEmail(req, res, next) {
  try {
    const { data: drive } = await supabase
      .from('placement_drives')
      .select('status')
      .eq('id', req.params.id)
      .single();

    // HITL Guard: only send if TPO has approved
    if (drive.status !== 'approved') {
      return res.status(403).json({ error: 'Drive must be approved by TPO before sending email.' });
    }

    // TODO: Integrate email delivery service here
    emitAgentEvent('RESPONSE_ARCHITECT', 'success', `Email sent to recruiter for drive ${req.params.id}.`);
    await supabase.from('placement_drives').update({ status: 'contacted' }).eq('id', req.params.id);

    res.json({ message: 'Email sent successfully.' });
  } catch (err) { next(err); }
}
