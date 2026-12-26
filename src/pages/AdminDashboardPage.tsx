import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Bell, LogOut, Moon, Pencil, Plus, Sun, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import {
  apiRequest,
  formatCurrency,
  formatServicePrice,
  formatTime12h,
  getStatusLabel,
  getStatusTextClass,
} from '../lib/api.ts';
import type {
  AdminOverviewStats,
  BookingRecord,
  ContactInquiry,
  NotificationLog,
  ReviewItem,
  ServiceItem,
} from '../types.ts';
import {
  AdminGalleryReviewsTab,
  AdminHoursTab,
  AdminLogsTab,
  AdminProfileTab,
} from '../components/AdminContentTabs.tsx';

type AdminSection =
  | 'overview'
  | 'bookings'
  | 'calendar'
  | 'services'
  | 'customers'
  | 'hours'
  | 'media'
  | 'profile'
  | 'logs';

interface CustomerRow {
  email: string;
  name: string;
  phone: string;
  hasAccount: boolean;
  bookingsCount: number;
  completedCount: number;
  totalSpend: number;
  lastVisit: string | null;
}

const STUDIO_IMAGES = [
  '/src/assets/images/laundry_wash_fold_1798264467307.jpg',
  '/src/assets/images/laundry_dry_cleaning_1798264468296.jpg',
  '/src/assets/images/laundry_steam_press_1798264468512.jpg',
  '/src/assets/images/laundry_delicate_care_1798264466575.jpg',
  '/src/assets/images/laundry_linens_pickup_1798264471095.jpg',
  '/src/assets/images/laundry_hero_storefront_1798264465142.jpg',
];

const PRICE_UNIT_OPTIONS = [
  { value: '', label: 'Flat rate' },
  { value: 'per kg', label: 'per kg' },
  { value: 'per piece', label: 'per piece' },
  { value: 'per pair', label: 'per pair' },
  { value: 'per load', label: 'per load' },
  { value: 'per set', label: 'per set' },
];

export function AdminDashboardPage() {
  const { user, token, site, refreshSite, signOut, navigate, theme, toggleTheme } = useApp();
  const [section, setSection] = useState<AdminSection>('overview');

  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [integrations, setIntegrations] = useState({ emailConfigured: false, whatsappConfigured: false });
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);

  const [bookingFilter, setBookingFilter] = useState<string>('all');
  const [customerSearch, setCustomerSearch] = useState('');
  const [calendarDate, setCalendarDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Service modal form & inline pricing drafts
  const [editingService, setEditingService] = useState<Partial<ServiceItem> | null>(null);
  const [stepsText, setStepsText] = useState('');
  const [priceDrafts, setPriceDrafts] = useState<Record<string, { price: string; priceUnit: string }>>({});
  const [savingPriceId, setSavingPriceId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [ov, bk, sv, cu, rv, iq, nf] = await Promise.all([
        apiRequest<{ stats: AdminOverviewStats; integrations: typeof integrations }>('/api/admin/overview', { token }),
        apiRequest<{ bookings: BookingRecord[] }>('/api/admin/bookings', { token }),
        apiRequest<{ services: ServiceItem[] }>('/api/admin/services', { token }),
        apiRequest<{ customers: CustomerRow[] }>('/api/admin/customers', { token }),
        apiRequest<{ reviews: ReviewItem[] }>('/api/admin/reviews', { token }),
        apiRequest<{ inquiries: ContactInquiry[] }>('/api/admin/inquiries', { token }),
        apiRequest<{ notifications: NotificationLog[]; integrations: typeof integrations }>(
          '/api/admin/notifications',
          { token }
        ),
      ]);
      setStats(ov.stats);
      setIntegrations(ov.integrations);
      setBookings(bk.bookings);
      setServices(sv.services);
      const nextDrafts: Record<string, { price: string; priceUnit: string }> = {};
      for (const s of sv.services) {
        nextDrafts[s.id] = {
          price: String(s.price ?? 0),
          priceUnit: s.priceUnit || '',
        };
      }
      setPriceDrafts(nextDrafts);
      setCustomers(cu.customers);
      setReviews(rv.reviews);
      setInquiries(iq.inquiries);
      setNotifications(nf.notifications);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (user?.role === 'admin' && token) {
      void loadAll();
    }
  }, [user, token, loadAll]);

  const filteredBookings = useMemo(() => {
    if (bookingFilter === 'all') return bookings;
    return bookings.filter((b) => b.status === bookingFilter);
  }, [bookings, bookingFilter]);

  const calendarBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.date === calendarDate)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [bookings, calendarDate]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  if (!user || user.role !== 'admin' || !token) {
    return (
      <div className="max-w-[540px] mx-auto px-5 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold">Administrator access required</h1>
        <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
          Sign in with an administrator account to manage appointments, services, hours, and business settings.
        </p>
        <button
          type="button"
          onClick={() => navigate('/account')}
          className="px-6 py-2.5 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer"
        >
          Go to Account Sign In
        </button>
      </div>
    );
  }

  const symbol = site?.profile.currencySymbol || '₹';

  const runBookingAction = async (bookingId: string, action: string) => {
    setFeedback(null);
    setError(null);
    try {
      await apiRequest(`/api/admin/bookings/${encodeURIComponent(bookingId)}`, {
        method: 'PATCH',
        token,
        body: { action },
      });
      setFeedback(`Booking ${bookingId} updated.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update booking.');
    }
  };

  const sendReminder = async (bookingId: string) => {
    setFeedback(null);
    setError(null);
    try {
      const res = await apiRequest<{ notifications: NotificationLog[] }>(
        `/api/admin/bookings/${encodeURIComponent(bookingId)}/remind`,
        { method: 'POST', token }
      );
      const anySent = res.notifications.some((n) => n.status === 'sent');
      setFeedback(
        anySent
          ? `Reminder dispatched for ${bookingId}.`
          : `Reminder logged for ${bookingId} (external email/WhatsApp APIs are not configured yet).`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reminder.');
    }
  };

  const openNewService = () => {
    setEditingService({
      name: '',
      category: 'Laundry',
      shortDescription: '',
      description: '',
      price: 0,
      priceUnit: 'per kg',
      durationMinutes: 30,
      imageUrl: STUDIO_IMAGES[0],
      preparationNotes: '',
      featured: true,
      active: true,
    });
    setStepsText('');
  };

  const openEditService = (svc: ServiceItem) => {
    setEditingService({ ...svc });
    setStepsText(svc.includedSteps.join('\n'));
  };

  const saveService = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingService) return;
    setError(null);
    const includedSteps = stepsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const payload = { ...editingService, includedSteps };
    try {
      if (editingService.id) {
        await apiRequest(`/api/admin/services/${encodeURIComponent(editingService.id)}`, {
          method: 'PATCH',
          token,
          body: payload,
        });
        setFeedback('Service updated.');
      } else {
        await apiRequest('/api/admin/services', {
          method: 'POST',
          token,
          body: payload,
        });
        setFeedback('Service created.');
      }
      setEditingService(null);
      await Promise.all([loadAll(), refreshSite()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save service.');
    }
  };

  const deleteService = async (id: string) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/services/${encodeURIComponent(id)}`, { method: 'DELETE', token });
      setFeedback('Service deleted.');
      await Promise.all([loadAll(), refreshSite()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete service.');
    }
  };

  const updatePriceDraft = (id: string, patch: Partial<{ price: string; priceUnit: string }>) => {
    setPriceDrafts((prev) => ({
      ...prev,
      [id]: {
        price: prev[id]?.price ?? '0',
        priceUnit: prev[id]?.priceUnit ?? '',
        ...patch,
      },
    }));
  };

  const saveServicePrice = async (service: ServiceItem, overridePrice?: number) => {
    const draft = priceDrafts[service.id] || { price: String(service.price ?? 0), priceUnit: service.priceUnit || '' };
    const parsedPrice =
      overridePrice !== undefined ? overridePrice : draft.price.trim() === '' ? 0 : Number(draft.price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 1000000) {
      setError('Enter a valid price of 0 or greater.');
      return;
    }
    const roundedPrice = Math.round(parsedPrice * 100) / 100;
    const priceUnit = roundedPrice === 0 ? '' : draft.priceUnit.trim();

    setSavingPriceId(service.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ service: ServiceItem }>(
        `/api/admin/services/${encodeURIComponent(service.id)}`,
        {
          method: 'PATCH',
          token,
          body: { price: roundedPrice, priceUnit },
        }
      );
      setServices((prev) => prev.map((s) => (s.id === service.id ? res.service : s)));
      setPriceDrafts((prev) => ({
        ...prev,
        [service.id]: {
          price: String(res.service.price ?? 0),
          priceUnit: res.service.priceUnit || '',
        },
      }));
      setFeedback(
        `Updated price for ${res.service.name}: ${formatServicePrice(res.service.price, symbol, res.service.priceUnit)}.`
      );
      await refreshSite();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update service price.');
    } finally {
      setSavingPriceId(null);
    }
  };

  const navButtons: Array<{ id: AdminSection; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'bookings', label: 'Appointments' },
    { id: 'calendar', label: 'Calendar' },
    { id: 'services', label: 'Services' },
    { id: 'customers', label: 'Customers' },
    { id: 'hours', label: 'Hours & Holidays' },
    { id: 'media', label: 'Gallery & Reviews' },
    { id: 'profile', label: 'Business Profile' },
    { id: 'logs', label: 'Inquiries & Logs' },
  ];

  const maxDailyCount = Math.max(1, ...(stats?.dailySeries.map((d) => d.count) || [1]));

  return (
    <div className="max-w-[1320px] mx-auto px-5 md:px-8 py-10 md:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 xl:col-span-2 lg:sticky lg:top-24 space-y-6">
          <div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Admin Panel</p>
            <h1 className="font-display text-2xl font-semibold mt-0.5 truncate">{user.name}</h1>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {navButtons.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`text-left px-3 py-2 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  section === item.id
                    ? 'bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A]'
                    : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F0F4F8] dark:hover:bg-[#14202C]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="hidden lg:flex flex-col gap-2 pt-4 border-t border-[#DCE4ED] dark:border-[#1F2E3D]">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-2 px-3 py-2 text-xs border border-[#C6D3E1] dark:border-[#2A3E52] rounded-sm cursor-pointer"
            >
              {theme === 'light' ? <Moon size={13} /> : <Sun size={13} />}
              <span>{theme === 'light' ? 'Dark theme' : 'Light theme'}</span>
            </button>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-2 px-3 py-2 text-xs border border-[#C6D3E1] dark:border-[#2A3E52] rounded-sm cursor-pointer"
            >
              <LogOut size={13} />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Main Admin Content */}
        <div className="lg:col-span-9 xl:col-span-10 space-y-6 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#DCE4ED] dark:border-[#1F2E3D]">
            <h2 className="font-display text-3xl font-semibold">
              {navButtons.find((n) => n.id === section)?.label}
            </h2>
            {section === 'services' && (
              <button
                type="button"
                onClick={openNewService}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-sm bg-[#0F4C81] text-white dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer"
              >
                <Plus size={14} />
                <span>Add Service</span>
              </button>
            )}
          </div>

          {feedback && (
            <div className="p-3 text-sm border border-[#C6DFCF] dark:border-[#2A4C38] bg-[#EFF6F1] dark:bg-[#14231A] text-[#1E5631] dark:text-[#7EC699] rounded-sm">
              {feedback}
            </div>
          )}
          {error && (
            <div className="p-3 text-sm border border-[#E6B8B8] dark:border-[#5C2B2B] bg-[#FDF2F2] dark:bg-[#241515] text-[#9B1C1C] dark:text-[#F28B82] rounded-sm">
              {error}
            </div>
          )}

          {loading && !stats ? (
            <div className="h-60 bg-[#E4ECF3] dark:bg-[#15212E] rounded-sm" />
          ) : (
            <>
              {/* OVERVIEW */}
              {section === 'overview' && stats && (
                <div className="space-y-8">
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {[
                      { label: 'Total bookings', value: stats.totalBookings },
                      { label: "Today's appointments", value: stats.todayAppointments },
                      { label: 'Upcoming appointments', value: stats.upcomingAppointments },
                      { label: 'Completed appointments', value: stats.completedAppointments },
                      { label: 'Cancelled / declined', value: stats.cancelledAppointments },
                      { label: 'Projected + completed revenue', value: formatCurrency(stats.totalRevenue, symbol) },
                    ].map((card) => (
                      <div
                        key={card.label}
                        className="border border-[#DCE4ED] dark:border-[#1F2E3D] p-5 rounded-sm bg-[#F8FAFC] dark:bg-[#111A24]"
                      >
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{card.label}</p>
                        <p className="font-mono text-2xl font-medium tabular-nums mt-2">{card.value}</p>
                      </div>
                    ))}
                  </div>

                  {/* 7-day SVG Bar Chart */}
                  <div className="border border-[#DCE4ED] dark:border-[#1F2E3D] p-6 rounded-sm bg-[#F8FAFC] dark:bg-[#111A24] space-y-4">
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="font-sans text-sm font-semibold">Next 7 days schedule volume</h3>
                      <span className="text-xs font-mono tabular-nums text-[#64748B]">
                        Pending review: {stats.pendingApproval}
                      </span>
                    </div>
                    <div className="grid grid-cols-7 gap-3 items-end h-40 pt-4">
                      {stats.dailySeries.map((day) => {
                        const heightPct = Math.round((day.count / maxDailyCount) * 100);
                        return (
                          <div key={day.date} className="flex flex-col items-center justify-end h-full gap-2">
                            <span className="font-mono text-[11px] tabular-nums text-[#475569] dark:text-[#94A3B8]">
                              {day.count}
                            </span>
                            <div className="w-full max-w-[38px] bg-[#E4ECF3] dark:bg-[#1B2A38] rounded-sm h-24 flex items-end overflow-hidden">
                              <div
                                className="w-full bg-[#0F4C81] dark:bg-[#60A5FA] transition-all duration-300"
                                style={{ height: `${day.count > 0 ? Math.max(12, heightPct) : 0}%` }}
                              />
                            </div>
                            <span className="text-[11px] text-[#64748B] whitespace-nowrap">
                              {day.label.split(',')[0]}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* BOOKINGS */}
              {section === 'bookings' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F0F4F8] dark:bg-[#121C27] rounded-sm w-fit">
                    {[
                      'all',
                      'pending',
                      'confirmed',
                      'reschedule_requested',
                      'cancellation_requested',
                      'completed',
                      'cancelled',
                    ].map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setBookingFilter(status)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap cursor-pointer ${
                          bookingFilter === status
                            ? 'bg-[#F8FAFC] dark:bg-[#1D2E3E]'
                            : 'text-[#475569] dark:text-[#94A3B8]'
                        }`}
                      >
                        {status === 'all' ? 'All' : getStatusLabel(status as BookingRecord['status'])}
                      </button>
                    ))}
                  </div>

                  {filteredBookings.length === 0 ? (
                    <p className="py-10 text-sm text-[#64748B]">No bookings match this filter.</p>
                  ) : (
                    <div className="overflow-x-auto border border-[#DCE4ED] dark:border-[#1F2E3D] rounded-sm">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F0F4F8] dark:bg-[#121C27] border-b border-[#DCE4ED] dark:border-[#1F2E3D]">
                          <tr>
                            <th className="py-3 px-3 font-semibold">ID</th>
                            <th className="py-3 px-3 font-semibold">Customer</th>
                            <th className="py-3 px-3 font-semibold">Service</th>
                            <th className="py-3 px-3 font-semibold">Date &amp; Time</th>
                            <th className="py-3 px-3 font-semibold text-right">Fee</th>
                            <th className="py-3 px-3 font-semibold">Status</th>
                            <th className="py-3 px-3 font-semibold text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E4ECF3] dark:divide-[#1F2E3D]">
                          {filteredBookings.map((b) => (
                            <tr key={b.id} className="hover:bg-[#FAF9F6] dark:hover:bg-[#141816]">
                              <td className="py-3 px-3 font-mono whitespace-nowrap">{b.id}</td>
                              <td className="py-3 px-3">
                                <div className="font-medium">{b.customerName}</div>
                                <div className="text-[#64748B]">{b.customerEmail}</div>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">{b.serviceName}</td>
                              <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap">
                                {b.date} · {formatTime12h(b.time)}
                                {b.rescheduleRequest && (
                                  <div className="text-[#8A5A00] dark:text-[#E5B85C]">
                                    → Req: {b.rescheduleRequest.requestedDate} {formatTime12h(b.rescheduleRequest.requestedTime)}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-3 font-mono tabular-nums text-right whitespace-nowrap">
                                {formatCurrency(b.price, b.currencySymbol)}
                              </td>
                              <td className={`py-3 px-3 font-semibold whitespace-nowrap ${getStatusTextClass(b.status)}`}>
                                {getStatusLabel(b.status)}
                              </td>
                              <td className="py-3 px-3 text-right whitespace-nowrap space-x-2">
                                {b.status === 'pending' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => void runBookingAction(b.id, 'confirm')}
                                      className="text-[#1E5631] dark:text-[#7EC699] font-medium cursor-pointer"
                                    >
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void runBookingAction(b.id, 'reject')}
                                      className="text-[#9B1C1C] dark:text-[#F28B82] font-medium cursor-pointer"
                                    >
                                      Reject
                                    </button>
                                  </>
                                )}
                                {b.status === 'reschedule_requested' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => void runBookingAction(b.id, 'approve_reschedule')}
                                      className="text-[#1E5631] dark:text-[#7EC699] font-medium cursor-pointer"
                                    >
                                      Approve Req
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void runBookingAction(b.id, 'decline_reschedule')}
                                      className="text-[#8A5A00] dark:text-[#E5B85C] font-medium cursor-pointer"
                                    >
                                      Keep Original
                                    </button>
                                  </>
                                )}
                                {(b.status === 'confirmed' || b.status === 'cancellation_requested') && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => void runBookingAction(b.id, 'complete')}
                                      className="text-[#0F4C81] dark:text-[#60A5FA] font-medium cursor-pointer"
                                    >
                                      Complete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void runBookingAction(b.id, 'cancel')}
                                      className="text-[#9B1C1C] dark:text-[#F28B82] font-medium cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void sendReminder(b.id)}
                                  title="Send reminder"
                                  className="inline-flex items-center text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] cursor-pointer align-middle"
                                >
                                  <Bell size={13} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* CALENDAR */}
              {section === 'calendar' && (
                <div className="space-y-5">
                  <div className="flex items-center gap-4">
                    <label className="text-xs space-y-1">
                      <span className="font-medium block">View date</span>
                      <input
                        type="date"
                        value={calendarDate}
                        onChange={(e) => setCalendarDate(e.target.value)}
                        className="px-3 py-2 text-sm font-mono border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
                      />
                    </label>
                    <p className="text-xs text-[#64748B] pt-4">
                      {calendarBookings.length} appointment(s) scheduled on {calendarDate}.
                    </p>
                  </div>

                  {calendarBookings.length === 0 ? (
                    <div className="border border-[#DCE4ED] dark:border-[#1F2E3D] p-8 rounded-sm text-sm text-[#64748B]">
                      No appointments scheduled on this date.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#DCE4ED] dark:divide-[#1F2E3D] border border-[#DCE4ED] dark:border-[#1F2E3D] rounded-sm">
                      {calendarBookings.map((b) => (
                        <div key={b.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
                          <div className="flex items-center gap-5">
                            <span className="font-mono text-sm font-medium tabular-nums w-24 shrink-0">
                              {formatTime12h(b.time)}
                            </span>
                            <div>
                              <p className="font-medium">{b.serviceName}</p>
                              <p className="text-xs text-[#64748B]">
                                {b.customerName} · {b.serviceDurationMinutes} min · {b.id}
                              </p>
                            </div>
                          </div>
                          <span className={`text-xs font-semibold ${getStatusTextClass(b.status)}`}>
                            {getStatusLabel(b.status)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SERVICES CRUD & PRICING */}
              {section === 'services' && (
                <div className="space-y-4">
                  <p className="text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                    Set your official price for each service directly below. Enter{' '}
                    <span className="font-mono font-medium">0</span> to show{' '}
                    <span className="font-medium">&ldquo;Confirm in-store&rdquo;</span>. Saved rates update the live website immediately.
                  </p>
                  <div className="divide-y divide-[#DCE4ED] dark:divide-[#1F2E3D] border-y border-[#DCE4ED] dark:border-[#1F2E3D]">
                    {services.map((s) => {
                      const draft = priceDrafts[s.id] || {
                        price: String(s.price ?? 0),
                        priceUnit: s.priceUnit || '',
                      };
                      const parsedDraftPrice = draft.price.trim() === '' ? 0 : Number(draft.price);
                      const isDirty =
                        !Number.isNaN(parsedDraftPrice) &&
                        (Math.round(parsedDraftPrice * 100) / 100 !== s.price ||
                          (parsedDraftPrice > 0 ? draft.priceUnit : '') !== (s.priceUnit || ''));
                      const isSaving = savingPriceId === s.id;

                      return (
                        <div key={s.id} className="py-5 space-y-4">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-1 min-w-0">
                              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                                {s.category} · <span className="font-mono tabular-nums">{s.durationMinutes} min</span> ·{' '}
                                <span className="font-mono tabular-nums text-[#0F172A] dark:text-[#F1F5F9] font-medium">
                                  {formatServicePrice(s.price, symbol, s.priceUnit)}
                                </span>{' '}
                                · {s.active ? 'Active' : 'Hidden'}
                              </p>
                              <h3 className="font-display text-2xl font-semibold">{s.name}</h3>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditService(s)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs border border-[#D1DCE7] dark:border-[#283B4E] rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Pencil size={12} />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteService(s.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-[#9B1C1C] dark:text-[#F28B82] border border-[#E6B8B8] dark:border-[#5C2B2B] rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Trash2 size={12} />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              void saveServicePrice(s);
                            }}
                            className="flex flex-wrap items-end gap-3"
                          >
                            <label className="space-y-1 text-xs">
                              <span className="font-medium block text-[#475569] dark:text-[#94A3B8]">
                                Set price ({symbol})
                              </span>
                              <input
                                type="number"
                                min={0}
                                max={1000000}
                                step={0.01}
                                value={draft.price}
                                onChange={(e) => updatePriceDraft(s.id, { price: e.target.value })}
                                aria-label={`Price for ${s.name}`}
                                className="w-32 px-3 py-2 text-sm font-mono tabular-nums border border-[#C6D3E1] dark:border-[#2A3E52] bg-transparent rounded-sm"
                              />
                            </label>
                            <label className="space-y-1 text-xs">
                              <span className="font-medium block text-[#475569] dark:text-[#94A3B8]">
                                Pricing unit
                              </span>
                              <select
                                value={draft.priceUnit}
                                onChange={(e) => updatePriceDraft(s.id, { priceUnit: e.target.value })}
                                aria-label={`Pricing unit for ${s.name}`}
                                className="px-3 py-2 text-sm border border-[#C6D3E1] dark:border-[#2A3E52] bg-[#F8FAFC] dark:bg-[#0D151F] rounded-sm"
                              >
                                {PRICE_UNIT_OPTIONS.map((opt) => (
                                  <option key={opt.value || 'flat'} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <button
                              type="submit"
                              disabled={isSaving}
                              className={`px-4 py-2 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-50 ${
                                isDirty
                                  ? 'bg-[#0F4C81] text-white hover:bg-[#0B3A63] dark:bg-[#FFFFFF] dark:text-[#0F172A]'
                                  : 'border border-[#0F4C81] text-[#0F4C81] hover:bg-[#E4ECF3] dark:border-[#60A5FA] dark:text-[#60A5FA] dark:hover:bg-[#14202C]'
                              }`}
                            >
                              {isSaving ? 'Saving...' : isDirty ? 'Save Price' : 'Update Price'}
                            </button>
                            {s.price > 0 && (
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => void saveServicePrice(s, 0)}
                                className="py-2 px-1 text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                              >
                                Reset to in-store
                              </button>
                            )}
                          </form>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* CUSTOMERS */}
              {section === 'customers' && (
                <div className="space-y-4">
                  <input
                    type="search"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search customers by name, email, or phone..."
                    className="w-full max-w-sm px-3.5 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
                  />
                  {filteredCustomers.length === 0 ? (
                    <p className="text-sm text-[#64748B]">No customers recorded yet.</p>
                  ) : (
                    <div className="overflow-x-auto border border-[#DCE4ED] dark:border-[#1F2E3D] rounded-sm">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F0F4F8] dark:bg-[#121C27] border-b border-[#DCE4ED] dark:border-[#1F2E3D]">
                          <tr>
                            <th className="py-2.5 px-3 font-semibold">Name</th>
                            <th className="py-2.5 px-3 font-semibold">Contact</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Bookings</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Completed Spend</th>
                            <th className="py-2.5 px-3 font-semibold">Last Visit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E4ECF3] dark:divide-[#1F2E3D]">
                          {filteredCustomers.map((c) => (
                            <tr key={c.email}>
                              <td className="py-2.5 px-3 font-medium">
                                {c.name}{' '}
                                <span className="text-[11px] font-normal text-[#64748B]">
                                  {c.hasAccount ? '(Account)' : '(Guest)'}
                                </span>
                              </td>
                              <td className="py-2.5 px-3">
                                {c.email}
                                {c.phone ? ` · ${c.phone}` : ''}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">{c.bookingsCount}</td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                {formatCurrency(c.totalSpend, symbol)}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums">{c.lastVisit || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* HOURS & HOLIDAYS */}
              {section === 'hours' && site && (
                <AdminHoursTab
                  hours={site.hours}
                  holidays={site.holidays}
                  slotIntervalMinutes={site.profile.slotIntervalMinutes}
                  bufferMinutes={site.profile.bufferMinutes}
                  token={token}
                  onSaved={async (msg) => {
                    setFeedback(msg);
                    await Promise.all([loadAll(), refreshSite()]);
                  }}
                />
              )}

              {/* GALLERY & REVIEWS */}
              {section === 'media' && site && (
                <AdminGalleryReviewsTab
                  gallery={site.gallery}
                  reviews={reviews}
                  token={token}
                  onSaved={async (msg) => {
                    setFeedback(msg);
                    await Promise.all([loadAll(), refreshSite()]);
                  }}
                />
              )}

              {/* BUSINESS PROFILE CMS */}
              {section === 'profile' && site && (
                <AdminProfileTab
                  profile={site.profile}
                  token={token}
                  onSaved={async (msg) => {
                    setFeedback(msg);
                    await Promise.all([loadAll(), refreshSite()]);
                  }}
                />
              )}

              {/* INQUIRIES & NOTIFICATION LOGS */}
              {section === 'logs' && (
                <AdminLogsTab
                  inquiries={inquiries}
                  notifications={notifications}
                  integrations={integrations}
                  token={token}
                  onUpdated={loadAll}
                />
              )}
            </>
          )}
        </div>
      </div>

      {/* Add / Edit Service Modal */}
      {editingService && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={saveService}
            className="w-full max-w-xl bg-[#F8FAFC] dark:bg-[#111A24] border border-[#D1DCE7] dark:border-[#283B4E] rounded-sm p-6 space-y-4 my-8"
          >
            <h2 className="font-display text-2xl font-semibold">
              {editingService.id ? 'Edit service' : 'Add new service'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1 block">
                <span className="font-medium">Service name</span>
                <input
                  required
                  value={editingService.name || ''}
                  onChange={(e) => setEditingService({ ...editingService, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-medium">Category</span>
                <input
                  required
                  value={editingService.category || ''}
                  onChange={(e) => setEditingService({ ...editingService, category: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-medium">Price ({symbol}) — 0 = Confirm in-store</span>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  step={0.01}
                  required
                  value={editingService.price ?? 0}
                  onChange={(e) => setEditingService({ ...editingService, price: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-medium">Pricing unit</span>
                <select
                  value={editingService.priceUnit || ''}
                  onChange={(e) => setEditingService({ ...editingService, priceUnit: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24] rounded-sm"
                >
                  {PRICE_UNIT_OPTIONS.map((opt) => (
                    <option key={opt.value || 'flat'} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 block sm:col-span-2">
                <span className="font-medium">Duration (minutes)</span>
                <input
                  type="number"
                  min={15}
                  max={480}
                  step={5}
                  required
                  value={editingService.durationMinutes ?? 60}
                  onChange={(e) =>
                    setEditingService({ ...editingService, durationMinutes: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
                />
              </label>
            </div>
            <label className="space-y-1 block text-xs">
              <span className="font-medium">Short summary</span>
              <input
                value={editingService.shortDescription || ''}
                onChange={(e) => setEditingService({ ...editingService, shortDescription: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
              />
            </label>
            <label className="space-y-1 block text-xs">
              <span className="font-medium">Full description</span>
              <textarea
                rows={3}
                value={editingService.description || ''}
                onChange={(e) => setEditingService({ ...editingService, description: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
              />
            </label>
            <label className="space-y-1 block text-xs">
              <span className="font-medium">Image URL (or select studio photo below)</span>
              <input
                value={editingService.imageUrl || ''}
                onChange={(e) => setEditingService({ ...editingService, imageUrl: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {STUDIO_IMAGES.map((url, idx) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setEditingService({ ...editingService, imageUrl: url })}
                    className={`px-2 py-1 text-[11px] border rounded-sm cursor-pointer ${
                      editingService.imageUrl === url ? 'border-[#0F4C81] bg-[#E4ECF3] dark:bg-[#1D2E3E]' : 'border-[#D1DCE7] dark:border-[#283B4E]'
                    }`}
                  >
                    Photo {idx + 1}
                  </button>
                ))}
              </div>
            </label>
            <label className="space-y-1 block text-xs">
              <span className="font-medium">Included steps (one per line)</span>
              <textarea
                rows={3}
                value={stepsText}
                onChange={(e) => setStepsText(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
              />
            </label>
            <div className="flex items-center gap-5 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingService.featured)}
                  onChange={(e) => setEditingService({ ...editingService, featured: e.target.checked })}
                />
                <span>Featured on homepage</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingService.active !== false}
                  onChange={(e) => setEditingService({ ...editingService, active: e.target.checked })}
                />
                <span>Active &amp; bookable</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingService(null)}
                className="px-4 py-2 text-xs border border-[#D1DCE7] dark:border-[#283B4E] rounded-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-medium bg-[#0F4C81] text-white dark:bg-[#FFFFFF] dark:text-[#0F172A] rounded-sm cursor-pointer"
              >
                Save Service
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
