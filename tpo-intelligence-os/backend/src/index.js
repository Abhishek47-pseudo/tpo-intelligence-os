import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { rateLimit } from 'express-rate-limit';

import authRoutes from './routes/auth.js';
import driveRoutes from './routes/drives.js';
import studentRoutes from './routes/students.js';
import agentRoutes from './routes/agents.js';
import { errorHandler } from './middleware/errorHandler.js';
import { setupAgentEventBus } from './services/agentEventBus.js';

const app = express();
const httpServer = createServer(app);

// --- WebSocket for Live Agent Feed ---
const wss = new WebSocketServer({ server: httpServer, path: '/ws/agents' });
setupAgentEventBus(wss);

// --- Middleware ---
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(morgan('dev'));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 200 }));

// --- Routes ---
app.use('/api/auth', authRoutes);
app.use('/api/drives', driveRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/agents', agentRoutes);

app.get('/health', (_, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// --- Error Handler ---
app.use(errorHandler);

const PORT = process.env.PORT || 4000;
httpServer.listen(PORT, () => {
  console.log(`\n🚀 TPO Intelligence OS Backend running on port ${PORT}`);
  console.log(`   WebSocket: ws://localhost:${PORT}/ws/agents`);
});

export default app;
