import type { BookingRecord, BusinessProfile } from '../types.ts';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    token?: string | null;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      typeof data?.error === 'string' ? data.error : 'Request failed. Please try again.',
      response.status
    );
  }
  return data as T;
}

export function formatCurrency(amount: number, symbol = '₹'): string {
  if (!amount || amount <= 0) return 'Confirm in-store';
  return `${symbol}${amount.toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatServicePrice(amount: number, symbol = '₹', priceUnit?: string): string {
  if (!amount || amount <= 0) return 'Confirm in-store';
  const base = formatCurrency(amount, symbol);
  const unit = (priceUnit || '').replace(/^per\s+/i, '').trim();
  return unit ? `${base} / ${unit}` : base;
}

export function formatTime12h(time24: string): string {
  if (!time24 || !time24.includes(':')) return time24;
  const [hStr, mStr] = time24.split(':');
  const h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return time24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${mStr} ${suffix}`;
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return '';
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function buildWhatsAppHref(whatsappNumber: string, message?: string): string | null {
  const digits = whatsappNumber.replace(/[^\d]/g, '');
  if (digits.length < 7) return null;
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function buildMapsHref(profile: BusinessProfile): string {
  if (profile.googleMapsUrl && /^https?:\/\//i.test(profile.googleMapsUrl)) {
    return profile.googleMapsUrl;
  }
  const query = [profile.name, profile.address, profile.city].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query || profile.name)}`;
}

export function downloadBookingIcs(booking: BookingRecord, profile: BusinessProfile) {
  const startParts = booking.date.split('-').map(Number);
  const timeParts = booking.time.split(':').map(Number);
  const start = new Date(Date.UTC(startParts[0], startParts[1] - 1, startParts[2], timeParts[0], timeParts[1], 0));
  const end = new Date(start.getTime() + booking.serviceDurationMinutes * 60 * 1000);

  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');

  const escapeIcs = (value: string) => value.replace(/\\/g, '\\\\').replace(/[,;]/g, '\\$&').replace(/\n/g, '\\n');

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//THE LAUNDRY 963Hz//Booking Platform//EN',
    'BEGIN:VEVENT',
    `UID:${booking.id}@thelaundry963hz`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${escapeIcs(`${booking.serviceName} — ${profile.name}`)}`,
    `DESCRIPTION:${escapeIcs(`Booking ID: ${booking.id}\nStatus: ${booking.status}\n${profile.cancellationPolicy}`)}`,
    `LOCATION:${escapeIcs([profile.address, profile.city].filter(Boolean).join(', '))}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsLines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${booking.id}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function getStatusLabel(status: BookingRecord['status']): string {
  switch (status) {
    case 'pending':
      return 'Pending review';
    case 'confirmed':
      return 'Confirmed';
    case 'reschedule_requested':
      return 'Reschedule requested';
    case 'cancellation_requested':
      return 'Cancellation requested';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
    case 'rejected':
      return 'Declined';
    default:
      return status;
  }
}

export function getStatusTextClass(status: BookingRecord['status']): string {
  switch (status) {
    case 'confirmed':
    case 'completed':
      return 'text-[#1E5631] dark:text-[#7EC699]';
    case 'pending':
    case 'reschedule_requested':
    case 'cancellation_requested':
      return 'text-[#8A5A00] dark:text-[#E5B85C]';
    case 'cancelled':
    case 'rejected':
      return 'text-[#9B1C1C] dark:text-[#F28B82]';
    default:
      return 'text-[#475569] dark:text-[#94A3B8]';
  }
}
