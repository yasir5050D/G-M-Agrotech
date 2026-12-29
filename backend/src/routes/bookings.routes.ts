import { Router } from 'express';
import { assignDriver, cancelGrowerBooking, createBooking, deleteBooking, getAvailability, listBookings, listGrowerTreatmentSummary, updateBookingReview, updateBookingStatus } from '../controllers/bookings.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const bookingsRouter = Router();

// GET /api/bookings/availability?date=YYYY-MM-DD (Public daily capacity check)
bookingsRouter.get('/availability', getAvailability);
bookingsRouter.get('/treatment-summary', requireAuth, requireRole('GROWER'), listGrowerTreatmentSummary);

// GET /api/bookings (Authenticated & RBAC scoped)
bookingsRouter.get('/', requireAuth, listBookings);

// POST /api/bookings (Authenticated Grower / Admin)
bookingsRouter.post('/', requireAuth, createBooking);

// PATCH /api/bookings/:id/assign-driver (ADMIN ONLY)
bookingsRouter.patch('/:id/assign-driver', requireAuth, requireRole('ADMIN'), assignDriver);
bookingsRouter.patch('/:id/review', requireAuth, requireRole('ADMIN'), updateBookingReview);

// PATCH /api/bookings/:id/status (DRIVER or ADMIN)
bookingsRouter.patch('/:id/status', requireAuth, requireRole('ADMIN', 'DRIVER'), updateBookingStatus);

// PATCH /api/bookings/:id/cancel (booking owner only)
bookingsRouter.patch('/:id/cancel', requireAuth, requireRole('GROWER'), cancelGrowerBooking);

// DELETE /api/bookings/:id (ADMIN ONLY)
bookingsRouter.delete('/:id', requireAuth, requireRole('ADMIN'), deleteBooking);
