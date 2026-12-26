export type UserRole = 'customer' | 'admin';

export interface UserProfile {
  id: string;
  username?: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  createdAt: string;
}

export interface BusinessDayHours {
  day: string; // 'sunday' | 'monday' | ...
  label: string;
  isOpen: boolean;
  openTime: string; // "09:30"
  closeTime: string; // "19:30"
}

export interface HolidayDate {
  id: string;
  date: string; // YYYY-MM-DD
  reason: string;
}

export interface BusinessProfile {
  name: string;
  shortName: string;
  category: string;
  tagline: string;
  description: string;
  aboutStory: string;
  heroHeadline: string;
  heroSubheadline: string;
  address: string;
  city: string;
  googleMapsUrl: string;
  phone: string;
  whatsapp: string;
  email: string;
  instagramUrl: string;
  currency: string;
  currencySymbol: string;
  slotIntervalMinutes: number;
  bufferMinutes: number;
  cancellationPolicy: string;
  verifiedNotice: string;
  isProfileCustomized: boolean;
  whyChooseUs: Array<{
    title: string;
    detail: string;
  }>;
}

export interface ServiceItem {
  id: string;
  slug: string;
  name: string;
  category: string;
  shortDescription: string;
  description: string;
  price: number;
  priceUnit?: string;
  durationMinutes: number;
  imageUrl: string;
  includedSteps: string[];
  preparationNotes: string;
  featured: boolean;
  active: boolean;
  createdAt: string;
}

export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'reschedule_requested'
  | 'cancellation_requested'
  | 'completed'
  | 'cancelled'
  | 'rejected';

export interface RescheduleRequest {
  requestedDate: string; // YYYY-MM-DD
  requestedTime: string; // HH:MM
  reason: string;
  requestedAt: string;
}

export interface BookingRecord {
  id: string; // Unique readable ID e.g. MRD-2026-A1B2C3
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  serviceId: string;
  serviceName: string;
  serviceDurationMinutes: number;
  price: number;
  currencySymbol: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM (24h)
  notes: string;
  status: BookingStatus;
  cancellationReason?: string;
  rescheduleRequest?: RescheduleRequest | null;
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  caption: string;
  category: string;
  imageUrl: string;
  createdAt: string;
}

export interface ReviewItem {
  id: string;
  authorName: string;
  serviceLabel: string;
  rating: number;
  comment: string;
  source: 'verified_booking' | 'google_maps' | 'admin';
  bookingId?: string;
  approved: boolean;
  createdAt: string;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: 'new' | 'reviewed' | 'resolved';
  createdAt: string;
}

export interface NotificationLog {
  id: string;
  bookingId: string;
  channel: 'email' | 'whatsapp';
  event:
    | 'booking_created'
    | 'booking_confirmed'
    | 'booking_rejected'
    | 'booking_cancelled'
    | 'reschedule_requested'
    | 'reschedule_approved'
    | 'reminder';
  recipient: string;
  status: 'sent' | 'failed' | 'not_configured';
  detail: string;
  createdAt: string;
}

export interface PublicSiteData {
  profile: BusinessProfile;
  services: ServiceItem[];
  hours: BusinessDayHours[];
  holidays: HolidayDate[];
  gallery: GalleryItem[];
  reviews: ReviewItem[];
  integrations: {
    emailConfigured: boolean;
    whatsappConfigured: boolean;
  };
}

export interface TimeSlot {
  time: string; // HH:MM
  label: string; // e.g. 09:30 AM
  available: boolean;
  reason?: string;
}

export interface AvailabilityResponse {
  date: string;
  serviceId: string;
  durationMinutes: number;
  isClosed: boolean;
  closedReason?: string;
  slots: TimeSlot[];
}

export interface AdminOverviewStats {
  totalBookings: number;
  todayAppointments: number;
  upcomingAppointments: number;
  completedAppointments: number;
  cancelledAppointments: number;
  pendingApproval: number;
  totalRevenue: number;
  completedRevenue: number;
  projectedRevenue: number;
  totalCustomers: number;
  newInquiries: number;
  dailySeries: Array<{ date: string; label: string; count: number; revenue: number }>;
}
