import type { BookingRecord, BusinessDayHours, HolidayDate, TimeSlot } from '../src/types.ts';

export const DAY_NAMES = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

export function cleanText(value: unknown, maxLength = 500): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/[^\d]/g, '');
  return digits.length >= 7 && digits.length <= 15 && phone.length <= 28;
}

export function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === date;
}

export function isValidTime(time: string): boolean {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(time);
}

export function isSafeUrl(url: string, allowRelativeAsset = false): boolean {
  if (!url) return true;
  if (allowRelativeAsset && /^\/src\/assets\/[a-zA-Z0-9._/-]+$/.test(url)) {
    return !url.includes('..');
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map((n) => parseInt(n, 10));
  return hours * 60 + minutes;
}

export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTimeLabel(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = parseInt(hStr, 10);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${mStr} ${suffix}`;
}

export function isBlockingStatus(status: BookingRecord['status']): boolean {
  return (
    status === 'pending' ||
    status === 'confirmed' ||
    status === 'reschedule_requested' ||
    status === 'cancellation_requested'
  );
}

export function hasOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
  bufferMinutes: number
): boolean {
  return startA < endB + bufferMinutes && startB < endA + bufferMinutes;
}

export function computeTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function computeAvailabilitySlots(params: {
  date: string;
  durationMinutes: number;
  slotIntervalMinutes: number;
  bufferMinutes: number;
  hours: BusinessDayHours[];
  holidays: HolidayDate[];
  bookings: BookingRecord[];
  excludeBookingId?: string;
}): { isClosed: boolean; closedReason?: string; slots: TimeSlot[] } {
  const {
    date,
    durationMinutes,
    slotIntervalMinutes,
    bufferMinutes,
    hours,
    holidays,
    bookings,
    excludeBookingId,
  } = params;

  const holiday = holidays.find((h) => h.date === date);
  if (holiday) {
    return {
      isClosed: true,
      closedReason: holiday.reason || 'Closed for holiday',
      slots: [],
    };
  }

  const parsed = new Date(`${date}T00:00:00Z`);
  const dayKey = DAY_NAMES[parsed.getUTCDay()];
  const dayConfig = hours.find((h) => h.day === dayKey);
  if (!dayConfig || !dayConfig.isOpen) {
    return {
      isClosed: true,
      closedReason: `Closed on ${dayConfig?.label ?? dayKey}`,
      slots: [],
    };
  }

  const openMinutes = timeToMinutes(dayConfig.openTime);
  const closeMinutes = timeToMinutes(dayConfig.closeTime);
  const safeInterval = Math.max(15, Math.min(120, slotIntervalMinutes || 30));
  const safeBuffer = Math.max(0, Math.min(60, bufferMinutes || 0));

  const dayBookings = bookings.filter(
    (b) => b.date === date && b.id !== excludeBookingId && isBlockingStatus(b.status)
  );

  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const slots: TimeSlot[] = [];

  for (let start = openMinutes; start + durationMinutes <= closeMinutes; start += safeInterval) {
    const end = start + durationMinutes;
    const time = minutesToTime(start);
    let available = true;
    let reason: string | undefined;

    if (date < todayIso) {
      available = false;
      reason = 'Past date';
    } else if (date === todayIso && start <= currentMinutes + 30) {
      available = false;
      reason = 'Lead time passed';
    }

    if (available) {
      const conflict = dayBookings.find((b) => {
        const bStart = timeToMinutes(b.time);
        const bEnd = bStart + b.serviceDurationMinutes;
        return hasOverlap(start, end, bStart, bEnd, safeBuffer);
      });
      if (conflict) {
        available = false;
        reason = 'Already booked';
      }
    }

    slots.push({
      time,
      label: formatTimeLabel(time),
      available,
      reason,
    });
  }

  return { isClosed: false, slots };
}
