import express from 'express';
import { handleSwipe } from './swipe.controller.js';
import authMiddleware from '../../middleware/auth.middleware.js';
import rateLimit from '../../middleware/rateLimit.middleware.js';

const router = express.Router();
router.post('/', authMiddleware, rateLimit(30, 60), handleSwipe);
export default router;
