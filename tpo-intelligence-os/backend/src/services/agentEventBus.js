/**
 * Agent Event Bus
 * Broadcasts real-time agent activity logs to connected WebSocket clients.
 */

/** @type {Set<import('ws').WebSocket>} */
const clients = new Set();

export function setupAgentEventBus(wss) {
  wss.on('connection', (ws) => {
    clients.add(ws);
    console.log(`[WS] Client connected. Total: ${clients.size}`);

    ws.send(JSON.stringify({ type: 'CONNECTED', message: 'Live Agent Feed connected.' }));

    ws.on('close', () => {
      clients.delete(ws);
      console.log(`[WS] Client disconnected. Total: ${clients.size}`);
    });
  });
}

/**
 * Emit an agent event to all connected WebSocket clients.
 * @param {'INGESTOR'|'DUE_DILIGENCE'|'MATCHER'|'RESPONSE_ARCHITECT'|'SYSTEM'} agent
 * @param {'info'|'success'|'warning'|'error'} level
 * @param {string} message
 * @param {Object} [meta]
 */
export function emitAgentEvent(agent, level, message, meta = {}) {
  const payload = JSON.stringify({
    type: 'AGENT_LOG',
    agent,
    level,
    message,
    meta,
    timestamp: new Date().toISOString(),
  });

  for (const client of clients) {
    if (client.readyState === 1 /* OPEN */) {
      client.send(payload);
    }
  }
}
