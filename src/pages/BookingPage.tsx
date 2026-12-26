import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { StudioImage } from '../components/StudioImage.tsx';
import { apiRequest, formatDisplayDate, formatServicePrice, formatTime12h } from '../lib/api.ts';
import type { AvailabilityResponse, BookingRecord, NotificationLog } from '../types.ts';

function getTomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

const STEPS = [
  { num: 1, label: 'Service' },
  { num: 2, label: 'Date & Time' },
  { num: 3, label: 'Your Details' },
  { num: 4, label: 'Review & Confirm' },
];

export function BookingPage() {
  const { site, user, token, searchParams, navigate, storeBookingAccessToken } = useApp();
  const initialServiceId = searchParams.get('service') || '';

  const [step, setStep] = useState(initialServiceId ? 2 : 1);
  const [selectedServiceId, setSelectedServiceId] = useState(initialServiceId);
  const [selectedDate, setSelectedDate] = useState(getTomorrowIso());
  const [selectedTime, setSelectedTime] = useState('');

  const [availability, setAvailability] = useState<AvailabilityResponse | null>(null);
  const [availLoading, setAvailLoading] = useState(false);
  const [availError, setAvailError] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name);
      setCustomerEmail((prev) => prev || user.email);
    }
  }, [user]);

  const services = site?.services ?? [];
  const symbol = site?.profile.currencySymbol || '₹';
  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) || null,
    [services, selectedServiceId]
  );

  const loadAvailability = useCallback(async (serviceId: string, date: string) => {
    if (!serviceId || !date) return;
    setAvailLoading(true);
    setAvailError(null);
    setSelectedTime('');
    try {
      const data = await apiRequest<AvailabilityResponse>(
        `/api/availability?serviceId=${encodeURIComponent(serviceId)}&date=${encodeURIComponent(date)}`
      );
      setAvailability(data);
    } catch (err) {
      setAvailError(err instanceof Error ? err.message : 'Unable to check open times.');
      setAvailability(null);
    } finally {
      setAvailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (step === 2 && selectedServiceId && selectedDate) {
      void loadAvailability(selectedServiceId, selectedDate);
    }
  }, [step, selectedServiceId, selectedDate, loadAvailability]);

  const handleConfirm = async () => {
    if (!selectedService || !selectedDate || !selectedTime) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await apiRequest<{
        booking: BookingRecord;
        accessToken: string;
        notifications: NotificationLog[];
      }>('/api/bookings', {
        method: 'POST',
        token,
        body: {
          serviceId: selectedService.id,
          date: selectedDate,
          time: selectedTime,
          customerName,
          customerEmail,
          customerPhone,
          notes,
        },
      });
      storeBookingAccessToken(res.booking.id, res.accessToken);
      navigate(`/confirmation/${encodeURIComponent(res.booking.id)}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not complete your booking.';
      setSubmitError(message);
      // If conflict occurred, refresh availability so user sees updated open slots
      if (message.toLowerCase().includes('available')) {
        void loadAvailability(selectedService.id, selectedDate);
        setStep(2);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!site) return null;

  const canGoDetails = Boolean(selectedService && selectedDate && selectedTime);
  const canGoReview =
    customerName.trim().length >= 2 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(customerEmail.trim()) &&
    customerPhone.replace(/[^\d]/g, '').length >= 7;

  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-12 md:py-16">
      <div className="max-w-2xl space-y-2 mb-10">
        <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Online Reservation</p>
        <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">Schedule a drop-off slot.</h1>
        <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
          Availability updates live against daily opening hours (8:00 AM – 8:00 PM), holidays, and existing slots.
        </p>
      </div>

      {/* Stepper */}
      <nav aria-label="Booking progress" className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-10 pb-6 border-b border-[#DCE4ED] dark:border-[#1F2E3D]">
        {STEPS.map((s) => {
          const isCurrent = step === s.num;
          const isDone = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              disabled={s.num > step && !(s.num === 2 && selectedService)}
              onClick={() => {
                if (s.num <= step) setStep(s.num);
              }}
              className={`flex items-center gap-2.5 text-left py-2 cursor-pointer disabled:cursor-default disabled:opacity-50 ${
                isCurrent
                  ? 'text-[#0F172A] dark:text-[#F1F5F9]'
                  : isDone
                    ? 'text-[#0F4C81] dark:text-[#60A5FA]'
                    : 'text-[#8C8A83] dark:text-[#66706B]'
              }`}
            >
              <span
                className={`w-6 h-6 inline-flex items-center justify-center rounded-sm text-xs font-mono tabular-nums border ${
                  isCurrent
                    ? 'border-[#0F4C81] bg-[#0F4C81] text-[#F8FAFC] dark:border-[#FFFFFF] dark:bg-[#FFFFFF] dark:text-[#0F172A]'
                    : isDone
                      ? 'border-[#0F4C81] text-[#0F4C81] dark:border-[#60A5FA] dark:text-[#60A5FA]'
                      : 'border-[#C6D3E1] dark:border-[#2A3E52]'
                }`}
              >
                {isDone ? <Check size={12} /> : s.num}
              </span>
              <span className="text-xs font-medium whitespace-nowrap">{s.label}</span>
            </button>
          );
        })}
      </nav>

      {submitError && (
        <div className="mb-6 p-4 text-sm border border-[#E6B8B8] dark:border-[#5C2B2B] bg-[#FDF2F2] dark:bg-[#241515] text-[#9B1C1C] dark:text-[#F28B82] rounded-sm">
          {submitError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-8">
          {/* Step 1: Service Selection */}
          {step === 1 && (
            <div className="space-y-5">
              <h2 className="font-display text-2xl font-semibold">1. Select a service</h2>
              <div className="divide-y divide-[#DCE4ED] dark:divide-[#1F2E3D] border-y border-[#DCE4ED] dark:border-[#1F2E3D]">
                {services.map((service) => {
                  const active = service.id === selectedServiceId;
                  return (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => {
                        setSelectedServiceId(service.id);
                        setStep(2);
                      }}
                      className={`w-full text-left py-5 px-3 flex flex-col sm:flex-row sm:items-center gap-5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F0F4F8] dark:bg-[#14202C]'
                          : 'hover:bg-[#F7F6F2] dark:hover:bg-[#111A24]'
                      }`}
                    >
                      <StudioImage
                        src={service.imageUrl}
                        alt={service.name}
                        aspectClass="aspect-[4/3] sm:w-28 shrink-0"
                        className="rounded-sm"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                          {service.category} · <span className="font-mono tabular-nums">{service.durationMinutes} min</span>
                        </p>
                        <h3 className="font-display text-xl font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          {service.name}
                        </h3>
                        <p className="text-xs text-[#475569] dark:text-[#94A3B8] line-clamp-2">
                          {service.shortDescription}
                        </p>
                      </div>
                      <div className="sm:text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-2">
                        <span className="font-mono text-base font-medium tabular-nums">
                          {formatServicePrice(service.price, symbol, service.priceUnit)}
                        </span>
                        <span className="text-xs font-medium text-[#0F4C81] dark:text-[#60A5FA]">
                          Select →
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 2: Date & Available Time Slots */}
          {step === 2 && selectedService && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-2xl font-semibold">2. Choose date &amp; time</h2>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs text-[#475569] dark:text-[#94A3B8] hover:underline underline-offset-4 cursor-pointer"
                >
                  Change service
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-end">
                <label className="block space-y-2 text-sm">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <CalendarDays size={15} />
                    <span>Preferred date</span>
                  </span>
                  <input
                    type="date"
                    min={new Date().toISOString().slice(0, 10)}
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24]"
                  />
                </label>

                <div className="text-xs text-[#64748B] dark:text-[#94A3B8] pb-2">
                  Selected: <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{formatDisplayDate(selectedDate)}</strong>
                  <br />
                  Closed weekly:{' '}
                  {site.hours
                    .filter((h) => !h.isOpen)
                    .map((h) => h.label)
                    .join(', ') || 'None'}
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <h3 className="font-sans text-sm font-semibold">Available appointment slots</h3>

                {availLoading ? (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="h-11 bg-[#E4ECF3] dark:bg-[#15212E] rounded-sm" />
                    ))}
                  </div>
                ) : availError ? (
                  <p className="text-sm text-[#9B1C1C] dark:text-[#F28B82]">{availError}</p>
                ) : availability?.isClosed ? (
                  <div className="p-5 border border-[#DCE4ED] dark:border-[#1F2E3D] bg-[#F0F4F8] dark:bg-[#121C27] rounded-sm text-sm text-[#475569] dark:text-[#94A3B8]">
                    <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">Shop closed on this date</p>
                    <p className="mt-1">{availability.closedReason}. Please pick another open date.</p>
                  </div>
                ) : availability && availability.slots.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {availability.slots.map((slot) => {
                      const active = selectedTime === slot.time;
                      return (
                        <button
                          key={slot.time}
                          type="button"
                          disabled={!slot.available}
                          title={slot.reason || 'Available'}
                          onClick={() => setSelectedTime(slot.time)}
                          className={`py-3 px-2 rounded-sm text-xs font-mono tabular-nums border transition-colors whitespace-nowrap ${
                            !slot.available
                              ? 'border-[#FFFFFF] dark:border-[#1B2A38] text-[#A9A69E] dark:text-[#555C58] line-through cursor-not-allowed bg-[#F6F5F1] dark:bg-[#0F1720]'
                              : active
                                ? 'border-[#0F4C81] bg-[#0F4C81] text-[#F8FAFC] dark:border-[#FFFFFF] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer font-medium'
                                : 'border-[#C6D3E1] dark:border-[#2A3E52] hover:border-[#0F4C81] dark:hover:border-[#60A5FA] cursor-pointer'
                          }`}
                        >
                          {slot.label}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
                    No open time slots remain for this date. Try selecting another day.
                  </p>
                )}
              </div>

              <div className="pt-4 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 text-sm text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  disabled={!canGoDetails}
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <span>Continue</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Customer Information */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-2xl font-semibold">3. Enter your details</h2>
                {!user && (
                  <button
                    type="button"
                    onClick={() => navigate('/account')}
                    className="text-xs text-[#0F4C81] dark:text-[#60A5FA] underline underline-offset-4 cursor-pointer"
                  >
                    Sign in to pre-fill
                  </button>
                )}
              </div>

              <div className="space-y-4">
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium">Full name *</span>
                  <input
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5 text-sm">
                    <span className="font-medium">Email address *</span>
                    <input
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24]"
                    />
                  </label>
                  <label className="block space-y-1.5 text-sm">
                    <span className="font-medium">Phone / WhatsApp *</span>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Enter your phone / WhatsApp number"
                      className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24]"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium">Appointment notes (optional)</span>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Preferences, sensitivities, or questions..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24]"
                  />
                </label>
              </div>

              <div className="pt-4 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 text-sm text-[#475569] dark:text-[#94A3B8] cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  disabled={!canGoReview}
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <span>Review Booking</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          )}

          {/* Step 4: Review & Confirm */}
          {step === 4 && selectedService && (
            <div className="space-y-6">
              <h2 className="font-display text-2xl font-semibold">4. Review &amp; confirm</h2>

              <div className="border border-[#DCE4ED] dark:border-[#1F2E3D] rounded-sm p-6 space-y-5 bg-[#F8FAFC] dark:bg-[#111A24]">
                <dl className="divide-y divide-[#E4ECF3] dark:divide-[#1F2E3D] text-sm">
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#475569] dark:text-[#94A3B8]">Service</dt>
                    <dd className="font-medium text-right">{selectedService.name}</dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#475569] dark:text-[#94A3B8]">Date</dt>
                    <dd className="font-medium text-right">{formatDisplayDate(selectedDate)}</dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#475569] dark:text-[#94A3B8]">Time</dt>
                    <dd className="font-mono text-right tabular-nums">{formatTime12h(selectedTime)}</dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#475569] dark:text-[#94A3B8]">Duration</dt>
                    <dd className="font-mono text-right tabular-nums">{selectedService.durationMinutes} min</dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#475569] dark:text-[#94A3B8]">Guest</dt>
                    <dd className="text-right">
                      <div className="font-medium">{customerName}</div>
                      <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                        {customerEmail} · {customerPhone}
                      </div>
                    </dd>
                  </div>
                  {notes && (
                    <div className="py-3 flex justify-between gap-4">
                      <dt className="text-[#475569] dark:text-[#94A3B8]">Notes</dt>
                      <dd className="text-right max-w-xs text-[#334155] dark:text-[#CBD5E1]">{notes}</dd>
                    </div>
                  )}
                  <div className="pt-4 flex justify-between gap-4 text-base font-semibold">
                    <dt>Estimated rate</dt>
                    <dd className="font-mono tabular-nums">{formatServicePrice(selectedService.price, symbol, selectedService.priceUnit)}</dd>
                  </div>
                </dl>

                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] pt-2 border-t border-[#E4ECF3] dark:border-[#1F2E3D]">
                  {site.profile.cancellationPolicy}
                </p>
              </div>

              <div className="flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-1.5 text-sm text-[#475569] dark:text-[#94A3B8] cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  <span>Edit details</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirm}
                  className="px-7 py-3.5 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] hover:bg-[#0B3A63] dark:bg-[#FFFFFF] dark:text-[#0F172A] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Confirming...' : 'Confirm Appointment'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Booking Summary */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 border border-[#DCE4ED] dark:border-[#1F2E3D] rounded-sm p-6 bg-[#F0F4F8] dark:bg-[#111A24] space-y-4">
          <h3 className="font-sans text-sm font-semibold">Booking summary</h3>
          {selectedService ? (
            <div className="space-y-3 text-sm">
              <p className="font-display text-xl font-semibold leading-snug">{selectedService.name}</p>
              <div className="flex items-center gap-2 text-xs text-[#475569] dark:text-[#94A3B8]">
                <Clock size={13} />
                <span className="font-mono tabular-nums">{selectedService.durationMinutes} min</span>
                <span aria-hidden="true">·</span>
                <span>{selectedService.category}</span>
              </div>
              <div className="pt-3 border-t border-[#D1DCE7] dark:border-[#1F2E3D] space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#475569] dark:text-[#94A3B8]">Date</span>
                  <span className="font-medium">{selectedDate || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569] dark:text-[#94A3B8]">Time</span>
                  <span className="font-mono tabular-nums font-medium">
                    {selectedTime ? formatTime12h(selectedTime) : 'Not selected'}
                  </span>
                </div>
              </div>
              <div className="pt-3 border-t border-[#D1DCE7] dark:border-[#1F2E3D] flex justify-between items-baseline">
                <span className="text-xs text-[#475569] dark:text-[#94A3B8]">Estimated total</span>
                <span className="font-mono text-lg font-medium tabular-nums">
                  {formatServicePrice(selectedService.price, symbol, selectedService.priceUnit)}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Select a service to view open dates, appointment times, and pricing.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
