import { Router } from 'express';
import {
  createFeedback,
  createInquiry,
  listFeedbacks,
  listInquiries,
  updateInquiryStatus,
} from '../controllers/inquiries.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const inquiriesRouter = Router();

// POST /api/inquiries (Public Contact Us submission)
inquiriesRouter.post('/', createInquiry);

// GET /api/inquiries (ADMIN ONLY)
inquiriesRouter.get('/', requireAuth, requireRole('ADMIN'), listInquiries);

// PATCH /api/inquiries/:id/status (ADMIN ONLY)
inquiriesRouter.patch('/:id/status', requireAuth, requireRole('ADMIN'), updateInquiryStatus);

// GET /api/inquiries/feedbacks (Public verified grower testimonials)
inquiriesRouter.get('/feedbacks', listFeedbacks);

// POST /api/inquiries/feedbacks (Authenticated grower feedback)
inquiriesRouter.post('/feedbacks', requireAuth, createFeedback);
