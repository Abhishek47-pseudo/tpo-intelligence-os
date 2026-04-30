import { emitAgentEvent } from '../services/agentEventBus.js';
import { supabase } from '../config/supabase.js';
import { chat } from '../services/llm.js';

// Simulates Gmail ingestion — in production, wire up Gmail API OAuth here
export async function triggerIngestor(req, res, next) {
  try {
    emitAgentEvent('INGESTOR', 'info', 'Polling Gmail for placement-related emails...');

    // Simulated result — replace with real Gmail API call
    const simulatedEmails = [
      {
        subject: 'Campus Placement Drive — Software Engineer at TechCorp',
        from: 'hr@techcorp.com',
        body: 'Dear TPO, We are pleased to announce a campus placement drive for the role of Software Engineer...',
      },
    ];

    const parsed = await Promise.all(
      simulatedEmails.map(async (email) => {
        emitAgentEvent('INGESTOR', 'info', `Parsing email: "${email.subject}"...`);
        const result = await chat(
          [
            {
              role: 'system',
              content: 'Extract structured placement drive data from emails. Return JSON only.',
            },
            {
              role: 'user',
              content: `Extract: company_name, role, job_description, recruiter_email, recruiter_name from:\nSubject: ${email.subject}\nFrom: ${email.from}\nBody: ${email.body}\n\nReturn JSON.`,
            },
          ],
          { jsonMode: true }
        );
        return JSON.parse(result);
      })
    );

    emitAgentEvent('INGESTOR', 'success', `Ingested ${parsed.length} email(s).`, { count: parsed.length });
    res.json({ ingested: parsed });
  } catch (err) { next(err); }
}
