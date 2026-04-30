import { useAgentFeed } from '../../hooks/useAgentFeed.js';
import { X, Wifi, WifiOff, Trash2 } from 'lucide-react';

const AGENT_COLORS = {
  INGESTOR: 'text-blue-400',
  DUE_DILIGENCE: 'text-purple-400',
  MATCHER: 'text-yellow-400',
  RESPONSE_ARCHITECT: 'text-pink-400',
  SYSTEM: 'text-foreground-dim',
};

const LEVEL_STYLES = {
  info: 'text-foreground-dim',
  success: 'text-accent',
  warning: 'text-yellow-400',
  error: 'text-red-400',
};

const LEVEL_PREFIX = {
  info: '›',
  success: '✓',
  warning: '⚠',
  error: '✗',
};

export default function AgentFeedPanel({ onClose }) {
  const { logs, connected, clearLogs } = useAgentFeed();

  return (
    <aside className="w-80 border-l border-border bg-surface flex flex-col animate-slide-up">
      {/* Header */}
      <div className="h-14 flex items-center justify-between px-4 border-b border-border">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${connected ? 'bg-accent animate-pulse' : 'bg-red-500'}`} />
          <span className="font-display text-xs font-600 uppercase tracking-widest text-foreground-dim">
            Live Agent Feed
          </span>
        </div>
        <div className="flex items-center gap-1">
          {connected ? <Wifi size={12} className="text-accent" /> : <WifiOff size={12} className="text-red-400" />}
          <button onClick={clearLogs} className="p-1.5 rounded hover:bg-white/5 text-muted hover:text-foreground transition-colors ml-1">
            <Trash2 size={12} />
          </button>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-white/5 text-muted hover:text-foreground transition-colors">
            <X size={12} />
          </button>
        </div>
      </div>

      {/* Log Entries */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1 font-mono text-xs">
        {logs.length === 0 ? (
          <p className="text-center text-muted py-8">Waiting for agent activity...</p>
        ) : (
          logs.map((log, i) => (
            <div key={i} className="flex gap-2 py-0.5 animate-fade-in">
              <span className="text-muted shrink-0 tabular-nums">
                {new Date(log.timestamp).toLocaleTimeString('en-US', { hour12: false })}
              </span>
              <span className={`shrink-0 ${AGENT_COLORS[log.agent] || 'text-muted'}`}>
                [{log.agent?.slice(0, 3)}]
              </span>
              <span className={LEVEL_STYLES[log.level] || 'text-foreground-dim'}>
                <span className="mr-1">{LEVEL_PREFIX[log.level]}</span>
                {log.message}
              </span>
            </div>
          ))
        )}
      </div>

      {/* Status Bar */}
      <div className="h-7 px-3 border-t border-border flex items-center">
        <span className="text-xs text-muted font-mono">{logs.length} events</span>
        {!connected && <span className="ml-auto text-xs text-red-400">Reconnecting...</span>}
      </div>
    </aside>
  );
}
