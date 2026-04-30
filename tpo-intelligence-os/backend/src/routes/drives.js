import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import {
  listDrives,
  getDrive,
  createDrive,
  approveDrive,
  triggerDueDiligence,
  triggerMatching,
  getDraftEmail,
  sendEmail,
} from '../controllers/drives.js';

const router = Router();
router.use(authenticate);

router.get('/', listDrives);
router.get('/:id', getDrive);
router.post('/', createDrive);
router.post('/:id/approve', approveDrive);
router.post('/:id/due-diligence', triggerDueDiligence);
router.post('/:id/match', triggerMatching);
router.get('/:id/draft-email', getDraftEmail);
router.post('/:id/send-email', sendEmail);

export default router;
