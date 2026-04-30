import { useEffect, useRef, useState, useCallback } from 'react';

const MAX_LOGS = 100;

export function useAgentFeed() {
  const [logs, setLogs] = useState([]);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef(null);

  const connect = useCallback(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${protocol}://${window.location.host}/ws/agents`);
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => {
      setConnected(false);
      // Reconnect after 3s
      setTimeout(connect, 3000);
    };
    ws.onerror = () => ws.close();

    ws.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data);
        if (event.type === 'AGENT_LOG') {
          setLogs((prev) => [event, ...prev].slice(0, MAX_LOGS));
        }
      } catch { /* ignore malformed */ }
    };
  }, []);

  useEffect(() => {
    connect();
    return () => wsRef.current?.close();
  }, [connect]);

  const clearLogs = () => setLogs([]);

  return { logs, connected, clearLogs };
}
