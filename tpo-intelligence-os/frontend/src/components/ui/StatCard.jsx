export default function StatCard({ label, value, sub, icon: Icon, accent = false }) {
  return (
    <div className={`rounded-xl border border-border bg-surface p-5 noise-bg relative overflow-hidden ${accent ? 'glow-accent' : ''}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-muted uppercase tracking-widest font-mono mb-1">{label}</p>
          <p className={`text-3xl font-display font-700 ${accent ? 'text-gradient' : 'text-foreground'}`}>{value}</p>
          {sub && <p className="text-xs text-muted mt-1">{sub}</p>}
        </div>
        {Icon && (
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${accent ? 'bg-accent/15' : 'bg-white/5'}`}>
            <Icon size={16} className={accent ? 'text-accent' : 'text-foreground-dim'} />
          </div>
        )}
      </div>
    </div>
  );
}
