import { Router } from 'express';
import { getDashboardStats } from '../controllers/dashboard.controller';
import { requireBackendAuth } from '../middlewares/auth.middleware';

const router = Router();

router.get('/stats', requireBackendAuth, getDashboardStats);

export default router;
