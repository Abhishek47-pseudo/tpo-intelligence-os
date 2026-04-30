import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { api } from '../lib/api.js';
import TrustScore from '../components/ui/TrustScore.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import Button from '../components/ui/Button.jsx';
import NewDriveModal from '../components/dashboard/NewDriveModal.jsx';

export default function DrivesPage() {
  const [drives, setDrives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);

  const fetchDrives = () => {
    setLoading(true);
    api.drives.list().then(setDrives).finally(() => setLoading(false));
  };

  useEffect(() => { fetchDrives(); }, []);

  const filtered = drives.filter(d =>
    d.company_name?.toLowerCase().includes(search.toLowerCase()) ||
    d.role?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5 max-w-5xl animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-700 text-foreground">Placement Drives</h1>
          <p className="text-sm text-muted mt-1">{drives.length} total drives</p>
        </div>
        <Button onClick={() => setShowModal(true)} size="sm">
          <Plus size={13} />
          New Drive
        </Button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search company or role..."
          className="w-full max-w-xs bg-surface border border-border rounded-lg pl-9 pr-3 py-2 text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-accent/50 transition-colors"
        />
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-surface">
              {['Company', 'Role', 'Recruiter', 'Trust Score', 'Matches', 'Status', ''].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs text-muted uppercase tracking-widest font-mono">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [...Array(6)].map((_, i) => (
                <tr key={i} className="border-b border-border">
                  {[...Array(7)].map((_, j) => (
                    <td key={j} className="px-4 py-3"><div className="h-4 bg-white/5 rounded animate-pulse w-24" /></td>
                  ))}
                </tr>
              ))
            ) : filtered.map((drive) => (
              <tr key={drive.id} className="border-b border-border last:border-0 hover:bg-white/[0.02] transition-colors">
                <td className="px-4 py-3 text-sm font-medium text-foreground">{drive.company_name}</td>
                <td className="px-4 py-3 text-sm text-foreground-dim">{drive.role}</td>
                <td className="px-4 py-3 text-xs text-muted">{drive.recruiter_name || '—'}</td>
                <td className="px-4 py-3"><TrustScore score={drive.trust_score} /></td>
                <td className="px-4 py-3 text-sm font-mono text-foreground-dim">{drive.matched_count ?? '—'}</td>
                <td className="px-4 py-3"><StatusBadge status={drive.status} /></td>
                <td className="px-4 py-3">
                  <Link to={`/drives/${drive.id}`} className="text-xs text-accent hover:underline">Open →</Link>
                </td>
              </tr>
            ))}
            {!loading && filtered.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-muted">No drives found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showModal && <NewDriveModal onClose={() => setShowModal(false)} onCreated={fetchDrives} />}
    </div>
  );
}
