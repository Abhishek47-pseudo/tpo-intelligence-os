import { Router } from 'express';
import { login, getMe } from '../controllers/auth.js';
import { authenticate } from '../middleware/authenticate.js';

const router = Router();

router.post('/login', login);
router.get('/me', authenticate, getMe);

export default router;
