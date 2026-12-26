import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AdminOverviewStats,
  BookingRecord,
  BookingStatus,
  BusinessDayHours,
  UserProfile,
} from './src/types.ts';
import {
  generateBookingId,
  generateEntityId,
  hashPassword,
  mutateStore,
  readStore,
  signBookingAccessToken,
  signSessionToken,
  verifyBookingAccessToken,
  verifyPassword,
  verifySessionToken,
  type StoredUser,
} from './server/store.ts';
import {
  DAY_NAMES,
  cleanText,
  computeAvailabilitySlots,
  computeTodayIso,
  isSafeUrl,
  isValidDate,
  isValidEmail,
  isValidPhone,
  isValidTime,
  slugify,
} from './server/validation.ts';
import { dispatchBookingNotifications, getNotificationConfigStatus } from './server/notifications.ts';
import { syncBookingToSupabase } from './server/supabase.ts';

interface AuthedRequest extends Request {
  user?: StoredUser;
}

const ALLOWED_ADMIN_ID = (process.env.ADMIN_USERNAME?.trim() || 'Santhosh');

function toPublicUser(user: StoredUser): UserProfile {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    createdAt: user.createdAt,
  };
}

// Simple sliding-window rate limiter per IP
function createRateLimiter(windowMs: number, maxRequests: number) {
  const hits = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const list = (hits.get(ip) || []).filter((ts) => now - ts < windowMs);
    if (list.length >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    list.push(now);
    hits.set(ip, list);
    if (hits.size > 2000) {
      for (const [k, v] of hits.entries()) {
        if (v.every((ts) => now - ts >= windowMs)) hits.delete(k);
      }
    }
    next();
  };
}

const authLimiter = createRateLimiter(15 * 60 * 1000, 35);
const bookingLimiter = createRateLimiter(10 * 60 * 1000, 25);
const inquiryLimiter = createRateLimiter(10 * 60 * 1000, 15);

async function resolveSessionUser(req: Request): Promise<StoredUser | null> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) return null;
  const db = await readStore();
  return db.users.find((u) => u.id === payload.sub) ?? null;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const user = await resolveSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  req.user = user;
  next();
}

async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const user = await resolveSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Administrator sign-in required.' });
    return;
  }
  const matchesAdminId =
    user.username?.toLowerCase() === ALLOWED_ADMIN_ID.toLowerCase() ||
    user.email.toLowerCase() === `${ALLOWED_ADMIN_ID.toLowerCase()}@thelaundry963hz.local`;
  if (user.role !== 'admin' || !matchesAdminId) {
    res.status(403).json({ error: `Only the authorized administrator (${ALLOWED_ADMIN_ID}) can access the Admin Dashboard.` });
    return;
  }
  req.user = user;
  next();
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Baseline security headers (avoid X-Frame-Options so AI Studio preview iframe works)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // ---- PUBLIC SITE DATA ----
  app.get('/api/site', async (_req, res) => {
    try {
      const db = await readStore();
      res.json({
        profile: db.profile,
        services: db.services.filter((s) => s.active),
        hours: db.hours,
        holidays: [...db.holidays].sort((a, b) => a.date.localeCompare(b.date)),
        gallery: db.gallery,
        reviews: db.reviews.filter((r) => r.approved).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        integrations: getNotificationConfigStatus(),
      });
    } catch {
      res.status(500).json({ error: 'Unable to load studio information.' });
    }
  });

  app.get('/api/services/:slug', async (req, res) => {
    try {
      const slug = cleanText(req.params.slug, 100);
      const db = await readStore();
      const service = db.services.find((s) => (s.slug === slug || s.id === slug) && s.active);
      if (!service) {
        res.status(404).json({ error: 'Service not found.' });
        return;
      }
      const related = db.services.filter((s) => s.active && s.id !== service.id).slice(0, 3);
      res.json({ service, related });
    } catch {
      res.status(500).json({ error: 'Unable to load service details.' });
    }
  });

  // ---- AVAILABILITY ----
  app.get('/api/availability', async (req, res) => {
    try {
      const serviceId = cleanText(req.query.serviceId, 80);
      const date = cleanText(req.query.date, 20);
      const excludeBookingId = cleanText(req.query.excludeBookingId, 80) || undefined;

      if (!serviceId || !isValidDate(date)) {
        res.status(400).json({ error: 'Please select a valid service and date.' });
        return;
      }

      const db = await readStore();
      const service = db.services.find((s) => s.id === serviceId && s.active);
      if (!service) {
        res.status(404).json({ error: 'Selected service is unavailable.' });
        return;
      }

      const result = computeAvailabilitySlots({
        date,
        durationMinutes: service.durationMinutes,
        slotIntervalMinutes: db.profile.slotIntervalMinutes,
        bufferMinutes: db.profile.bufferMinutes,
        hours: db.hours,
        holidays: db.holidays,
        bookings: db.bookings,
        excludeBookingId,
      });

      res.json({
        date,
        serviceId: service.id,
        durationMinutes: service.durationMinutes,
        ...result,
      });
    } catch {
      res.status(500).json({ error: 'Unable to check appointment availability.' });
    }
  });

  // ---- CREATE BOOKING (Atomic double-booking prevention) ----
  app.post('/api/bookings', bookingLimiter, async (req, res) => {
    try {
      const authedUser = await resolveSessionUser(req);
      const serviceId = cleanText(req.body?.serviceId, 80);
      const date = cleanText(req.body?.date, 20);
      const time = cleanText(req.body?.time, 10);
      const customerName = cleanText(req.body?.customerName, 120);
      const customerPhone = cleanText(req.body?.customerPhone, 32);
      const customerEmail = cleanText(req.body?.customerEmail, 254).toLowerCase();
      const notes = cleanText(req.body?.notes, 600);

      if (!serviceId || !isValidDate(date) || !isValidTime(time)) {
        res.status(400).json({ error: 'Please choose a valid service, date, and time slot.' });
        return;
      }
      if (customerName.length < 2) {
        res.status(400).json({ error: 'Please enter your full name.' });
        return;
      }
      if (!isValidPhone(customerPhone)) {
        res.status(400).json({ error: 'Please enter a valid phone number.' });
        return;
      }
      if (!isValidEmail(customerEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }

      const outcome = await mutateStore((db) => {
        const service = db.services.find((s) => s.id === serviceId && s.active);
        if (!service) {
          return { error: 'Selected service is no longer available.', status: 404 as const };
        }

        const availability = computeAvailabilitySlots({
          date,
          durationMinutes: service.durationMinutes,
          slotIntervalMinutes: db.profile.slotIntervalMinutes,
          bufferMinutes: db.profile.bufferMinutes,
          hours: db.hours,
          holidays: db.holidays,
          bookings: db.bookings,
        });

        if (availability.isClosed) {
          return { error: availability.closedReason || 'Studio is closed on this date.', status: 409 as const };
        }

        const matchingSlot = availability.slots.find((slot) => slot.time === time);
        if (!matchingSlot || !matchingSlot.available) {
          return {
            error: 'That time slot is no longer available. Please choose another open time.',
            status: 409 as const,
          };
        }

        let bookingId = generateBookingId();
        while (db.bookings.some((b) => b.id === bookingId)) {
          bookingId = generateBookingId();
        }

        const now = new Date().toISOString();
        const booking: BookingRecord = {
          id: bookingId,
          customerId: authedUser ? authedUser.id : null,
          customerName,
          customerPhone,
          customerEmail,
          serviceId: service.id,
          serviceName: service.name,
          serviceDurationMinutes: service.durationMinutes,
          price: service.price,
          currencySymbol: db.profile.currencySymbol,
          date,
          time,
          notes,
          status: 'pending',
          rescheduleRequest: null,
          createdAt: now,
          updatedAt: now,
        };

        db.bookings.unshift(booking);
        return { booking, profile: db.profile, status: 201 as const };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }

      await syncBookingToSupabase(outcome.booking, 'insert');

      const logs = await dispatchBookingNotifications('booking_created', outcome.booking, outcome.profile);
      await mutateStore((db) => {
        db.notifications.unshift(...logs);
        if (db.notifications.length > 500) db.notifications = db.notifications.slice(0, 500);
      });

      const accessToken = signBookingAccessToken(outcome.booking.id, outcome.booking.customerEmail);

      res.status(201).json({
        booking: outcome.booking,
        accessToken,
        notifications: logs,
      });
    } catch {
      res.status(500).json({ error: 'Could not complete your booking. Please try again.' });
    }
  });

  // ---- GET SINGLE BOOKING (Authorized via session, booking token, or matching email) ----
  app.get('/api/bookings/:id', async (req, res) => {
    try {
      const bookingId = cleanText(req.params.id, 60).toUpperCase();
      const emailParam = cleanText(req.query.email, 254).toLowerCase();
      const accessToken = cleanText(req.query.token, 500);
      const authedUser = await resolveSessionUser(req);

      const db = await readStore();
      const booking = db.bookings.find((b) => b.id.toUpperCase() === bookingId);
      if (!booking) {
        res.status(404).json({ error: 'Booking not found.' });
        return;
      }

      const isAdmin = authedUser?.role === 'admin';
      const isOwner = authedUser && (booking.customerId === authedUser.id || booking.customerEmail === authedUser.email);
      const hasValidToken = accessToken ? verifyBookingAccessToken(accessToken, booking.id) : false;
      const emailMatches = emailParam && booking.customerEmail.toLowerCase() === emailParam;

      if (!isAdmin && !isOwner && !hasValidToken && !emailMatches) {
        res.status(403).json({ error: 'Please verify your booking email or sign in to view this reservation.' });
        return;
      }

      const notifications = db.notifications.filter((n) => n.bookingId === booking.id).slice(0, 10);
      res.json({ booking, notifications, profile: db.profile });
    } catch {
      res.status(500).json({ error: 'Unable to retrieve booking details.' });
    }
  });

  // ---- CONTACT INQUIRIES ----
  app.post('/api/inquiries', inquiryLimiter, async (req, res) => {
    try {
      const name = cleanText(req.body?.name, 120);
      const email = cleanText(req.body?.email, 254).toLowerCase();
      const phone = cleanText(req.body?.phone, 32);
      const subject = cleanText(req.body?.subject, 160);
      const message = cleanText(req.body?.message, 2000);

      if (name.length < 2 || !isValidEmail(email) || message.length < 5) {
        res.status(400).json({ error: 'Please provide your name, a valid email address, and a message.' });
        return;
      }
      if (!isValidPhone(phone)) {
        res.status(400).json({ error: 'Please provide a valid phone / WhatsApp number.' });
        return;
      }

      const inquiry = await mutateStore((db) => {
        const record = {
          id: generateEntityId('inq'),
          name,
          email,
          phone,
          subject: subject || 'General inquiry',
          message,
          status: 'new' as const,
          createdAt: new Date().toISOString(),
        };
        db.inquiries.unshift(record);
        return record;
      });

      res.status(201).json({ inquiry });
    } catch {
      res.status(500).json({ error: 'Unable to submit your message right now.' });
    }
  });

  // ---- AUTHENTICATION ----
  app.get('/api/auth/admin-status', async (_req, res) => {
    try {
      const db = await readStore();
      const hasAdmin = db.users.some((u) => u.role === 'admin');
      const envAdminConfigured = Boolean(process.env.ADMIN_SETUP_PASSWORD?.trim());
      res.json({
        claimed: hasAdmin || envAdminConfigured,
        envAdminConfigured,
        adminId: ALLOWED_ADMIN_ID,
      });
    } catch {
      res.status(500).json({ error: 'Unable to check administrator setup status.' });
    }
  });

  // One-time first-run admin account claim restricted strictly to ALLOWED_ADMIN_ID (locks permanently once claimed)
  app.post('/api/auth/setup-admin', authLimiter, async (req, res) => {
    try {
      const username = cleanText(req.body?.username || req.body?.adminId, 60) || ALLOWED_ADMIN_ID;
      const name = cleanText(req.body?.name, 120) || username;
      const rawEmail = cleanText(req.body?.email, 254).toLowerCase();
      const email = rawEmail || `${username.toLowerCase().replace(/[^a-z0-9]/g, '')}@thelaundry963hz.local`;
      const phone = cleanText(req.body?.phone, 32);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (process.env.ADMIN_SETUP_PASSWORD?.trim()) {
        res.status(403).json({
          error: 'Administrator access is already managed via server environment configuration.',
        });
        return;
      }
      if (username.toLowerCase() !== ALLOWED_ADMIN_ID.toLowerCase()) {
        res.status(403).json({
          error: `Only Admin ID "${ALLOWED_ADMIN_ID}" is permitted to set up administrator access.`,
        });
        return;
      }
      if (rawEmail && !isValidEmail(rawEmail)) {
        res.status(400).json({ error: 'Enter a valid email address or leave email blank.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'Choose an administrator password of at least 6 characters.' });
        return;
      }

      const outcome = await mutateStore((db) => {
        if (db.users.some((u) => u.role === 'admin')) {
          return { error: 'An administrator account has already been set up.', status: 409 as const };
        }
        if (db.users.some((u) => u.email === email || (u.username && u.username.toLowerCase() === username.toLowerCase()))) {
          return { error: 'An account with this Admin ID or email already exists.', status: 409 as const };
        }
        const { salt, hash } = hashPassword(password);
        const user: StoredUser = {
          id: generateEntityId('usr'),
          username: ALLOWED_ADMIN_ID,
          name,
          email,
          phone,
          role: 'admin',
          passwordSalt: salt,
          passwordHash: hash,
          createdAt: new Date().toISOString(),
        };
        db.users.push(user);
        return { user, status: 201 as const };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }

      const token = signSessionToken({
        sub: outcome.user.id,
        role: outcome.user.role,
        email: outcome.user.email,
      });

      res.status(201).json({ user: toPublicUser(outcome.user), token });
    } catch {
      res.status(500).json({ error: 'Unable to complete administrator setup.' });
    }
  });

  app.post('/api/auth/register', authLimiter, async (req, res) => {
    try {
      const name = cleanText(req.body?.name, 120);
      const email = cleanText(req.body?.email, 254).toLowerCase();
      const phone = cleanText(req.body?.phone, 32);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (name.length < 2 || !isValidEmail(email)) {
        res.status(400).json({ error: 'Please provide your full name and a valid email address.' });
        return;
      }
      if (!isValidPhone(phone)) {
        res.status(400).json({ error: 'Please provide a valid phone / WhatsApp number.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }

      const outcome = await mutateStore((db) => {
        if (db.users.some((u) => u.email === email)) {
          return { error: 'An account with this email already exists.', status: 409 as const };
        }
        const { salt, hash } = hashPassword(password);
        const user: StoredUser = {
          id: generateEntityId('usr'),
          name,
          email,
          phone,
          role: 'customer',
          passwordSalt: salt,
          passwordHash: hash,
          createdAt: new Date().toISOString(),
        };
        db.users.push(user);

        // Link any prior guest bookings sharing this email address
        for (const booking of db.bookings) {
          if (!booking.customerId && booking.customerEmail.toLowerCase() === email) {
            booking.customerId = user.id;
          }
        }

        return { user, status: 201 as const };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }

      const token = signSessionToken({
        sub: outcome.user.id,
        role: outcome.user.role,
        email: outcome.user.email,
      });

      res.status(201).json({ user: toPublicUser(outcome.user), token });
    } catch {
      res.status(500).json({ error: 'Unable to create your account.' });
    }
  });

  app.post('/api/auth/login', authLimiter, async (req, res) => {
    try {
      const identifier = cleanText(req.body?.identifier || req.body?.adminId || req.body?.email, 254);
      const normalizedId = identifier.toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!normalizedId || !password) {
        res.status(400).json({ error: 'Enter your Admin ID or email address, and password.' });
        return;
      }

      // Server-configured admin secret override restricted exclusively to ALLOWED_ADMIN_ID
      const envAdminPassword = process.env.ADMIN_SETUP_PASSWORD?.trim();
      if (envAdminPassword && normalizedId === ALLOWED_ADMIN_ID.toLowerCase()) {
        const a = Buffer.from(password);
        const b = Buffer.from(envAdminPassword);
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
          const adminEmail = `${ALLOWED_ADMIN_ID.toLowerCase().replace(/[^a-z0-9]/g, '')}@thelaundry963hz.local`;
          const user = await mutateStore((db) => {
            let admin = db.users.find(
              (u) => u.role === 'admin' && u.username?.toLowerCase() === ALLOWED_ADMIN_ID.toLowerCase()
            );
            if (!admin) {
              const { salt, hash } = hashPassword(envAdminPassword);
              admin = {
                id: generateEntityId('usr'),
                username: ALLOWED_ADMIN_ID,
                name: ALLOWED_ADMIN_ID,
                email: adminEmail,
                phone: '+91 81519 42173',
                role: 'admin',
                passwordSalt: salt,
                passwordHash: hash,
                createdAt: new Date().toISOString(),
              };
              db.users.push(admin);
            }
            return admin;
          });
          const token = signSessionToken({ sub: user.id, role: user.role, email: user.email });
          res.json({ user: toPublicUser(user), token });
          return;
        }
        res.status(401).json({ error: 'Invalid administrator password.' });
        return;
      }

      const db = await readStore();
      const user = db.users.find(
        (u) =>
          u.email.toLowerCase() === normalizedId ||
          (u.username && u.username.toLowerCase() === normalizedId)
      );
      if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid Admin ID / email or password.' });
        return;
      }

      const token = signSessionToken({ sub: user.id, role: user.role, email: user.email });
      res.json({ user: toPublicUser(user), token });
    } catch {
      res.status(500).json({ error: 'Unable to sign in right now.' });
    }
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthedRequest, res) => {
    res.json({ user: toPublicUser(req.user!) });
  });

  app.patch('/api/auth/me', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const name = cleanText(req.body?.name, 120);
      const phone = cleanText(req.body?.phone, 32);

      if (name.length < 2) {
        res.status(400).json({ error: 'Please enter a valid full name.' });
        return;
      }
      if ((req.user?.role !== 'admin' || phone) && !isValidPhone(phone)) {
        res.status(400).json({ error: 'Please enter a valid phone / WhatsApp number.' });
        return;
      }

      const updated = await mutateStore((db) => {
        const user = db.users.find((u) => u.id === req.user!.id);
        if (!user) return null;
        user.name = name;
        user.phone = phone;
        return user;
      });

      if (!updated) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      res.json({ user: toPublicUser(updated) });
    } catch {
      res.status(500).json({ error: 'Unable to update your profile.' });
    }
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.json({ ok: true });
  });

  // ---- CUSTOMER DASHBOARD ROUTES ----
  app.get('/api/customer/bookings', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const db = await readStore();
      const user = req.user!;
      const bookings = db.bookings
        .filter((b) => b.customerId === user.id || b.customerEmail.toLowerCase() === user.email.toLowerCase())
        .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
      const reviews = db.reviews.filter((r) => r.bookingId && bookings.some((b) => b.id === r.bookingId));
      res.json({ bookings, reviews });
    } catch {
      res.status(500).json({ error: 'Unable to load your appointments.' });
    }
  });

  app.post('/api/customer/bookings/:id/cancel', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const bookingId = cleanText(req.params.id, 60);
      const reason = cleanText(req.body?.reason, 400);
      const user = req.user!;

      const outcome = await mutateStore((db) => {
        const booking = db.bookings.find((b) => b.id === bookingId);
        if (!booking) return { error: 'Booking not found.', status: 404 as const };
        if (booking.customerId !== user.id && booking.customerEmail.toLowerCase() !== user.email.toLowerCase()) {
          return { error: 'Unauthorized booking access.', status: 403 as const };
        }
        if (booking.status === 'completed' || booking.status === 'cancelled' || booking.status === 'rejected') {
          return { error: 'This appointment can no longer be cancelled.', status: 409 as const };
        }
        booking.status = 'cancellation_requested';
        booking.cancellationReason = reason;
        booking.updatedAt = new Date().toISOString();
        return { booking, profile: db.profile, status: 200 as const };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }

      await syncBookingToSupabase(outcome.booking, 'update');

      const logs = await dispatchBookingNotifications('booking_cancelled', outcome.booking, outcome.profile);
      await mutateStore((db) => {
        db.notifications.unshift(...logs);
      });

      res.json({ booking: outcome.booking, notifications: logs });
    } catch {
      res.status(500).json({ error: 'Unable to submit cancellation request.' });
    }
  });

  app.post('/api/customer/bookings/:id/reschedule', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const bookingId = cleanText(req.params.id, 60);
      const requestedDate = cleanText(req.body?.date, 20);
      const requestedTime = cleanText(req.body?.time, 10);
      const reason = cleanText(req.body?.reason, 400);
      const user = req.user!;

      if (!isValidDate(requestedDate) || !isValidTime(requestedTime)) {
        res.status(400).json({ error: 'Please choose a valid new date and time.' });
        return;
      }

      const outcome = await mutateStore((db) => {
        const booking = db.bookings.find((b) => b.id === bookingId);
        if (!booking) return { error: 'Booking not found.', status: 404 as const };
        if (booking.customerId !== user.id && booking.customerEmail.toLowerCase() !== user.email.toLowerCase()) {
          return { error: 'Unauthorized booking access.', status: 403 as const };
        }
        if (booking.status === 'completed' || booking.status === 'cancelled' || booking.status === 'rejected') {
          return { error: 'This appointment cannot be rescheduled.', status: 409 as const };
        }

        const availability = computeAvailabilitySlots({
          date: requestedDate,
          durationMinutes: booking.serviceDurationMinutes,
          slotIntervalMinutes: db.profile.slotIntervalMinutes,
          bufferMinutes: db.profile.bufferMinutes,
          hours: db.hours,
          holidays: db.holidays,
          bookings: db.bookings,
          excludeBookingId: booking.id,
        });

        const slot = availability.slots.find((s) => s.time === requestedTime);
        if (availability.isClosed || !slot || !slot.available) {
          return { error: 'The requested date or time slot is not available.', status: 409 as const };
        }

        booking.status = 'reschedule_requested';
        booking.rescheduleRequest = {
          requestedDate,
          requestedTime,
          reason,
          requestedAt: new Date().toISOString(),
        };
        booking.updatedAt = new Date().toISOString();
        return { booking, profile: db.profile, status: 200 as const };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }

      await syncBookingToSupabase(outcome.booking, 'update');

      const logs = await dispatchBookingNotifications('reschedule_requested', outcome.booking, outcome.profile);
      await mutateStore((db) => {
        db.notifications.unshift(...logs);
      });

      res.json({ booking: outcome.booking, notifications: logs });
    } catch {
      res.status(500).json({ error: 'Unable to submit reschedule request.' });
    }
  });

  app.post('/api/customer/reviews', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const bookingId = cleanText(req.body?.bookingId, 60);
      const rating = Number(req.body?.rating);
      const comment = cleanText(req.body?.comment, 800);
      const user = req.user!;

      if (!bookingId || !Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length < 10) {
        res.status(400).json({ error: 'Please provide a rating (1–5) and a short review (at least 10 characters).' });
        return;
      }

      const outcome = await mutateStore((db) => {
        const booking = db.bookings.find((b) => b.id === bookingId);
        if (!booking) return { error: 'Booking not found.', status: 404 as const };
        if (booking.customerId !== user.id && booking.customerEmail.toLowerCase() !== user.email.toLowerCase()) {
          return { error: 'You can only review your own completed visits.', status: 403 as const };
        }
        if (booking.status !== 'completed') {
          return { error: 'Reviews can be left once an appointment is completed.', status: 409 as const };
        }
        if (db.reviews.some((r) => r.bookingId === bookingId)) {
          return { error: 'A review has already been submitted for this appointment.', status: 409 as const };
        }

        const review = {
          id: generateEntityId('rev'),
          authorName: user.name,
          serviceLabel: booking.serviceName,
          rating,
          comment,
          source: 'verified_booking' as const,
          bookingId: booking.id,
          approved: false, // Admin reviews before publishing publicly
          createdAt: new Date().toISOString(),
        };
        db.reviews.unshift(review);
        return { review, status: 201 as const };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }

      res.status(201).json({ review: outcome.review });
    } catch {
      res.status(500).json({ error: 'Unable to submit review.' });
    }
  });

  // ---- ADMIN DASHBOARD ROUTES ----
  app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
    try {
      const db = await readStore();
      const todayIso = computeTodayIso();

      const totalBookings = db.bookings.length;
      const todayAppointments = db.bookings.filter(
        (b) => b.date === todayIso && b.status !== 'cancelled' && b.status !== 'rejected'
      ).length;
      const upcomingAppointments = db.bookings.filter(
        (b) => b.date >= todayIso && (b.status === 'pending' || b.status === 'confirmed' || b.status === 'reschedule_requested')
      ).length;
      const completedAppointments = db.bookings.filter((b) => b.status === 'completed').length;
      const cancelledAppointments = db.bookings.filter(
        (b) => b.status === 'cancelled' || b.status === 'rejected'
      ).length;
      const pendingApproval = db.bookings.filter(
        (b) => b.status === 'pending' || b.status === 'reschedule_requested' || b.status === 'cancellation_requested'
      ).length;

      const completedRevenue = db.bookings
        .filter((b) => b.status === 'completed')
        .reduce((sum, b) => sum + b.price, 0);
      const projectedRevenue = db.bookings
        .filter((b) => b.status === 'confirmed' || b.status === 'pending' || b.status === 'reschedule_requested')
        .reduce((sum, b) => sum + b.price, 0);
      const totalRevenue = completedRevenue + projectedRevenue;

      const customerEmails = new Set<string>();
      for (const u of db.users) {
        if (u.role === 'customer') customerEmails.add(u.email.toLowerCase());
      }
      for (const b of db.bookings) {
        customerEmails.add(b.customerEmail.toLowerCase());
      }

      // 7-day rolling schedule overview starting today
      const dailySeries: AdminOverviewStats['dailySeries'] = [];
      for (let offset = 0; offset < 7; offset += 1) {
        const d = new Date();
        d.setUTCDate(d.getUTCDate() + offset);
        const iso = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
        const dayBookings = db.bookings.filter(
          (b) => b.date === iso && b.status !== 'cancelled' && b.status !== 'rejected'
        );
        dailySeries.push({
          date: iso,
          label,
          count: dayBookings.length,
          revenue: dayBookings.reduce((sum, b) => sum + b.price, 0),
        });
      }

      const stats: AdminOverviewStats = {
        totalBookings,
        todayAppointments,
        upcomingAppointments,
        completedAppointments,
        cancelledAppointments,
        pendingApproval,
        totalRevenue,
        completedRevenue,
        projectedRevenue,
        totalCustomers: customerEmails.size,
        newInquiries: db.inquiries.filter((i) => i.status === 'new').length,
        dailySeries,
      };

      res.json({ stats, currencySymbol: db.profile.currencySymbol, integrations: getNotificationConfigStatus() });
    } catch {
      res.status(500).json({ error: 'Unable to load dashboard analytics.' });
    }
  });

  app.get('/api/admin/bookings', requireAdmin, async (_req, res) => {
    try {
      const db = await readStore();
      const sorted = [...db.bookings].sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
      res.json({ bookings: sorted });
    } catch {
      res.status(500).json({ error: 'Unable to load bookings.' });
    }
  });

  app.patch('/api/admin/bookings/:id', requireAdmin, async (req, res) => {
    try {
      const bookingId = cleanText(req.params.id, 60);
      const action = cleanText(req.body?.action, 40);
      const adminNotes = cleanText(req.body?.adminNotes, 500);

      const allowedActions = [
        'confirm',
        'reject',
        'complete',
        'cancel',
        'approve_reschedule',
        'decline_reschedule',
        'notes',
      ];
      if (!allowedActions.includes(action)) {
        res.status(400).json({ error: 'Unsupported booking action.' });
        return;
      }

      const outcome = await mutateStore((db) => {
        const booking = db.bookings.find((b) => b.id === bookingId);
        if (!booking) return { error: 'Booking not found.', status: 404 as const };

        let event: 'booking_confirmed' | 'booking_rejected' | 'booking_cancelled' | 'reschedule_approved' | null = null;

        if (action === 'confirm') {
          booking.status = 'confirmed';
          event = 'booking_confirmed';
        } else if (action === 'reject') {
          booking.status = 'rejected';
          event = 'booking_rejected';
        } else if (action === 'complete') {
          booking.status = 'completed';
        } else if (action === 'cancel') {
          booking.status = 'cancelled';
          event = 'booking_cancelled';
        } else if (action === 'approve_reschedule') {
          if (!booking.rescheduleRequest) {
            return { error: 'No pending reschedule request on this booking.', status: 409 as const };
          }
          const { requestedDate, requestedTime } = booking.rescheduleRequest;
          const availability = computeAvailabilitySlots({
            date: requestedDate,
            durationMinutes: booking.serviceDurationMinutes,
            slotIntervalMinutes: db.profile.slotIntervalMinutes,
            bufferMinutes: db.profile.bufferMinutes,
            hours: db.hours,
            holidays: db.holidays,
            bookings: db.bookings,
            excludeBookingId: booking.id,
          });
          const slot = availability.slots.find((s) => s.time === requestedTime);
          if (availability.isClosed || !slot || !slot.available) {
            return { error: 'Requested reschedule slot is no longer available.', status: 409 as const };
          }
          booking.date = requestedDate;
          booking.time = requestedTime;
          booking.rescheduleRequest = null;
          booking.status = 'confirmed';
          event = 'reschedule_approved';
        } else if (action === 'decline_reschedule') {
          booking.rescheduleRequest = null;
          booking.status = 'confirmed';
        }

        if (typeof req.body?.adminNotes === 'string') {
          booking.adminNotes = adminNotes;
        }
        booking.updatedAt = new Date().toISOString();

        return { booking, profile: db.profile, event, status: 200 as const };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }

      await syncBookingToSupabase(outcome.booking, 'update');

      let logs: Awaited<ReturnType<typeof dispatchBookingNotifications>> = [];
      if (outcome.event) {
        logs = await dispatchBookingNotifications(outcome.event, outcome.booking, outcome.profile);
        await mutateStore((db) => {
          db.notifications.unshift(...logs);
        });
      }

      res.json({ booking: outcome.booking, notifications: logs });
    } catch {
      res.status(500).json({ error: 'Unable to update booking status.' });
    }
  });

  app.post('/api/admin/bookings/:id/remind', requireAdmin, async (req, res) => {
    try {
      const bookingId = cleanText(req.params.id, 60);
      const db = await readStore();
      const booking = db.bookings.find((b) => b.id === bookingId);
      if (!booking) {
        res.status(404).json({ error: 'Booking not found.' });
        return;
      }
      const logs = await dispatchBookingNotifications('reminder', booking, db.profile);
      await mutateStore((store) => {
        store.notifications.unshift(...logs);
      });
      res.json({ notifications: logs });
    } catch {
      res.status(500).json({ error: 'Unable to send appointment reminder.' });
    }
  });

  // Services CRUD
  app.get('/api/admin/services', requireAdmin, async (_req, res) => {
    const db = await readStore();
    res.json({ services: db.services });
  });

  app.post('/api/admin/services', requireAdmin, async (req, res) => {
    try {
      const name = cleanText(req.body?.name, 120);
      const category = cleanText(req.body?.category, 60);
      const shortDescription = cleanText(req.body?.shortDescription, 260);
      const description = cleanText(req.body?.description, 2000);
      const price = Number(req.body?.price);
      const priceUnit = cleanText(req.body?.priceUnit, 30);
      const durationMinutes = Number(req.body?.durationMinutes);
      const imageUrl = cleanText(req.body?.imageUrl, 500);
      const preparationNotes = cleanText(req.body?.preparationNotes, 500);
      const includedSteps = Array.isArray(req.body?.includedSteps)
        ? req.body.includedSteps.map((s: unknown) => cleanText(s, 180)).filter(Boolean).slice(0, 12)
        : [];
      const featured = Boolean(req.body?.featured);
      const active = req.body?.active !== false;

      if (
        name.length < 2 ||
        !category ||
        !Number.isFinite(price) ||
        price < 0 ||
        price > 1000000 ||
        durationMinutes < 15 ||
        durationMinutes > 480
      ) {
        res.status(400).json({ error: 'Provide valid service name, category, price, and duration (15–480 min).' });
        return;
      }
      if (imageUrl && !isSafeUrl(imageUrl, true)) {
        res.status(400).json({ error: 'Image URL must use https://, http://, or a local studio asset path.' });
        return;
      }

      const service = await mutateStore((db) => {
        let slug = slugify(name) || generateEntityId('svc');
        if (db.services.some((s) => s.slug === slug)) {
          slug = `${slug}-${generateEntityId('x').slice(-4)}`;
        }
        const record = {
          id: generateEntityId('svc'),
          slug,
          name,
          category,
          shortDescription: shortDescription || description.slice(0, 160),
          description: description || shortDescription,
          price: Math.round(price * 100) / 100,
          priceUnit,
          durationMinutes: Math.round(durationMinutes),
          imageUrl: imageUrl || '/src/assets/images/laundry_wash_fold_1798264467307.jpg',
          includedSteps,
          preparationNotes,
          featured,
          active,
          createdAt: new Date().toISOString(),
        };
        db.services.unshift(record);
        return record;
      });

      res.status(201).json({ service });
    } catch {
      res.status(500).json({ error: 'Unable to create service.' });
    }
  });

  app.patch('/api/admin/services/:id', requireAdmin, async (req, res) => {
    try {
      const id = cleanText(req.params.id, 80);
      const outcome = await mutateStore((db) => {
        const service = db.services.find((s) => s.id === id);
        if (!service) return { error: 'Service not found.', status: 404 as const };

        if (typeof req.body?.name === 'string') {
          const name = cleanText(req.body.name, 120);
          if (name.length < 2) return { error: 'Service name is too short.', status: 400 as const };
          service.name = name;
        }
        if (typeof req.body?.category === 'string') {
          service.category = cleanText(req.body.category, 60) || service.category;
        }
        if (typeof req.body?.shortDescription === 'string') {
          service.shortDescription = cleanText(req.body.shortDescription, 260);
        }
        if (typeof req.body?.description === 'string') {
          service.description = cleanText(req.body.description, 2000);
        }
        if (req.body?.price !== undefined) {
          const price = Number(req.body.price);
          if (!Number.isFinite(price) || price < 0 || price > 1000000) {
            return { error: 'Price must be a valid non-negative amount.', status: 400 as const };
          }
          service.price = Math.round(price * 100) / 100;
        }
        if (typeof req.body?.priceUnit === 'string') {
          service.priceUnit = cleanText(req.body.priceUnit, 30);
        }
        if (req.body?.durationMinutes !== undefined) {
          const dur = Number(req.body.durationMinutes);
          if (Number.isNaN(dur) || dur < 15 || dur > 480) {
            return { error: 'Duration must be between 15 and 480 minutes.', status: 400 as const };
          }
          service.durationMinutes = Math.round(dur);
        }
        if (typeof req.body?.imageUrl === 'string') {
          const url = cleanText(req.body.imageUrl, 500);
          if (url && !isSafeUrl(url, true)) return { error: 'Invalid image URL.', status: 400 as const };
          service.imageUrl = url || service.imageUrl;
        }
        if (typeof req.body?.preparationNotes === 'string') {
          service.preparationNotes = cleanText(req.body.preparationNotes, 500);
        }
        if (Array.isArray(req.body?.includedSteps)) {
          service.includedSteps = req.body.includedSteps
            .map((s: unknown) => cleanText(s, 180))
            .filter(Boolean)
            .slice(0, 12);
        }
        if (typeof req.body?.featured === 'boolean') service.featured = req.body.featured;
        if (typeof req.body?.active === 'boolean') service.active = req.body.active;

        return { service, status: 200 as const };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }

      res.json({ service: outcome.service });
    } catch {
      res.status(500).json({ error: 'Unable to update service.' });
    }
  });

  app.delete('/api/admin/services/:id', requireAdmin, async (req, res) => {
    try {
      const id = cleanText(req.params.id, 80);
      const removed = await mutateStore((db) => {
        const index = db.services.findIndex((s) => s.id === id);
        if (index === -1) return false;
        db.services.splice(index, 1);
        return true;
      });
      if (!removed) {
        res.status(404).json({ error: 'Service not found.' });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to delete service.' });
    }
  });

  // Customers summary
  app.get('/api/admin/customers', requireAdmin, async (_req, res) => {
    try {
      const db = await readStore();
      const map = new Map<
        string,
        {
          email: string;
          name: string;
          phone: string;
          hasAccount: boolean;
          bookingsCount: number;
          completedCount: number;
          totalSpend: number;
          lastVisit: string | null;
        }
      >();

      for (const u of db.users) {
        if (u.role !== 'customer') continue;
        map.set(u.email.toLowerCase(), {
          email: u.email,
          name: u.name,
          phone: u.phone,
          hasAccount: true,
          bookingsCount: 0,
          completedCount: 0,
          totalSpend: 0,
          lastVisit: null,
        });
      }

      for (const b of db.bookings) {
        const key = b.customerEmail.toLowerCase();
        const existing = map.get(key) || {
          email: b.customerEmail,
          name: b.customerName,
          phone: b.customerPhone,
          hasAccount: false,
          bookingsCount: 0,
          completedCount: 0,
          totalSpend: 0,
          lastVisit: null,
        };
        existing.bookingsCount += 1;
        if (b.status === 'completed') {
          existing.completedCount += 1;
          existing.totalSpend += b.price;
        }
        if (!existing.lastVisit || b.date > existing.lastVisit) {
          existing.lastVisit = b.date;
        }
        map.set(key, existing);
      }

      res.json({ customers: Array.from(map.values()).sort((a, b) => b.bookingsCount - a.bookingsCount) });
    } catch {
      res.status(500).json({ error: 'Unable to load customers.' });
    }
  });

  // Business hours & holidays
  app.put('/api/admin/hours', requireAdmin, async (req, res) => {
    try {
      const incoming = req.body?.hours;
      if (!Array.isArray(incoming) || incoming.length !== 7) {
        res.status(400).json({ error: 'Provide opening hours for all 7 days of the week.' });
        return;
      }

      const normalized: BusinessDayHours[] = [];
      for (const dayKey of DAY_NAMES) {
        const row = incoming.find((item: unknown) => (item as BusinessDayHours)?.day === dayKey) as
          | BusinessDayHours
          | undefined;
        if (!row || !isValidTime(row.openTime) || !isValidTime(row.closeTime)) {
          res.status(400).json({ error: `Invalid opening or closing time for ${dayKey}.` });
          return;
        }
        if (row.isOpen && row.openTime >= row.closeTime) {
          res.status(400).json({ error: `Closing time must be after opening time for ${dayKey}.` });
          return;
        }
        normalized.push({
          day: dayKey,
          label: dayKey.charAt(0).toUpperCase() + dayKey.slice(1),
          isOpen: Boolean(row.isOpen),
          openTime: row.openTime,
          closeTime: row.closeTime,
        });
      }

      await mutateStore((db) => {
        db.hours = normalized;
        if (req.body?.slotIntervalMinutes !== undefined) {
          const interval = Number(req.body.slotIntervalMinutes);
          if (interval >= 15 && interval <= 120) db.profile.slotIntervalMinutes = Math.round(interval);
        }
        if (req.body?.bufferMinutes !== undefined) {
          const buffer = Number(req.body.bufferMinutes);
          if (buffer >= 0 && buffer <= 60) db.profile.bufferMinutes = Math.round(buffer);
        }
      });

      res.json({ hours: normalized });
    } catch {
      res.status(500).json({ error: 'Unable to save opening hours.' });
    }
  });

  app.post('/api/admin/holidays', requireAdmin, async (req, res) => {
    try {
      const date = cleanText(req.body?.date, 20);
      const reason = cleanText(req.body?.reason, 160);
      if (!isValidDate(date)) {
        res.status(400).json({ error: 'Provide a valid holiday date (YYYY-MM-DD).' });
        return;
      }

      const outcome = await mutateStore((db) => {
        if (db.holidays.some((h) => h.date === date)) {
          return { error: 'That date is already listed as a holiday.', status: 409 as const };
        }
        const holiday = {
          id: generateEntityId('hol'),
          date,
          reason: reason || 'Closed',
        };
        db.holidays.push(holiday);
        db.holidays.sort((a, b) => a.date.localeCompare(b.date));
        return { holiday, status: 201 as const };
      });

      if ('error' in outcome) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }

      res.status(201).json({ holiday: outcome.holiday });
    } catch {
      res.status(500).json({ error: 'Unable to add holiday date.' });
    }
  });

  app.delete('/api/admin/holidays/:id', requireAdmin, async (req, res) => {
    try {
      const id = cleanText(req.params.id, 60);
      const removed = await mutateStore((db) => {
        const idx = db.holidays.findIndex((h) => h.id === id);
        if (idx === -1) return false;
        db.holidays.splice(idx, 1);
        return true;
      });
      if (!removed) {
        res.status(404).json({ error: 'Holiday not found.' });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to remove holiday.' });
    }
  });

  // Business Profile & CMS Content
  app.put('/api/admin/profile', requireAdmin, async (req, res) => {
    try {
      const body = req.body ?? {};
      const googleMapsUrl = cleanText(body.googleMapsUrl, 500);
      const instagramUrl = cleanText(body.instagramUrl, 500);
      const email = cleanText(body.email, 254);

      if (googleMapsUrl && !isSafeUrl(googleMapsUrl, false)) {
        res.status(400).json({ error: 'Google Maps URL must start with https:// or http://.' });
        return;
      }
      if (instagramUrl && !isSafeUrl(instagramUrl, false)) {
        res.status(400).json({ error: 'Social link must start with https:// or http://.' });
        return;
      }
      if (email && !isValidEmail(email)) {
        res.status(400).json({ error: 'Enter a valid business email address.' });
        return;
      }

      const updated = await mutateStore((db) => {
        db.profile = {
          ...db.profile,
          name: cleanText(body.name, 100) || db.profile.name,
          shortName: cleanText(body.shortName, 40) || db.profile.shortName,
          category: cleanText(body.category, 100) || db.profile.category,
          tagline: cleanText(body.tagline, 200),
          description: cleanText(body.description, 1000),
          aboutStory: cleanText(body.aboutStory, 2500),
          heroHeadline: cleanText(body.heroHeadline, 140) || db.profile.heroHeadline,
          heroSubheadline: cleanText(body.heroSubheadline, 360),
          address: cleanText(body.address, 260),
          city: cleanText(body.city, 120),
          googleMapsUrl: googleMapsUrl || 'https://www.google.com/maps',
          phone: cleanText(body.phone, 32),
          whatsapp: cleanText(body.whatsapp, 32),
          email,
          instagramUrl,
          currency: cleanText(body.currency, 8) || db.profile.currency,
          currencySymbol: cleanText(body.currencySymbol, 6) || db.profile.currencySymbol,
          cancellationPolicy: cleanText(body.cancellationPolicy, 500),
          verifiedNotice: cleanText(body.verifiedNotice, 400),
          isProfileCustomized: true,
        };
        return db.profile;
      });

      res.json({ profile: updated });
    } catch {
      res.status(500).json({ error: 'Unable to update business profile.' });
    }
  });

  // Gallery management
  app.post('/api/admin/gallery', requireAdmin, async (req, res) => {
    try {
      const title = cleanText(req.body?.title, 100);
      const caption = cleanText(req.body?.caption, 280);
      const category = cleanText(req.body?.category, 60) || 'Studio';
      const imageUrl = cleanText(req.body?.imageUrl, 500);

      if (!title || !imageUrl || !isSafeUrl(imageUrl, true)) {
        res.status(400).json({ error: 'Provide a title and a valid image URL (https:// or studio asset).' });
        return;
      }

      const item = await mutateStore((db) => {
        const record = {
          id: generateEntityId('gal'),
          title,
          caption,
          category,
          imageUrl,
          createdAt: new Date().toISOString(),
        };
        db.gallery.unshift(record);
        return record;
      });

      res.status(201).json({ item });
    } catch {
      res.status(500).json({ error: 'Unable to add gallery image.' });
    }
  });

  app.delete('/api/admin/gallery/:id', requireAdmin, async (req, res) => {
    try {
      const id = cleanText(req.params.id, 60);
      const removed = await mutateStore((db) => {
        const idx = db.gallery.findIndex((g) => g.id === id);
        if (idx === -1) return false;
        db.gallery.splice(idx, 1);
        return true;
      });
      if (!removed) {
        res.status(404).json({ error: 'Gallery item not found.' });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to remove gallery item.' });
    }
  });

  // Reviews management
  app.get('/api/admin/reviews', requireAdmin, async (_req, res) => {
    const db = await readStore();
    res.json({ reviews: [...db.reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
  });

  app.post('/api/admin/reviews', requireAdmin, async (req, res) => {
    try {
      const authorName = cleanText(req.body?.authorName, 100);
      const serviceLabel = cleanText(req.body?.serviceLabel, 100);
      const rating = Number(req.body?.rating);
      const comment = cleanText(req.body?.comment, 800);
      const source = req.body?.source === 'google_maps' ? 'google_maps' : 'admin';

      if (!authorName || !Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length < 10) {
        res.status(400).json({ error: 'Provide author name, rating (1–5), and review text.' });
        return;
      }

      const review = await mutateStore((db) => {
        const record = {
          id: generateEntityId('rev'),
          authorName,
          serviceLabel: serviceLabel || db.profile.category,
          rating,
          comment,
          source: source as 'google_maps' | 'admin',
          approved: true,
          createdAt: new Date().toISOString(),
        };
        db.reviews.unshift(record);
        return record;
      });

      res.status(201).json({ review });
    } catch {
      res.status(500).json({ error: 'Unable to add review.' });
    }
  });

  app.patch('/api/admin/reviews/:id', requireAdmin, async (req, res) => {
    try {
      const id = cleanText(req.params.id, 60);
      const approved = Boolean(req.body?.approved);
      const review = await mutateStore((db) => {
        const found = db.reviews.find((r) => r.id === id);
        if (!found) return null;
        found.approved = approved;
        return found;
      });
      if (!review) {
        res.status(404).json({ error: 'Review not found.' });
        return;
      }
      res.json({ review });
    } catch {
      res.status(500).json({ error: 'Unable to update review.' });
    }
  });

  app.delete('/api/admin/reviews/:id', requireAdmin, async (req, res) => {
    try {
      const id = cleanText(req.params.id, 60);
      const removed = await mutateStore((db) => {
        const idx = db.reviews.findIndex((r) => r.id === id);
        if (idx === -1) return false;
        db.reviews.splice(idx, 1);
        return true;
      });
      if (!removed) {
        res.status(404).json({ error: 'Review not found.' });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to delete review.' });
    }
  });

  // Inquiries & Notifications log
  app.get('/api/admin/inquiries', requireAdmin, async (_req, res) => {
    const db = await readStore();
    res.json({ inquiries: db.inquiries });
  });

  app.patch('/api/admin/inquiries/:id', requireAdmin, async (req, res) => {
    try {
      const id = cleanText(req.params.id, 60);
      const status = cleanText(req.body?.status, 20);
      if (status !== 'new' && status !== 'reviewed' && status !== 'resolved') {
        res.status(400).json({ error: 'Invalid inquiry status.' });
        return;
      }
      const inquiry = await mutateStore((db) => {
        const found = db.inquiries.find((i) => i.id === id);
        if (!found) return null;
        found.status = status;
        return found;
      });
      if (!inquiry) {
        res.status(404).json({ error: 'Inquiry not found.' });
        return;
      }
      res.json({ inquiry });
    } catch {
      res.status(500).json({ error: 'Unable to update inquiry.' });
    }
  });

  app.get('/api/admin/notifications', requireAdmin, async (_req, res) => {
    const db = await readStore();
    res.json({
      notifications: db.notifications.slice(0, 120),
      integrations: getNotificationConfigStatus(),
    });
  });

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite dev middleware vs static production dist
  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`THE LAUNDRY 963Hz server listening on http://localhost:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
