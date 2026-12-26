import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CalendarDays, LogOut, Moon, Star, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import {
  apiRequest,
  formatCurrency,
  formatDisplayDate,
  formatTime12h,
  getStatusLabel,
  getStatusTextClass,
} from '../lib/api.ts';
import type { AvailabilityResponse, BookingRecord, ReviewItem } from '../types.ts';

type DashTab = 'upcoming' | 'history' | 'profile';

export function CustomerDashboardPage() {
  const { user, token, updateUser, signOut, navigate, theme, toggleTheme } = useApp();
  const [tab, setTab] = useState<DashTab>('upcoming');
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Reschedule modal state
  const [rescheduleTarget, setRescheduleTarget] = useState<BookingRecord | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [avail, setAvail] = useState<AvailabilityResponse | null>(null);

  // Cancel modal state
  const [cancelTarget, setCancelTarget] = useState<BookingRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Review state
  const [reviewTarget, setReviewTarget] = useState<BookingRecord | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  // Profile form state
  const [profName, setProfName] = useState(user?.name || '');
  const [profPhone, setProfPhone] = useState(user?.phone || '');
  const [profSaving, setProfSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ bookings: BookingRecord[]; reviews: ReviewItem[] }>(
        '/api/customer/bookings',
        { token }
      );
      setBookings(res.bookings);
      setReviews(res.reviews);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load appointments.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (user) {
      setProfName(user.name);
      setProfPhone(user.phone);
      void loadData();
    }
  }, [user, loadData]);

  useEffect(() => {
    if (!rescheduleTarget || !newDate) return;
    setNewTime('');
    apiRequest<AvailabilityResponse>(
      `/api/availability?serviceId=${encodeURIComponent(rescheduleTarget.serviceId)}&date=${encodeURIComponent(newDate)}&excludeBookingId=${encodeURIComponent(rescheduleTarget.id)}`
    )
      .then((res) => setAvail(res))
      .catch(() => setAvail(null));
  }, [rescheduleTarget, newDate]);

  if (!user || !token) {
    return (
      <div className="max-w-[540px] mx-auto px-5 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold">Sign in to view your dashboard</h1>
        <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
          Access upcoming appointments, request reschedules, and manage your profile.
        </p>
        <button
          type="button"
          onClick={() => navigate('/account')}
          className="px-6 py-2.5 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer"
        >
          Go to Sign In
        </button>
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = bookings.filter(
    (b) =>
      b.date >= today &&
      b.status !== 'completed' &&
      b.status !== 'cancelled' &&
      b.status !== 'rejected'
  );
  const history = bookings.filter((b) => !upcoming.some((u) => u.id === b.id));

  const submitCancel = async (e: FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setFeedback(null);
    setError(null);
    try {
      await apiRequest(`/api/customer/bookings/${encodeURIComponent(cancelTarget.id)}/cancel`, {
        method: 'POST',
        token,
        body: { reason: cancelReason },
      });
      setCancelTarget(null);
      setCancelReason('');
      setFeedback('Cancellation request submitted.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel booking.');
    }
  };

  const submitReschedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !newDate || !newTime) return;
    setFeedback(null);
    setError(null);
    try {
      await apiRequest(`/api/customer/bookings/${encodeURIComponent(rescheduleTarget.id)}/reschedule`, {
        method: 'POST',
        token,
        body: { date: newDate, time: newTime, reason: rescheduleReason },
      });
      setRescheduleTarget(null);
      setNewDate('');
      setNewTime('');
      setRescheduleReason('');
      setFeedback('Reschedule request submitted for studio confirmation.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request reschedule.');
    }
  };

  const submitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setError(null);
    try {
      await apiRequest('/api/customer/reviews', {
        method: 'POST',
        token,
        body: { bookingId: reviewTarget.id, rating, comment },
      });
      setReviewTarget(null);
      setComment('');
      setRating(5);
      setFeedback('Thank you — your review has been submitted for approval.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit review.');
    }
  };

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ user: typeof user }>('/api/auth/me', {
        method: 'PATCH',
        token,
        body: { name: profName, phone: profPhone },
      });
      updateUser(res.user);
      setFeedback('Profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setProfSaving(false);
    }
  };

  const list = tab === 'upcoming' ? upcoming : history;

  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-12 md:py-16 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DCE4ED] dark:border-[#1F2E3D]">
        <div>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Customer Dashboard</p>
          <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight">{user.name}</h1>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => navigate('/book')}
            className="px-4 py-2 text-xs font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer whitespace-nowrap"
          >
            New Appointment
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="p-2 border border-[#C6D3E1] dark:border-[#2A3E52] rounded-sm cursor-pointer"
          >
            {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
          </button>
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#C6D3E1] dark:border-[#2A3E52] rounded-sm cursor-pointer whitespace-nowrap"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 text-sm border border-[#C6DFCF] dark:border-[#2A4C38] bg-[#EFF6F1] dark:bg-[#14231A] text-[#1E5631] dark:text-[#7EC699] rounded-sm">
          {feedback}
        </div>
      )}
      {error && (
        <div className="p-3.5 text-sm border border-[#E6B8B8] dark:border-[#5C2B2B] bg-[#FDF2F2] dark:bg-[#241515] text-[#9B1C1C] dark:text-[#F28B82] rounded-sm">
          {error}
        </div>
      )}

      <div className="flex items-center gap-1 p-1 bg-[#F0F4F8] dark:bg-[#121C27] rounded-sm w-fit">
        <button
          type="button"
          onClick={() => setTab('upcoming')}
          className={`px-4 py-2 text-xs font-medium rounded-sm cursor-pointer whitespace-nowrap ${
            tab === 'upcoming' ? 'bg-[#F8FAFC] dark:bg-[#1D2E3E]' : 'text-[#475569] dark:text-[#94A3B8]'
          }`}
        >
          Upcoming ({upcoming.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`px-4 py-2 text-xs font-medium rounded-sm cursor-pointer whitespace-nowrap ${
            tab === 'history' ? 'bg-[#F8FAFC] dark:bg-[#1D2E3E]' : 'text-[#475569] dark:text-[#94A3B8]'
          }`}
        >
          History ({history.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={`px-4 py-2 text-xs font-medium rounded-sm cursor-pointer whitespace-nowrap ${
            tab === 'profile' ? 'bg-[#F8FAFC] dark:bg-[#1D2E3E]' : 'text-[#475569] dark:text-[#94A3B8]'
          }`}
        >
          Profile
        </button>
      </div>

      {tab === 'profile' ? (
        <form onSubmit={saveProfile} className="max-w-md space-y-4 border border-[#DCE4ED] dark:border-[#1F2E3D] p-6 rounded-sm">
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Full name</span>
            <input
              required
              value={profName}
              onChange={(e) => setProfName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24]"
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Email</span>
            <input
              disabled
              value={user.email}
              className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#E4ECF3] dark:border-[#1B2A38] bg-[#F0F4F8] dark:bg-[#0F1720] text-[#64748B]"
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Phone / WhatsApp *</span>
            <input
              type="tel"
              required
              value={profPhone}
              onChange={(e) => setProfPhone(e.target.value)}
              placeholder="Enter your phone / WhatsApp number"
              className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24]"
            />
          </label>
          <button
            type="submit"
            disabled={profSaving}
            className="px-5 py-2.5 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer"
          >
            {profSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      ) : loading ? (
        <div className="h-40 bg-[#E4ECF3] dark:bg-[#15212E] rounded-sm" />
      ) : list.length === 0 ? (
        <div className="border border-[#DCE4ED] dark:border-[#1F2E3D] rounded-sm py-14 px-6 text-center space-y-3">
          <CalendarDays size={22} className="mx-auto text-[#8E8B82]" />
          <p className="text-sm font-medium">
            {tab === 'upcoming' ? 'No upcoming appointments scheduled.' : 'No past appointments yet.'}
          </p>
          {tab === 'upcoming' && (
            <button
              type="button"
              onClick={() => navigate('/book')}
              className="px-5 py-2 text-xs font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer"
            >
              Book an Appointment
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-[#DCE4ED] dark:divide-[#1F2E3D] border-y border-[#DCE4ED] dark:border-[#1F2E3D]">
          {list.map((booking) => {
            const hasReview = reviews.some((r) => r.bookingId === booking.id);
            const canModify =
              tab === 'upcoming' &&
              booking.status !== 'cancellation_requested' &&
              booking.status !== 'cancelled';
            return (
              <div key={booking.id} className="py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    <span className="font-mono">{booking.id}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-semibold ${getStatusTextClass(booking.status)}`}>
                      {getStatusLabel(booking.status)}
                    </span>
                  </div>
                  <h3 className="font-display text-2xl font-semibold">{booking.serviceName}</h3>
                  <p className="text-xs text-[#334155] dark:text-[#CBD5E1]">
                    {formatDisplayDate(booking.date)} ·{' '}
                    <span className="font-mono tabular-nums">{formatTime12h(booking.time)}</span> ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatCurrency(booking.price, booking.currencySymbol)}
                    </span>
                  </p>
                  {booking.rescheduleRequest && (
                    <p className="text-xs text-[#8A5A00] dark:text-[#E5B85C] pt-1">
                      Requested reschedule: {booking.rescheduleRequest.requestedDate} at{' '}
                      {formatTime12h(booking.rescheduleRequest.requestedTime)}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate(`/confirmation/${encodeURIComponent(booking.id)}`)}
                    className="text-xs font-medium underline underline-offset-4 cursor-pointer"
                  >
                    Details
                  </button>
                  {canModify && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleTarget(booking);
                          setNewDate(booking.date);
                        }}
                        className="px-3 py-1.5 text-xs border border-[#C6D3E1] dark:border-[#2A3E52] rounded-sm cursor-pointer"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => setCancelTarget(booking)}
                        className="px-3 py-1.5 text-xs border border-[#E6B8B8] dark:border-[#5C2B2B] text-[#9B1C1C] dark:text-[#F28B82] rounded-sm cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                  {booking.status === 'completed' && !hasReview && (
                    <button
                      type="button"
                      onClick={() => setReviewTarget(booking)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] rounded-sm cursor-pointer"
                    >
                      <Star size={12} />
                      <span>Leave Review</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={submitReschedule}
            className="w-full max-w-md bg-[#F8FAFC] dark:bg-[#111A24] border border-[#D1DCE7] dark:border-[#283B4E] rounded-sm p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold">Request reschedule</h2>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">{rescheduleTarget.serviceName}</p>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">New date</span>
              <input
                type="date"
                required
                min={today}
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
              />
            </label>
            <div className="space-y-1.5">
              <span className="text-sm font-medium">Available time</span>
              {avail?.isClosed ? (
                <p className="text-xs text-[#9B1C1C] dark:text-[#F28B82]">{avail.closedReason}</p>
              ) : avail && avail.slots.length > 0 ? (
                <div className="grid grid-cols-3 gap-2 max-h-40 overflow-y-auto">
                  {avail.slots.map((s) => (
                    <button
                      key={s.time}
                      type="button"
                      disabled={!s.available}
                      onClick={() => setNewTime(s.time)}
                      className={`py-2 text-xs font-mono border rounded-sm ${
                        !s.available
                          ? 'opacity-40 line-through'
                          : newTime === s.time
                            ? 'bg-[#0F4C81] text-white border-[#0F4C81] dark:bg-[#FFFFFF] dark:text-[#0F172A]'
                            : 'border-[#D1DCE7] dark:border-[#283B4E]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#64748B]">No open slots on this date.</p>
              )}
            </div>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Reason (optional)</span>
              <input
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRescheduleTarget(null)} className="px-4 py-2 text-xs border border-[#D1DCE7] dark:border-[#283B4E] rounded-sm cursor-pointer">
                Close
              </button>
              <button type="submit" disabled={!newTime} className="px-4 py-2 text-xs bg-[#0F4C81] text-white dark:bg-[#FFFFFF] dark:text-[#0F172A] rounded-sm disabled:opacity-40 cursor-pointer">
                Submit Request
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Cancel Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={submitCancel}
            className="w-full max-w-md bg-[#F8FAFC] dark:bg-[#111A24] border border-[#D1DCE7] dark:border-[#283B4E] rounded-sm p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold">Request cancellation</h2>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              Booking <span className="font-mono">{cancelTarget.id}</span> — {cancelTarget.serviceName}
            </p>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Reason (optional)</span>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCancelTarget(null)} className="px-4 py-2 text-xs border border-[#D1DCE7] dark:border-[#283B4E] rounded-sm cursor-pointer">
                Keep Booking
              </button>
              <button type="submit" className="px-4 py-2 text-xs bg-[#9B1C1C] text-white rounded-sm cursor-pointer">
                Request Cancellation
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Review Modal */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={submitReview}
            className="w-full max-w-md bg-[#F8FAFC] dark:bg-[#111A24] border border-[#D1DCE7] dark:border-[#283B4E] rounded-sm p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold">Share your experience</h2>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">{reviewTarget.serviceName}</p>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className="p-1 cursor-pointer"
                  aria-label={`Rate ${n} stars`}
                >
                  <Star
                    size={22}
                    className={n <= rating ? 'fill-current text-[#8A5A00] dark:text-[#E5B85C]' : 'text-[#B6C6D6]'}
                  />
                </button>
              ))}
            </div>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Review</span>
              <textarea
                required
                minLength={10}
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share what stood out during your visit..."
                className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewTarget(null)} className="px-4 py-2 text-xs border border-[#D1DCE7] dark:border-[#283B4E] rounded-sm cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs bg-[#0F4C81] text-white dark:bg-[#FFFFFF] dark:text-[#0F172A] rounded-sm cursor-pointer">
                Submit Review
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
