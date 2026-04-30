import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import multer from 'multer';
import { listStudents, getStudent, uploadResume, deleteStudent, getVaultStats } from '../controllers/students.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
const router = Router();
router.use(authenticate);

router.get('/', listStudents);
router.get('/stats', getVaultStats);
router.get('/:id', getStudent);
router.post('/upload', upload.single('resume'), uploadResume);
router.delete('/:id', deleteStudent);

export default router;
