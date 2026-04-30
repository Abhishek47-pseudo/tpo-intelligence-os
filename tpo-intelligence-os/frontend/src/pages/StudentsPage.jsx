import { useState, useEffect, useRef } from 'react';
import { Upload, Trash2, Search, Database } from 'lucide-react';
import { api } from '../lib/api.js';
import Button from '../components/ui/Button.jsx';
import StatCard from '../components/ui/StatCard.jsx';

export default function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const formRef = useRef(null);
  const LIMIT = 20;

  const fetchStudents = (p = 1, q = '') => {
    setLoading(true);
    api.students.list({ page: p, limit: LIMIT, ...(q ? { search: q } : {}) })
      .then(({ data, total }) => { setStudents(data || []); setTotal(total || 0); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { api.students.stats().then(setStats); }, []);
  useEffect(() => { fetchStudents(page, search); }, [page, search]);

  const handleUpload = async (e) => {
    e.preventDefault();
    const form = formRef.current;
    const file = form.resume.files[0];
    if (!file) return;
    const fd = new FormData(form);
    setUploading(true);
    try {
      await api.students.upload(fd);
      form.reset();
      fetchStudents();
      api.students.stats().then(setStats);
    } catch (err) { alert(err.message); }
    finally { setUploading(false); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this student from the vault?')) return;
    await api.students.delete(id);
    fetchStudents(page, search);
    api.students.stats().then(setStats);
  };

  return (
    <div className="space-y-6 max-w-5xl animate-fade-in">
      <div>
        <h1 className="font-display text-2xl font-700 text-foreground">Student Vault</h1>
        <p className="text-sm text-muted mt-1">Vectorized resume database for RAG-powered matching</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <StatCard label="Total Students" value={stats?.total_students ?? '—'} icon={Database} accent />
        <StatCard label="Vectors Indexed" value={stats?.vector_count ?? '—'} icon={Database} />
      </div>

      {/* Upload Form */}
      <div className="rounded-xl border border-border bg-surface p-5">
        <h3 className="text-xs text-muted uppercase tracking-widest font-mono mb-4">Upload Resume</h3>
        <form ref={formRef} onSubmit={handleUpload} className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            { name: 'name', placeholder: 'Full Name', required: true },
            { name: 'email', placeholder: 'Email', type: 'email', required: true },
            { name: 'branch', placeholder: 'Branch (e.g. CSE)' },
            { name: 'cgpa', placeholder: 'CGPA', type: 'number', step: '0.01' },
            { name: 'graduation_year', placeholder: 'Grad Year', type: 'number' },
            { name: 'skills', placeholder: 'Skills (comma-separated)' },
          ].map(({ name, placeholder, type = 'text', ...rest }) => (
            <input
              key={name}
              name={name}
              type={type}
              placeholder={placeholder}
              {...rest}
              className="bg-bg border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-accent/50 transition-colors"
            />
          ))}
          <input
            name="resume"
            type="file"
            accept=".pdf"
            required
            className="col-span-2 lg:col-span-2 bg-bg border border-border rounded-lg px-3 py-2 text-sm text-muted file:mr-3 file:py-1 file:px-2 file:rounded file:border-0 file:text-xs file:bg-accent/10 file:text-accent cursor-pointer"
          />
          <Button type="submit" loading={uploading} className="col-span-2 lg:col-span-1">
            <Upload size={13} />
            Upload & Vectorize
          </Button>
        </form>
      </div>

      {/* Student Table */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs text-muted uppercase tracking-widest font-mono">All Students ({total})</h3>
          <div className="relative">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search..."
              className="bg-surface border border-border rounded-lg pl-7 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted focus:outline-none focus:border-accent/50 w-40"
            />
          </div>
        </div>

        <div className="rounded-xl border border-border overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-surface">
                {['Name', 'Branch', 'CGPA', 'Grad Year', 'Skills', 'Vectorized', ''].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs text-muted uppercase tracking-widest font-mono">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="border-b border-border">
                    {[...Array(7)].map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-4 bg-white/5 rounded animate-pulse w-20" /></td>
                    ))}
                  </tr>
                ))
              ) : students.map((s) => (
                <tr key={s.id} className="border-b border-border last:border-0 hover:bg-white/[0.02]">
                  <td className="px-4 py-3 text-sm font-medium text-foreground">{s.name}</td>
                  <td className="px-4 py-3 text-sm text-foreground-dim">{s.branch}</td>
                  <td className="px-4 py-3 text-sm font-mono text-foreground-dim">{s.cgpa}</td>
                  <td className="px-4 py-3 text-sm text-foreground-dim">{s.graduation_year}</td>
                  <td className="px-4 py-3 text-xs text-muted max-w-[160px] truncate">{s.skills}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-mono ${s.vector_indexed ? 'text-accent' : 'text-muted'}`}>
                      {s.vector_indexed ? '✓ indexed' : 'pending'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => handleDelete(s.id)} className="text-muted hover:text-red-400 transition-colors">
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && students.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-muted">No students yet. Upload resumes to populate the vault.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > LIMIT && (
          <div className="flex justify-end gap-2 mt-3">
            <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Prev</Button>
            <span className="text-xs text-muted flex items-center px-2 font-mono">{page} / {Math.ceil(total / LIMIT)}</span>
            <Button size="sm" variant="outline" disabled={page >= Math.ceil(total / LIMIT)} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        )}
      </div>
    </div>
  );
}
