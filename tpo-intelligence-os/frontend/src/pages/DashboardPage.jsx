import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Users, CheckCircle, TrendingUp, Zap, ArrowRight } from 'lucide-react';
import { api } from '../lib/api.js';
import StatCard from '../components/ui/StatCard.jsx';
import TrustScore from '../components/ui/TrustScore.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import Button from '../components/ui/Button.jsx';

export default function DashboardPage() {
  const [drives, setDrives] = useState([]);
  const [studentStats, setStudentStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ingesting, setIngesting] = useState(false);

  useEffect(() => {
    Promise.all([api.drives.list(), api.students.stats()])
      .then(([drivesData, stats]) => {
        setDrives(drivesData || []);
        setStudentStats(stats);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleIngest = async () => {
    setIngesting(true);
    try { await api.agents.triggerIngest(); }
    catch (e) { console.error(e); }
    finally { setIngesting(false); }
  };

  const activeCount = drives.filter(d => !['closed', 'contacted'].includes(d.status)).length;
  const approvedCount = drives.filter(d => d.status === 'approved').length;

  return (
    <div className="space-y-6 max-w-5xl animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-2xl font-700 text-foreground">Command Center</h1>
          <p className="text-sm text-muted mt-1">Overview of all active placement operations</p>
        </div>
        <Button onClick={handleIngest} loading={ingesting} size="sm">
          <Zap size={13} />
          Run Ingestor
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Drives" value={loading ? '—' : activeCount} icon={Briefcase} accent />
        <StatCard label="Students Indexed" value={loading ? '—' : studentStats?.total_students || 0} icon={Users} />
        <StatCard label="Approved" value={loading ? '—' : approvedCount} icon={CheckCircle} />
        <StatCard label="Total Drives" value={loading ? '—' : drives.length} icon={TrendingUp} />
      </div>

      {/* Drives Table */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-sm font-600 text-foreground-dim uppercase tracking-widest">Recent Drives</h2>
          <Link to="/drives" className="text-xs text-accent hover:text-accent/80 flex items-center gap-1 transition-colors">
            View all <ArrowRight size={11} />
          </Link>
        </div>

        <div className="rounded-xl border border-border overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-surface">
                {['Company', 'Role', 'Trust', 'Matches', 'Status', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs text-muted uppercase tracking-widest font-mono">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(4)].map((_, i) => (
                  <tr key={i} className="border-b border-border">
                    {[...Array(6)].map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-4 bg-white/5 rounded animate-pulse w-20" /></td>
                    ))}
                  </tr>
                ))
              ) : drives.slice(0, 8).map((drive) => (
                <tr key={drive.id} className="border-b border-border last:border-0 hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-3 text-sm font-medium text-foreground">{drive.company_name}</td>
                  <td className="px-4 py-3 text-sm text-foreground-dim">{drive.role}</td>
                  <td className="px-4 py-3"><TrustScore score={drive.trust_score} /></td>
                  <td className="px-4 py-3 text-sm font-mono text-foreground-dim">{drive.matched_count ?? '—'}</td>
                  <td className="px-4 py-3"><StatusBadge status={drive.status} /></td>
                  <td className="px-4 py-3">
                    <Link to={`/drives/${drive.id}`} className="text-xs text-accent hover:underline">Open →</Link>
                  </td>
                </tr>
              ))}
              {!loading && drives.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-muted">No drives yet. Run the ingestor to pull emails.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
