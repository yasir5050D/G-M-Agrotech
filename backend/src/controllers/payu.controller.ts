import { JobStatus, PaymentStatus } from '@prisma/client';
import { Request, Response } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { publishNotification } from '../lib/notification-stream.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

function sha512(input: string): string {
  return createHash('sha512').update(input, 'utf8').digest('hex');
}

function getPayuConfig() {
  const key = process.env['PAYU_MERCHANT_KEY']?.trim() || '';
  const salt = process.env['PAYU_MERCHANT_SALT']?.trim() || '';
  const env = (process.env['PAYU_ENV'] || 'test').trim().toLowerCase();
  const actionUrl = env === 'prod' || env === 'production'
    ? 'https://secure.payu.in/_payment'
    : 'https://test.payu.in/_payment';
  const backendPublicUrl = (process.env['BACKEND_PUBLIC_URL'] || 'http://localhost:5000').replace(/\/+$/, '');
  const frontendUrl = (process.env['FRONTEND_URL'] || 'http://localhost:4200').replace(/\/+$/, '');
  return { key, salt, actionUrl, backendPublicUrl, frontendUrl };
}

export async function initiatePayuPayment(req: AuthenticatedRequest, res: Response) {
  const { key, salt, actionUrl, backendPublicUrl } = getPayuConfig();
  if (!key || !salt) {
    return res.status(503).json({
      error: 'PayU gateway is not configured yet. Set PAYU_MERCHANT_KEY and PAYU_MERCHANT_SALT in backend .env.',
    });
  }

  const bookingId = String(req.params['id'] || '');
  try {
    const booking = await prisma.booking.findFirst({
      where: { id: bookingId, growerUserId: req.auth!.sub },
    });
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    if (booking.status === JobStatus.CANCELLED) {
      return res.status(409).json({ error: 'Cannot pay for a cancelled booking' });
    }

    const dueAmount = Math.max(0, booking.estimatedCostInr - booking.advanceAmountPaidInr);
    if (dueAmount <= 0 || booking.paymentStatus === PaymentStatus.FULLY_PAID_100_PERCENT) {
      return res.status(409).json({ error: 'This booking is already fully paid' });
    }

    const amount = dueAmount.toFixed(2);
    const txnid = `GM${Date.now()}${Math.floor(100 + Math.random() * 899)}`;
    const productinfo = `Spray Booking ${booking.bookingNumber}`.slice(0, 100);
    const firstname = (booking.growerName || 'Grower').trim().slice(0, 60);
    const email = (booking.email || req.auth!.email || 'grower@gmagrotech.in').trim();
    const phone = (booking.phone || '9999999999').replace(/\D/g, '').slice(-10) || '9999999999';
    const udf1 = booking.id;
    const surl = `${backendPublicUrl}/api/bookings/payu/callback`;
    const furl = `${backendPublicUrl}/api/bookings/payu/callback`;

    // Official PayU SHA-512 Request Hash:
    // key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5||||||SALT
    const hashString = `${key}|${txnid}|${amount}|${productinfo}|${firstname}|${email}|${udf1}||||||||||${salt}`;
    const hash = sha512(hashString);

    return res.json({
      success: true,
      actionUrl,
      params: {
        key,
        txnid,
        amount,
        productinfo,
        firstname,
        email,
        phone,
        surl,
        furl,
        udf1,
        hash,
      },
    });
  } catch (err) {
    console.error('PayU initiate failed:', err);
    return res.status(500).json({ error: 'Could not initiate PayU payment' });
  }
}

export async function handlePayuCallback(req: Request, res: Response) {
  const { key: configuredKey, salt, frontendUrl } = getPayuConfig();
  const body = (req.body || {}) as Record<string, string | undefined>;

  const status = String(body['status'] || '').toLowerCase();
  const txnid = String(body['txnid'] || '');
  const amount = String(body['amount'] || '');
  const productinfo = String(body['productinfo'] || '');
  const firstname = String(body['firstname'] || '');
  const email = String(body['email'] || '');
  const udf1 = String(body['udf1'] || '');
  const udf2 = String(body['udf2'] || '');
  const udf3 = String(body['udf3'] || '');
  const udf4 = String(body['udf4'] || '');
  const udf5 = String(body['udf5'] || '');
  const postedKey = String(body['key'] || '');
  const postedHash = String(body['hash'] || '').toLowerCase();
  const additionalCharges = body['additionalCharges'] ? String(body['additionalCharges']) : '';
  const mihpayid = String(body['mihpayid'] || txnid);
  const mode = String(body['mode'] || 'Online');
  const errorMessage = String(body['error_Message'] || body['field9'] || 'Payment was not completed');

  if (!configuredKey || !salt || !postedHash || !udf1 || postedKey !== configuredKey) {
    return res.redirect(302, `${frontendUrl}/grower-spray-bookings?payu=failed&reason=${encodeURIComponent('Invalid PayU callback parameters')}`);
  }

  // Official PayU SHA-512 Reverse Hash verification
  const baseReverse = `${salt}|${status}||||||${udf5}|${udf4}|${udf3}|${udf2}|${udf1}|${email}|${firstname}|${productinfo}|${amount}|${txnid}|${configuredKey}`;
  const reverseString = additionalCharges ? `${additionalCharges}|${baseReverse}` : baseReverse;
  const expectedHash = sha512(reverseString).toLowerCase();

  const expectedBuf = Buffer.from(expectedHash, 'utf8');
  const postedBuf = Buffer.from(postedHash, 'utf8');
  if (expectedBuf.length !== postedBuf.length || !timingSafeEqual(expectedBuf, postedBuf)) {
    return res.redirect(302, `${frontendUrl}/grower-spray-bookings?payu=failed&reason=${encodeURIComponent('Payment signature verification failed')}`);
  }

  if (status !== 'success') {
    return res.redirect(302, `${frontendUrl}/grower-spray-bookings?payu=failed&reason=${encodeURIComponent(errorMessage)}`);
  }

  try {
    const existing = await prisma.booking.findUnique({ where: { id: udf1 } });
    if (!existing) {
      return res.redirect(302, `${frontendUrl}/grower-spray-bookings?payu=failed&reason=${encodeURIComponent('Booking not found')}`);
    }

    const paidAmount = Math.max(0, Number.parseFloat(amount) || 0);
    const totalPaid = Math.min(existing.estimatedCostInr, existing.advanceAmountPaidInr + paidAmount);
    const nextPaymentStatus = totalPaid >= existing.estimatedCostInr
      ? PaymentStatus.FULLY_PAID_100_PERCENT
      : totalPaid > 0
        ? PaymentStatus.ADVANCE_DEPOSIT_30_PERCENT
        : existing.paymentStatus;

    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.update({
        where: { id: existing.id },
        data: {
          paymentStatus: nextPaymentStatus,
          advanceAmountPaidInr: totalPaid,
          paymentMethod: `PayU (${mode})`,
          receiptNumber: mihpayid,
          ...(totalPaid >= existing.estimatedCostInr && existing.status === JobStatus.COMPLETED
            ? { status: JobStatus.INVOICED_AND_FULLY_PAID }
            : {}),
        },
      });
      const notification = await tx.notification.create({
        data: {
          bookingId: existing.id,
          recipientUserId: existing.growerUserId,
          recipient: existing.growerName,
          phone: existing.phone,
          targetDate: existing.targetDate,
          slotNumber: existing.slotNumber,
          isAvailable: existing.status !== JobStatus.WAITLIST_CAPACITY_FULL,
          title: 'PayU payment successful',
          status: nextPaymentStatus,
          message: `Payment of ₹${Math.round(paidAmount)} via PayU (${mode}) received for booking ${existing.bookingNumber}. Ref: ${mihpayid}.`,
        },
      });
      return { booking, notification };
    });

    publishNotification([existing.growerUserId], result.notification);
    return res.redirect(302, `${frontendUrl}/grower-spray-bookings?payu=success&txnid=${encodeURIComponent(mihpayid)}`);
  } catch (err) {
    console.error('PayU callback DB update failed:', err);
    return res.redirect(302, `${frontendUrl}/grower-spray-bookings?payu=failed&reason=${encodeURIComponent('Could not record payment')}`);
  }
}
