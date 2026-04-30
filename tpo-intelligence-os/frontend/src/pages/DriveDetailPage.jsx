import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, ShieldCheck, Mail, ExternalLink, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import { api } from '../lib/api.js';
import TrustScore from '../components/ui/TrustScore.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import Button from '../components/ui/Button.jsx';

export default function DriveDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [drive, setDrive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState('');
  const [emailDraft, setEmailDraft] = useState(null);

  const fetchDrive = () => {
    api.drives.get(id).then(setDrive).finally(() => setLoading(false));
  };

  useEffect(() => { fetchDrive(); }, [id]);

  const run = async (action, fn) => {
    setActionLoading(action);
    try { await fn(); fetchDrive(); }
    catch (e) { console.error(e); alert(e.message); }
    finally { setActionLoading(''); }
  };

  const handleDraftEmail = async () => {
    setActionLoading('draft');
    try {
      const draft = await api.drives.getDraftEmail(id);
      setEmailDraft(draft);
    } finally { setActionLoading(''); }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (!drive) return <p className="text-muted">Drive not found.</p>;

  const dd = drive.due_diligence;

  return (
    <div className="space-y-6 max-w-4xl animate-fade-in">
      {/* Back */}
      <button onClick={() => navigate('/drives')} className="flex items-center gap-1.5 text-sm text-muted hover:text-foreground transition-colors">
        <ArrowLeft size={13} /> Back to Drives
      </button>

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="font-display text-2xl font-700 text-foreground">{drive.company_name}</h1>
            <StatusBadge status={drive.status} />
          </div>
          <p className="text-sm text-muted">{drive.role} · {drive.recruiter_name} &lt;{drive.recruiter_email}&gt;</p>
        </div>
        <TrustScore score={drive.trust_score} />
      </div>

      {/* Agent Action Bar */}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm" variant="outline"
          loading={actionLoading === 'dd'}
          onClick={() => run('dd', () => api.drives.dueDiligence(id))}
        >
          <ShieldCheck size={13} /> Run Due Diligence
        </Button>
        <Button
          size="sm" variant="outline"
          loading={actionLoading === 'match'}
          onClick={() => run('match', () => api.drives.match(id))}
        >
          <Search size={13} /> Match Candidates
        </Button>
        <Button
          size="sm" variant="outline"
          loading={actionLoading === 'draft'}
          onClick={handleDraftEmail}
        >
          <Mail size={13} /> Draft Email
        </Button>

        {/* HITL: Approve button */}
        {['matched', 'pending'].includes(drive.status) && (
          <Button
            size="sm"
            loading={actionLoading === 'approve'}
            onClick={() => run('approve', () => api.drives.approve(id))}
          >
            <CheckCircle size={13} /> Approve Shortlist
          </Button>
        )}

        {drive.status === 'approved' && (
          <Button
            size="sm"
            loading={actionLoading === 'send'}
            onClick={() => run('send', () => api.drives.sendEmail(id))}
          >
            <Mail size={13} /> Send Email to Recruiter
          </Button>
        )}
      </div>

      {/* HITL Notice */}
      {drive.status === 'matched' && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-yellow-400/5 border border-yellow-400/20">
          <Info size={15} className="text-yellow-400 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-medium text-yellow-400">Human Review Required</p>
            <p className="text-xs text-muted mt-0.5">Review the matched candidates below and click <strong className="text-foreground-dim">Approve Shortlist</strong> before the system sends an email to the recruiter.</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* JD */}
        <div className="rounded-xl border border-border bg-surface p-5">
          <h3 className="text-xs text-muted uppercase tracking-widest font-mono mb-3">Job Description</h3>
          <p className="text-sm text-foreground-dim leading-relaxed whitespace-pre-wrap">{drive.job_description || 'Not provided.'}</p>
        </div>

        {/* Due Diligence */}
        {dd ? (
          <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
            <h3 className="text-xs text-muted uppercase tracking-widest font-mono">Due Diligence Report</h3>
            <p className="text-xs text-foreground-dim">{dd.recent_news_summary}</p>
            {dd.green_flags?.length > 0 && (
              <div>
                <p className="text-xs text-accent font-mono mb-1">✓ Green Flags</p>
                <ul className="space-y-0.5">{dd.green_flags.map((f, i) => <li key={i} className="text-xs text-foreground-dim">• {f}</li>)}</ul>
              </div>
            )}
            {dd.red_flags?.length > 0 && (
              <div>
                <p className="text-xs text-red-400 font-mono mb-1"><AlertTriangle size={10} className="inline mr-1" />Red Flags</p>
                <ul className="space-y-0.5">{dd.red_flags.map((f, i) => <li key={i} className="text-xs text-foreground-dim">• {f}</li>)}</ul>
              </div>
            )}
            <p className="text-xs font-mono"><span className="text-muted">Verdict: </span><span className="text-foreground">{dd.verdict}</span></p>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border p-5 flex items-center justify-center">
            <p className="text-xs text-muted">Run Due Diligence to see the company report.</p>
          </div>
        )}
      </div>

      {/* Matched Candidates */}
      {drive.matched_candidates?.length > 0 && (
        <div>
          <h3 className="text-xs text-muted uppercase tracking-widest font-mono mb-3">Matched Candidates ({drive.matched_candidates.length})</h3>
          <div className="rounded-xl border border-border overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-surface">
                  {['#', 'Name', 'Branch', 'CGPA', 'Match %', 'Email'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs text-muted uppercase tracking-widest font-mono">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {drive.matched_candidates.map((c, i) => (
                  <tr key={c.student_id} className="border-b border-border last:border-0 hover:bg-white/[0.02]">
                    <td className="px-4 py-3 text-xs text-muted font-mono">{i + 1}</td>
                    <td className="px-4 py-3 text-sm font-medium text-foreground">{c.metadata?.name || c.student_id}</td>
                    <td className="px-4 py-3 text-sm text-foreground-dim">{c.metadata?.branch || '—'}</td>
                    <td className="px-4 py-3 text-sm font-mono text-foreground-dim">{c.metadata?.cgpa || '—'}</td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-mono text-accent">{c.match_score}%</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">{c.metadata?.email || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Email Draft */}
      {emailDraft && (
        <div className="rounded-xl border border-accent/20 bg-accent/5 p-5 space-y-3">
          <h3 className="text-xs text-accent uppercase tracking-widest font-mono">Email Draft</h3>
          <p className="text-sm font-medium text-foreground">Subject: {emailDraft.subject}</p>
          <pre className="text-xs text-foreground-dim whitespace-pre-wrap font-sans leading-relaxed">{emailDraft.body}</pre>
        </div>
      )}
    </div>
  );
}
