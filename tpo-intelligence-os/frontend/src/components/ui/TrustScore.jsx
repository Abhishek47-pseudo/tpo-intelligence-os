export default function TrustScore({ score }) {
  if (score == null) return <span className="text-xs text-muted font-mono">—</span>;

  const color =
    score >= 75 ? 'text-accent bg-accent/10 border-accent/20' :
    score >= 50 ? 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20' :
    'text-red-400 bg-red-400/10 border-red-400/20';

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-mono text-xs ${color}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${score >= 75 ? 'bg-accent' : score >= 50 ? 'bg-yellow-400' : 'bg-red-400'}`} />
      {score}
    </span>
  );
}
