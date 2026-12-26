import { useEffect, useState, type FormEvent } from 'react';
import { CalendarPlus, CheckCircle2, MessageCircle, Printer } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import {
  apiRequest,
  buildWhatsAppHref,
  downloadBookingIcs,
  formatCurrency,
  formatDisplayDate,
  formatTime12h,
  getStatusLabel,
  getStatusTextClass,
} from '../lib/api.ts';
import type { BookingRecord, BusinessProfile, NotificationLog } from '../types.ts';

export function ConfirmationPage({ bookingId }: { bookingId: string }) {
  const { token, user, getBookingAccessToken, navigate } = useApp();
  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsEmail, setNeedsEmail] = useState(false);
  const [verifyEmail, setVerifyEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadBooking = async (emailParam?: string) => {
    setLoading(true);
    setError(null);
    const accessToken = getBookingAccessToken(bookingId);
    const qs = new URLSearchParams();
    if (accessToken) qs.set('token', accessToken);
    if (emailParam) qs.set('email', emailParam);

    try {
      const res = await apiRequest<{
        booking: BookingRecord;
        notifications: NotificationLog[];
        profile: BusinessProfile;
      }>(`/api/bookings/${encodeURIComponent(bookingId)}?${qs.toString()}`, { token });
      setBooking(res.booking);
      setNotifications(res.notifications);
      setProfile(res.profile);
      setNeedsEmail(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load booking.';
      if (message.toLowerCase().includes('verify your booking email')) {
        setNeedsEmail(true);
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBooking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId, token]);

  const handleVerifySubmit = (e: FormEvent) => {
    e.preventDefault();
    void loadBooking(verifyEmail.trim());
  };

  if (loading) {
    return (
      <div className="max-w-[760px] mx-auto px-5 py-20">
        <div className="h-64 bg-[#E4ECF3] dark:bg-[#15212E] rounded-sm" />
      </div>
    );
  }

  if (needsEmail) {
    return (
      <div className="max-w-[480px] mx-auto px-5 py-20 space-y-5">
        <h1 className="font-display text-3xl font-semibold">Verify reservation</h1>
        <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
          Enter the email address used for booking <span className="font-mono">{bookingId}</span> to view its details.
        </p>
        <form onSubmit={handleVerifySubmit} className="space-y-4">
          <input
            type="email"
            required
            value={verifyEmail}
            onChange={(e) => setVerifyEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24]"
          />
          <button
            type="submit"
            className="w-full py-2.5 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer"
          >
            View Booking
          </button>
        </form>
      </div>
    );
  }

  if (error || !booking || !profile) {
    return (
      <div className="max-w-[600px] mx-auto px-5 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold">Booking not found</h1>
        <p className="text-sm text-[#475569] dark:text-[#94A3B8]">{error}</p>
        <button
          type="button"
          onClick={() => navigate('/book')}
          className="px-5 py-2.5 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer"
        >
          Book New Appointment
        </button>
      </div>
    );
  }

  const whatsappSummary = `Hello ${profile.name}, I submitted booking ${booking.id} for ${booking.serviceName} on ${booking.date} at ${formatTime12h(booking.time)}.`;
  const whatsappHref = profile.whatsapp ? buildWhatsAppHref(profile.whatsapp, whatsappSummary) : null;

  return (
    <div className="max-w-[780px] mx-auto px-5 md:px-8 py-14 md:py-20 space-y-10">
      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 text-sm font-medium text-[#1E5631] dark:text-[#7EC699]">
          <CheckCircle2 size={18} />
          <span>Appointment saved</span>
        </div>
        <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">Booking confirmation</h1>
        <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
          Reference ID:{' '}
          <span className="font-mono font-medium text-[#0F172A] dark:text-[#F1F5F9]">{booking.id}</span>
        </p>
      </div>

      <div className="border border-[#DCE4ED] dark:border-[#1F2E3D] rounded-sm p-6 md:p-8 bg-[#F8FAFC] dark:bg-[#111A24] space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-[#E4ECF3] dark:border-[#1F2E3D]">
          <h2 className="font-display text-2xl font-semibold">{booking.serviceName}</h2>
          <span className={`text-xs font-semibold ${getStatusTextClass(booking.status)}`}>
            {getStatusLabel(booking.status)}
          </span>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-5 gap-x-8 text-sm">
          <div>
            <dt className="text-xs text-[#64748B] dark:text-[#94A3B8]">Date</dt>
            <dd className="font-medium mt-1">{formatDisplayDate(booking.date)}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#64748B] dark:text-[#94A3B8]">Time</dt>
            <dd className="font-mono tabular-nums font-medium mt-1">{formatTime12h(booking.time)}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#64748B] dark:text-[#94A3B8]">Duration</dt>
            <dd className="font-mono tabular-nums mt-1">{booking.serviceDurationMinutes} min</dd>
          </div>
          <div>
            <dt className="text-xs text-[#64748B] dark:text-[#94A3B8]">Estimated Fee</dt>
            <dd className="font-mono tabular-nums font-medium mt-1">
              {formatCurrency(booking.price, booking.currencySymbol)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#64748B] dark:text-[#94A3B8]">Customer</dt>
            <dd className="mt-1">{booking.customerName}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#64748B] dark:text-[#94A3B8]">Contact</dt>
            <dd className="mt-1 text-xs">
              {booking.customerEmail}
              <br />
              {booking.customerPhone}
            </dd>
          </div>
        </dl>

        {booking.notes && (
          <div className="pt-4 border-t border-[#E4ECF3] dark:border-[#1F2E3D] text-sm">
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-1">Guest Notes</p>
            <p className="text-[#334155] dark:text-[#CBD5E1]">{booking.notes}</p>
          </div>
        )}
      </div>

      {/* Real Notification Delivery Status (transparent, never simulated) */}
      {notifications.length > 0 && (
        <div className="border border-[#DCE4ED] dark:border-[#1F2E3D] rounded-sm p-5 bg-[#F0F4F8] dark:bg-[#0F1720] space-y-3">
          <h3 className="font-sans text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
            Notification delivery status
          </h3>
          <div className="divide-y divide-[#D1DCE7] dark:divide-[#1F2E3D] text-xs">
            {notifications.map((n) => (
              <div key={n.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="font-medium capitalize">
                  {n.channel} · {n.recipient}
                </span>
                <span
                  className={
                    n.status === 'sent'
                      ? 'text-[#1E5631] dark:text-[#7EC699]'
                      : n.status === 'failed'
                        ? 'text-[#9B1C1C] dark:text-[#F28B82]'
                        : 'text-[#8A5A00] dark:text-[#E5B85C]'
                  }
                >
                  {n.status === 'sent'
                    ? 'Delivered to provider'
                    : n.status === 'failed'
                      ? 'Delivery failed'
                      : 'External API not configured'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 no-print">
        <button
          type="button"
          onClick={() => downloadBookingIcs(booking, profile)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer"
        >
          <CalendarPlus size={15} />
          <span>Add to Calendar (.ics)</span>
        </button>

        {whatsappHref && (
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-sm border border-[#C6D3E1] dark:border-[#2A3E52]"
          >
            <MessageCircle size={15} />
            <span>Share on WhatsApp</span>
          </a>
        )}

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-sm border border-[#C6D3E1] dark:border-[#2A3E52] cursor-pointer"
        >
          <Printer size={15} />
          <span>Print Receipt</span>
        </button>

        <button
          type="button"
          onClick={() => navigate(user ? (user.role === 'admin' ? '/admin' : '/dashboard') : '/account')}
          className="text-sm font-medium text-[#0F4C81] dark:text-[#60A5FA] hover:underline underline-offset-4 ml-auto cursor-pointer"
        >
          {user ? 'Go to Dashboard' : 'Create account to manage booking'}
        </button>
      </div>
    </div>
  );
}
