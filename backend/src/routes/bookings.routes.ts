import { Router } from 'express';
import { assignDriver, cancelGrowerBooking, createBooking, deleteBooking, getAvailability, listBookings, listGrowerTreatmentSummary, submitGrowerUpiPayment, updateBookingPayment, updateBookingReview, updateBookingStatus } from '../controllers/bookings.controller.js';
import { handlePayuCallback, initiatePayuPayment } from '../controllers/payu.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const bookingsRouter = Router();

// GET /api/bookings/availability?date=YYYY-MM-DD (Public daily capacity check)
bookingsRouter.get('/availability', getAvailability);
bookingsRouter.get('/treatment-summary', requireAuth, requireRole('GROWER'), listGrowerTreatmentSummary);

// POST /api/bookings/payu/callback (PayU Hosted Checkout callback — verified via SHA-512 hash)
bookingsRouter.post('/payu/callback', handlePayuCallback);

// GET /api/bookings (Authenticated & RBAC scoped)
bookingsRouter.get('/', requireAuth, listBookings);

// POST /api/bookings (Authenticated Grower / Admin)
bookingsRouter.post('/', requireAuth, createBooking);

// POST /api/bookings/:id/payu/initiate (GROWER initiates PayU checkout)
bookingsRouter.post('/:id/payu/initiate', requireAuth, requireRole('GROWER'), initiatePayuPayment);

// PATCH /api/bookings/:id/assign-driver (ADMIN / SUPERVISOR)
bookingsRouter.patch('/:id/assign-driver', requireAuth, requireRole('ADMIN', 'SUPERVISOR'), assignDriver);
bookingsRouter.patch('/:id/review', requireAuth, requireRole('ADMIN', 'SUPERVISOR'), updateBookingReview);
bookingsRouter.patch('/:id/payment', requireAuth, requireRole('ADMIN', 'SUPERVISOR'), updateBookingPayment);

// PATCH /api/bookings/:id/pay-upi (GROWER free UPI payment reference submission)
bookingsRouter.patch('/:id/pay-upi', requireAuth, requireRole('GROWER'), submitGrowerUpiPayment);

// PATCH /api/bookings/:id/status (DRIVER, ADMIN, SUPERVISOR)
bookingsRouter.patch('/:id/status', requireAuth, requireRole('ADMIN', 'SUPERVISOR', 'DRIVER'), updateBookingStatus);

// PATCH /api/bookings/:id/cancel (booking owner only)
bookingsRouter.patch('/:id/cancel', requireAuth, requireRole('GROWER'), cancelGrowerBooking);

// DELETE /api/bookings/:id (ADMIN ONLY)
bookingsRouter.delete('/:id', requireAuth, requireRole('ADMIN'), deleteBooking);
