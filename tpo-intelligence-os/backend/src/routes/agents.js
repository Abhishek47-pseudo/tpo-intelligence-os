import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { triggerIngestor } from '../controllers/agents.js';

const router = Router();
router.use(authenticate);
router.post('/ingest', triggerIngestor);

export default router;
