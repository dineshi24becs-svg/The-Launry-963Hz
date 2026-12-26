import { useEffect, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { StudioImage } from './StudioImage.tsx';
import { apiRequest } from '../lib/api.ts';
import type {
  BusinessDayHours,
  BusinessProfile,
  ContactInquiry,
  GalleryItem,
  HolidayDate,
  NotificationLog,
  ReviewItem,
} from '../types.ts';

export function AdminHoursTab({
  hours: initialHours,
  holidays: initialHolidays,
  slotIntervalMinutes: initialInterval,
  bufferMinutes: initialBuffer,
  token,
  onSaved,
}: {
  hours: BusinessDayHours[];
  holidays: HolidayDate[];
  slotIntervalMinutes: number;
  bufferMinutes: number;
  token: string;
  onSaved: (msg: string) => Promise<void>;
}) {
  const [hours, setHours] = useState<BusinessDayHours[]>(initialHours);
  const [slotInterval, setSlotInterval] = useState(initialInterval);
  const [buffer, setBuffer] = useState(initialBuffer);
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayReason, setHolidayReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setHours(initialHours);
  }, [initialHours]);

  const updateDay = (idx: number, patch: Partial<BusinessDayHours>) => {
    setHours((prev) => prev.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  };

  const saveHours = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/api/admin/hours', {
        method: 'PUT',
        token,
        body: { hours, slotIntervalMinutes: slotInterval, bufferMinutes: buffer },
      });
      await onSaved('Opening hours and scheduling intervals updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save hours.');
    } finally {
      setSaving(false);
    }
  };

  const addHoliday = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/admin/holidays', {
        method: 'POST',
        token,
        body: { date: holidayDate, reason: holidayReason },
      });
      setHolidayDate('');
      setHolidayReason('');
      await onSaved('Holiday closure added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add holiday.');
    }
  };

  const removeHoliday = async (id: string) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/holidays/${encodeURIComponent(id)}`, { method: 'DELETE', token });
      await onSaved('Holiday closure removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove holiday.');
    }
  };

  return (
    <div className="space-y-10">
      {error && (
        <div className="p-3 text-sm border border-[#E6B8B8] dark:border-[#5C2B2B] text-[#9B1C1C] dark:text-[#F28B82] rounded-sm">
          {error}
        </div>
      )}

      <form onSubmit={saveHours} className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md">
          <label className="block text-xs space-y-1">
            <span className="font-medium">Slot interval (minutes)</span>
            <input
              type="number"
              min={15}
              max={120}
              step={5}
              value={slotInterval}
              onChange={(e) => setSlotInterval(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
            />
          </label>
          <label className="block text-xs space-y-1">
            <span className="font-medium">Buffer gap (minutes)</span>
            <input
              type="number"
              min={0}
              max={60}
              step={5}
              value={buffer}
              onChange={(e) => setBuffer(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
            />
          </label>
        </div>

        <div className="divide-y divide-[#DCE4ED] dark:divide-[#1F2E3D] border-y border-[#DCE4ED] dark:border-[#1F2E3D]">
          {hours.map((d, idx) => (
            <div key={d.day} className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center text-sm">
              <div className="sm:col-span-3 font-medium">{d.label}</div>
              <label className="sm:col-span-3 inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={d.isOpen}
                  onChange={(e) => updateDay(idx, { isOpen: e.target.checked })}
                />
                <span>{d.isOpen ? 'Open' : 'Weekly holiday'}</span>
              </label>
              <div className="sm:col-span-6 flex items-center gap-2">
                <input
                  type="time"
                  disabled={!d.isOpen}
                  value={d.openTime}
                  onChange={(e) => updateDay(idx, { openTime: e.target.value })}
                  className="px-2.5 py-1.5 text-xs font-mono border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm disabled:opacity-40"
                />
                <span className="text-xs text-[#64748B]">to</span>
                <input
                  type="time"
                  disabled={!d.isOpen}
                  value={d.closeTime}
                  onChange={(e) => updateDay(idx, { closeTime: e.target.value })}
                  className="px-2.5 py-1.5 text-xs font-mono border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm disabled:opacity-40"
                />
              </div>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Opening Hours'}
        </button>
      </form>

      <div className="border-t border-[#DCE4ED] dark:border-[#1F2E3D] pt-8 space-y-5">
        <h3 className="font-display text-2xl font-semibold">Holiday closures</h3>
        <form onSubmit={addHoliday} className="flex flex-wrap gap-3 items-end">
          <label className="text-xs space-y-1">
            <span className="font-medium block">Date</span>
            <input
              type="date"
              required
              value={holidayDate}
              onChange={(e) => setHolidayDate(e.target.value)}
              className="px-3 py-2 text-sm font-mono border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
            />
          </label>
          <label className="text-xs space-y-1 flex-1 min-w-[200px]">
            <span className="font-medium block">Reason</span>
            <input
              required
              value={holidayReason}
              onChange={(e) => setHolidayReason(e.target.value)}
              placeholder="Public holiday / maintenance"
              className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
            />
          </label>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer"
          >
            Add Holiday
          </button>
        </form>

        <div className="divide-y divide-[#E4ECF3] dark:divide-[#1F2E3D] border-y border-[#E4ECF3] dark:border-[#1F2E3D]">
          {initialHolidays.length === 0 ? (
            <p className="py-4 text-xs text-[#64748B]">No specific holidays added.</p>
          ) : (
            initialHolidays.map((h) => (
              <div key={h.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                <div>
                  <span className="font-mono text-xs tabular-nums mr-3">{h.date}</span>
                  <span>{h.reason}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void removeHoliday(h.id)}
                  className="text-[#9B1C1C] dark:text-[#F28B82] p-1 cursor-pointer"
                  aria-label="Remove holiday"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminGalleryReviewsTab({
  gallery,
  reviews,
  token,
  onSaved,
}: {
  gallery: GalleryItem[];
  reviews: ReviewItem[];
  token: string;
  onSaved: (msg: string) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState('Studio');
  const [imageUrl, setImageUrl] = useState('');

  const [revAuthor, setRevAuthor] = useState('');
  const [revService, setRevService] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revSource, setRevSource] = useState<'google_maps' | 'admin'>('google_maps');
  const [error, setError] = useState<string | null>(null);

  const addGallery = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/admin/gallery', {
        method: 'POST',
        token,
        body: { title, caption, category, imageUrl },
      });
      setTitle('');
      setCaption('');
      setImageUrl('');
      await onSaved('Gallery photo added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add photo.');
    }
  };

  const deleteGallery = async (id: string) => {
    await apiRequest(`/api/admin/gallery/${encodeURIComponent(id)}`, { method: 'DELETE', token });
    await onSaved('Gallery photo removed.');
  };

  const addReview = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/admin/reviews', {
        method: 'POST',
        token,
        body: {
          authorName: revAuthor,
          serviceLabel: revService,
          rating: revRating,
          comment: revComment,
          source: revSource,
        },
      });
      setRevAuthor('');
      setRevService('');
      setRevComment('');
      await onSaved('Verified review published.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add review.');
    }
  };

  const toggleReview = async (id: string, approved: boolean) => {
    await apiRequest(`/api/admin/reviews/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      token,
      body: { approved },
    });
    await onSaved(approved ? 'Review published.' : 'Review hidden.');
  };

  const deleteReview = async (id: string) => {
    await apiRequest(`/api/admin/reviews/${encodeURIComponent(id)}`, { method: 'DELETE', token });
    await onSaved('Review deleted.');
  };

  return (
    <div className="space-y-12">
      {error && (
        <div className="p-3 text-sm border border-[#E6B8B8] dark:border-[#5C2B2B] text-[#9B1C1C] dark:text-[#F28B82] rounded-sm">
          {error}
        </div>
      )}

      <section className="space-y-5">
        <h3 className="font-display text-2xl font-semibold">Studio gallery</h3>
        <form onSubmit={addGallery} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Photo title"
            className="px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Category"
            className="px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
          <input
            required
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://... or /src/assets/..."
            className="px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium bg-[#0F4C81] text-white dark:bg-[#FFFFFF] dark:text-[#0F172A] rounded-sm cursor-pointer"
          >
            Add Photo
          </button>
        </form>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {gallery.map((item) => (
            <div key={item.id} className="border border-[#DCE4ED] dark:border-[#1F2E3D] rounded-sm p-2.5 space-y-2">
              <StudioImage src={item.imageUrl} alt={item.title} aspectClass="aspect-[4/3]" className="rounded-sm" />
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium truncate">{item.title}</span>
                <button
                  type="button"
                  onClick={() => void deleteGallery(item.id)}
                  className="text-[#9B1C1C] dark:text-[#F28B82] cursor-pointer"
                  aria-label="Delete photo"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-[#DCE4ED] dark:border-[#1F2E3D] pt-10 space-y-5">
        <h3 className="font-display text-2xl font-semibold">Verified customer reviews</h3>
        <form onSubmit={addReview} className="space-y-3 border border-[#DCE4ED] dark:border-[#1F2E3D] p-5 rounded-sm">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              required
              value={revAuthor}
              onChange={(e) => setRevAuthor(e.target.value)}
              placeholder="Reviewer name"
              className="px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
            />
            <input
              value={revService}
              onChange={(e) => setRevService(e.target.value)}
              placeholder="Service received"
              className="px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
            />
            <select
              value={revRating}
              onChange={(e) => setRevRating(Number(e.target.value))}
              className="px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24] rounded-sm"
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} stars
                </option>
              ))}
            </select>
            <select
              value={revSource}
              onChange={(e) => setRevSource(e.target.value as 'google_maps' | 'admin')}
              className="px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24] rounded-sm"
            >
              <option value="google_maps">Google Maps</option>
              <option value="admin">Studio Verified</option>
            </select>
          </div>
          <textarea
            required
            minLength={10}
            rows={2}
            value={revComment}
            onChange={(e) => setRevComment(e.target.value)}
            placeholder="Exact verified review quote..."
            className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium bg-[#0F4C81] text-white dark:bg-[#FFFFFF] dark:text-[#0F172A] rounded-sm cursor-pointer"
          >
            Publish Review
          </button>
        </form>

        <div className="divide-y divide-[#E4ECF3] dark:divide-[#1F2E3D] border-y border-[#E4ECF3] dark:border-[#1F2E3D]">
          {reviews.length === 0 ? (
            <p className="py-5 text-xs text-[#64748B]">No reviews submitted yet.</p>
          ) : (
            reviews.map((rev) => (
              <div key={rev.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                <div className="space-y-1">
                  <p className="text-xs text-[#64748B]">
                    <strong>{rev.authorName}</strong> · {rev.rating}/5 · {rev.source.replace('_', ' ')} ·{' '}
                    <span className={rev.approved ? 'text-[#1E5631] dark:text-[#7EC699]' : 'text-[#8A5A00]'}>
                      {rev.approved ? 'Published' : 'Pending approval'}
                    </span>
                  </p>
                  <p className="text-xs text-[#334155] dark:text-[#CBD5E1]">{rev.comment}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => void toggleReview(rev.id, !rev.approved)}
                    className="text-xs underline underline-offset-4 cursor-pointer"
                  >
                    {rev.approved ? 'Hide' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteReview(rev.id)}
                    className="text-xs text-[#9B1C1C] dark:text-[#F28B82] cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

export function AdminProfileTab({
  profile,
  token,
  onSaved,
}: {
  profile: BusinessProfile;
  token: string;
  onSaved: (msg: string) => Promise<void>;
}) {
  const [form, setForm] = useState<BusinessProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/api/admin/profile', { method: 'PUT', token, body: form });
      await onSaved('Business profile and website copy saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5 max-w-3xl">
      <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
        Enter your verified Google Maps business details below to update the entire storefront, footer, WhatsApp links, and directions button immediately.
      </p>
      {error && (
        <div className="p-3 text-sm border border-[#E6B8B8] dark:border-[#5C2B2B] text-[#9B1C1C] dark:text-[#F28B82] rounded-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block text-xs space-y-1">
          <span className="font-medium">Business name</span>
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
        </label>
        <label className="block text-xs space-y-1">
          <span className="font-medium">Business category</span>
          <input
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
        </label>
        <label className="block text-xs space-y-1">
          <span className="font-medium">Phone number</span>
          <input
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="+91 81519 42173"
            className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
        </label>
        <label className="block text-xs space-y-1">
          <span className="font-medium">WhatsApp number (with country code)</span>
          <input
            value={form.whatsapp}
            onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
            placeholder="+91 81519 42173"
            className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
        </label>
        <label className="block text-xs space-y-1">
          <span className="font-medium">Business email</span>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="hello@yourbusiness.com"
            className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
        </label>
        <label className="block text-xs space-y-1">
          <span className="font-medium">Currency symbol</span>
          <input
            value={form.currencySymbol}
            onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
        </label>
        <label className="block text-xs space-y-1 sm:col-span-2">
          <span className="font-medium">Street address</span>
          <input
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
        </label>
        <label className="block text-xs space-y-1">
          <span className="font-medium">City &amp; postal code</span>
          <input
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
        </label>
        <label className="block text-xs space-y-1">
          <span className="font-medium">Verified Google Maps URL</span>
          <input
            value={form.googleMapsUrl}
            onChange={(e) => setForm({ ...form, googleMapsUrl: e.target.value })}
            placeholder="https://maps.google.com/..."
            className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
        </label>
        <label className="block text-xs space-y-1 sm:col-span-2">
          <span className="font-medium">Hero headline</span>
          <input
            value={form.heroHeadline}
            onChange={(e) => setForm({ ...form, heroHeadline: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
        </label>
        <label className="block text-xs space-y-1 sm:col-span-2">
          <span className="font-medium">Hero subheadline</span>
          <textarea
            rows={2}
            value={form.heroSubheadline}
            onChange={(e) => setForm({ ...form, heroSubheadline: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
        </label>
        <label className="block text-xs space-y-1 sm:col-span-2">
          <span className="font-medium">About story</span>
          <textarea
            rows={4}
            value={form.aboutStory}
            onChange={(e) => setForm({ ...form, aboutStory: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
        </label>
        <label className="block text-xs space-y-1 sm:col-span-2">
          <span className="font-medium">Cancellation policy</span>
          <textarea
            rows={2}
            value={form.cancellationPolicy}
            onChange={(e) => setForm({ ...form, cancellationPolicy: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-transparent rounded-sm"
          />
        </label>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="px-6 py-2.5 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer"
      >
        {saving ? 'Saving...' : 'Save Business Profile'}
      </button>
    </form>
  );
}

export function AdminLogsTab({
  inquiries,
  notifications,
  integrations,
  token,
  onUpdated,
}: {
  inquiries: ContactInquiry[];
  notifications: NotificationLog[];
  integrations: { emailConfigured: boolean; whatsappConfigured: boolean };
  token: string;
  onUpdated: () => Promise<void>;
}) {
  const updateInquiryStatus = async (id: string, status: ContactInquiry['status']) => {
    await apiRequest(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      token,
      body: { status },
    });
    await onUpdated();
  };

  return (
    <div className="space-y-10">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="border border-[#DCE4ED] dark:border-[#1F2E3D] p-4 rounded-sm">
          <p className="text-xs text-[#64748B]">Email Delivery (Resend API)</p>
          <p
            className={`text-sm font-semibold mt-1 ${
              integrations.emailConfigured ? 'text-[#1E5631] dark:text-[#7EC699]' : 'text-[#8A5A00] dark:text-[#E5B85C]'
            }`}
          >
            {integrations.emailConfigured ? 'Connected' : 'Not configured (set RESEND_API_KEY & EMAIL_FROM)'}
          </p>
        </div>
        <div className="border border-[#DCE4ED] dark:border-[#1F2E3D] p-4 rounded-sm">
          <p className="text-xs text-[#64748B]">WhatsApp Business Cloud API</p>
          <p
            className={`text-sm font-semibold mt-1 ${
              integrations.whatsappConfigured ? 'text-[#1E5631] dark:text-[#7EC699]' : 'text-[#8A5A00] dark:text-[#E5B85C]'
            }`}
          >
            {integrations.whatsappConfigured
              ? 'Connected'
              : 'Not configured (set WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID)'}
          </p>
        </div>
      </div>

      <section className="space-y-4">
        <h3 className="font-display text-2xl font-semibold">Contact inquiries</h3>
        {inquiries.length === 0 ? (
          <p className="text-xs text-[#64748B]">No contact form messages yet.</p>
        ) : (
          <div className="divide-y divide-[#E4ECF3] dark:divide-[#1F2E3D] border-y border-[#E4ECF3] dark:border-[#1F2E3D]">
            {inquiries.map((inq) => (
              <div key={inq.id} className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-sm">
                <div className="space-y-1">
                  <p className="font-medium">
                    {inq.subject} — <span className="text-xs font-normal text-[#64748B]">{inq.name} ({inq.email})</span>
                  </p>
                  <p className="text-xs text-[#334155] dark:text-[#CBD5E1]">{inq.message}</p>
                </div>
                <select
                  value={inq.status}
                  onChange={(e) => void updateInquiryStatus(inq.id, e.target.value as ContactInquiry['status'])}
                  className="px-2.5 py-1.5 text-xs border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24] rounded-sm shrink-0"
                >
                  <option value="new">New</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h3 className="font-display text-2xl font-semibold">Notification dispatch log</h3>
        {notifications.length === 0 ? (
          <p className="text-xs text-[#64748B]">No notification events recorded yet.</p>
        ) : (
          <div className="overflow-x-auto border border-[#DCE4ED] dark:border-[#1F2E3D] rounded-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F0F4F8] dark:bg-[#121C27] border-b border-[#DCE4ED] dark:border-[#1F2E3D]">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Booking</th>
                  <th className="py-2.5 px-3 font-semibold">Channel</th>
                  <th className="py-2.5 px-3 font-semibold">Event</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4ECF3] dark:divide-[#1F2E3D]">
                {notifications.map((n) => (
                  <tr key={n.id}>
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">{n.bookingId}</td>
                    <td className="py-2.5 px-3 capitalize whitespace-nowrap">{n.channel}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">{n.event.replace(/_/g, ' ')}</td>
                    <td
                      className={`py-2.5 px-3 font-medium whitespace-nowrap ${
                        n.status === 'sent'
                          ? 'text-[#1E5631] dark:text-[#7EC699]'
                          : n.status === 'failed'
                            ? 'text-[#9B1C1C] dark:text-[#F28B82]'
                            : 'text-[#8A5A00] dark:text-[#E5B85C]'
                      }`}
                    >
                      {n.status.replace('_', ' ')}
                    </td>
                    <td className="py-2.5 px-3 text-[#475569] dark:text-[#94A3B8]">{n.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
