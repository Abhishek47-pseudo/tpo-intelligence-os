const STATUS_STYLES = {
  pending:   'text-yellow-400 bg-yellow-400/10 border-yellow-400/20',
  matched:   'text-blue-400  bg-blue-400/10  border-blue-400/20',
  approved:  'text-accent    bg-accent/10    border-accent/20',
  contacted: 'text-purple-400 bg-purple-400/10 border-purple-400/20',
  closed:    'text-muted     bg-white/5      border-border',
};

export default function StatusBadge({ status }) {
  return (
    <span className={`inline-block px-2 py-0.5 rounded border text-xs capitalize ${STATUS_STYLES[status] || STATUS_STYLES.closed}`}>
      {status}
    </span>
  );
}
