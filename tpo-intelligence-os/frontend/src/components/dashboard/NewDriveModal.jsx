import { useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../../lib/api.js';
import Button from '../ui/Button.jsx';

export default function NewDriveModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    company_name: '', role: '', job_description: '',
    recruiter_email: '', recruiter_name: '',
  });
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.drives.create(form);
      onCreated();
      onClose();
    } catch (err) { alert(err.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative glass rounded-2xl p-6 w-full max-w-lg mx-4 animate-slide-up">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-lg font-600 text-foreground">New Placement Drive</h2>
          <button onClick={onClose} className="text-muted hover:text-foreground"><X size={16} /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted font-mono block mb-1">Company Name *</label>
              <input value={form.company_name} onChange={set('company_name')} required placeholder="e.g. Infosys"
                className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-accent/50" />
            </div>
            <div>
              <label className="text-xs text-muted font-mono block mb-1">Role *</label>
              <input value={form.role} onChange={set('role')} required placeholder="e.g. Software Engineer"
                className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-accent/50" />
            </div>
            <div>
              <label className="text-xs text-muted font-mono block mb-1">Recruiter Name</label>
              <input value={form.recruiter_name} onChange={set('recruiter_name')} placeholder="e.g. Priya Sharma"
                className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-accent/50" />
            </div>
            <div>
              <label className="text-xs text-muted font-mono block mb-1">Recruiter Email</label>
              <input value={form.recruiter_email} onChange={set('recruiter_email')} type="email" placeholder="hr@company.com"
                className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-accent/50" />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted font-mono block mb-1">Job Description *</label>
            <textarea value={form.job_description} onChange={set('job_description')} required rows={5}
              placeholder="Paste the full job description here..."
              className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-accent/50 resize-none" />
          </div>
          <div className="flex gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={loading} className="ml-auto">Create Drive</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
