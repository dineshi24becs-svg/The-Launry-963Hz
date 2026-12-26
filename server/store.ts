import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  BookingRecord,
  BusinessDayHours,
  BusinessProfile,
  ContactInquiry,
  GalleryItem,
  HolidayDate,
  NotificationLog,
  ReviewItem,
  ServiceItem,
  UserRole,
} from '../src/types.ts';

export interface StoredUser {
  id: string;
  username?: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

export interface DatabaseSchema {
  profile: BusinessProfile;
  hours: BusinessDayHours[];
  holidays: HolidayDate[];
  services: ServiceItem[];
  users: StoredUser[];
  bookings: BookingRecord[];
  gallery: GalleryItem[];
  reviews: ReviewItem[];
  inquiries: ContactInquiry[];
  notifications: NotificationLog[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'store-963hz.json');

const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export interface TokenPayload {
  sub: string;
  role: UserRole;
  email: string;
  exp: number;
}

export function signSessionToken(payload: Omit<TokenPayload, 'exp'>): string {
  const full: TokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24,
  };
  const encoded = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.sub || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function signBookingAccessToken(bookingId: string, email: string): string {
  const encoded = Buffer.from(
    JSON.stringify({
      bid: bookingId,
      email: email.toLowerCase(),
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(`bk:${encoded}`).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyBookingAccessToken(token: string, bookingId: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(`bk:${encoded}`).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      bid?: string;
      exp?: number;
    };
    return parsed.bid === bookingId && typeof parsed.exp === 'number' && parsed.exp >= Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function buildInitialData(): DatabaseSchema {
  const now = new Date().toISOString();
  return {
    profile: {
      name: 'THE LAUNDRY 963Hz',
      shortName: '963Hz',
      category: 'Laundry & Dry Cleaning Service',
      tagline: 'Fresh laundry and dry cleaning at Engineering College Circle, Vidyagiri, Bagalkot.',
      description:
        'THE LAUNDRY 963Hz provides everyday laundry, wash & fold, steam pressing, and dry cleaning services in Vidyagiri, Bagalkot. Open daily from 8:00 AM to 8:00 PM for convenient drop-off and scheduled service slots.',
      aboutStory:
        'Located at 19th Cross near Engineering College Circle in Vidyagiri, Bagalkot, THE LAUNDRY 963Hz serves students, families, and working professionals across Karnataka 587101. Book a convenient drop-off or pickup time slot online, reach us directly by phone or WhatsApp on +91 81519 42173, and track every order reference cleanly from one place.',
      heroHeadline: 'Crisp laundry & dry cleaning, on your schedule.',
      heroSubheadline:
        'Book a drop-off or garment care slot at 19th Cross, Engineering College Circle, Vidyagiri, Bagalkot. Open Monday to Sunday, 8:00 AM – 8:00 PM.',
      address: '19th Cross, Engineering College Circle, Vidyagiri',
      city: 'Bagalkot, Karnataka 587101, India',
      googleMapsUrl:
        'https://www.google.com/maps/search/?api=1&query=THE%20LAUNDRY%20963Hz%2019th%20Cross%20Engineering%20College%20Circle%20Vidyagiri%20Bagalkot%20Karnataka%20587101',
      phone: '+91 81519 42173',
      whatsapp: '+91 81519 42173',
      email: '',
      instagramUrl: '',
      currency: 'INR',
      currencySymbol: '₹',
      slotIntervalMinutes: 30,
      bufferMinutes: 0,
      cancellationPolicy:
        'Please notify us at least 2 hours prior to your scheduled drop-off or pickup slot to reschedule or cancel. Exact charges are confirmed on garment count or weight inspection at the shop.',
      verifiedNotice:
        'Verified listing details: THE LAUNDRY 963Hz · 19th Cross, Engineering College Circle, Vidyagiri, Bagalkot, Karnataka 587101 · +91 81519 42173 · Open daily 8:00 AM – 8:00 PM. Exact service rates are not published online yet and can be set in Admin Dashboard → Services.',
      isProfileCustomized: true,
      whyChooseUs: [
        {
          title: 'Open all 7 days',
          detail: 'Consistent daily hours from 8:00 AM to 8:00 PM, Monday through Sunday, right near Engineering College Circle.',
        },
        {
          title: 'Scheduled slot booking',
          detail: 'Reserve your preferred drop-off or collection window online to avoid counter wait times and overlap.',
        },
        {
          title: 'Direct phone & WhatsApp',
          detail: 'Call or message +91 81519 42173 directly for rate cards, urgent requests, or turnaround updates.',
        },
        {
          title: 'Transparent garment care',
          detail: 'Everyday wash loads, dry cleaning, and delicate fabrics are separated and confirmed before processing.',
        },
      ],
    },
    // Verified: Monday – Sunday, 8:00 AM – 8:00 PM
    hours: [
      { day: 'sunday', label: 'Sunday', isOpen: true, openTime: '08:00', closeTime: '20:00' },
      { day: 'monday', label: 'Monday', isOpen: true, openTime: '08:00', closeTime: '20:00' },
      { day: 'tuesday', label: 'Tuesday', isOpen: true, openTime: '08:00', closeTime: '20:00' },
      { day: 'wednesday', label: 'Wednesday', isOpen: true, openTime: '08:00', closeTime: '20:00' },
      { day: 'thursday', label: 'Thursday', isOpen: true, openTime: '08:00', closeTime: '20:00' },
      { day: 'friday', label: 'Friday', isOpen: true, openTime: '08:00', closeTime: '20:00' },
      { day: 'saturday', label: 'Saturday', isOpen: true, openTime: '08:00', closeTime: '20:00' },
    ],
    holidays: [],
    // Verified category: Laundry and Dry Cleaning services.
    // Price is set to 0 ("Confirm in-store") so we never invent unverified rate-card prices.
    services: [
      {
        id: 'svc-laundry-wash-fold',
        slug: 'laundry-wash-and-fold',
        name: 'Laundry — Wash & Fold',
        category: 'Laundry',
        shortDescription: 'Everyday cotton, casual wear, and student hostel laundry washed fresh, dried, and neatly folded.',
        description:
          'Schedule a drop-off slot for regular daily clothing. Garments are sorted by color and fabric type, washed thoroughly, tumbled or line dried, and stacked neatly ready for collection. Final rate is confirmed on weight at the counter.',
        price: 0,
        durationMinutes: 30,
        imageUrl: '/src/assets/images/laundry_wash_fold_1798264467307.jpg',
        includedSteps: [
          'Color & fabric sorting at intake',
          'Machine wash cycle with fabric-safe detergent',
          'Complete drying & neat stack folding',
          'Packed cleanly for pickup confirmation',
        ],
        preparationNotes: 'Please empty all pockets and mention any color-bleeding garments when dropping off.',
        featured: true,
        active: true,
        createdAt: now,
      },
      {
        id: 'svc-dry-cleaning',
        slug: 'dry-cleaning',
        name: 'Dry Cleaning',
        category: 'Dry Cleaning',
        shortDescription: 'Specialized dry cleaning care for suits, blazers, formal trousers, shirts, and structured garments.',
        description:
          'Dedicated dry cleaning treatment for tailored wear, office formals, and garments that require solvent-based cleaning instead of water washing. Each piece is inspected at drop-off, carefully cleaned, pressed, and returned on hangers.',
        price: 0,
        durationMinutes: 30,
        imageUrl: '/src/assets/images/laundry_dry_cleaning_1798264468296.jpg',
        includedSteps: [
          'Garment inspection & care-label review',
          'Spot pre-treatment for visible marks',
          'Dedicated dry cleaning process',
          'Finishing press & hanger packaging',
        ],
        preparationNotes: 'Point out oil, ink, or food stains during drop-off so we can pre-treat them properly. Per-piece quote is confirmed at the counter.',
        featured: true,
        active: true,
        createdAt: now,
      },
      {
        id: 'svc-steam-press',
        slug: 'wash-and-steam-press',
        name: 'Wash & Steam Press',
        category: 'Laundry',
        shortDescription: 'Thorough laundry cleaning paired with crisp steam pressing for shirts, trousers, and daily workwear.',
        description:
          'Ideal for crisp college uniforms, office shirts, and formal wear. Garments are cleaned and finished with controlled steam pressing so collars, cuffs, and creases stay sharp without scorching delicate fibers.',
        price: 0,
        durationMinutes: 30,
        imageUrl: '/src/assets/images/laundry_steam_press_1798264468512.jpg',
        includedSteps: [
          'Garment count & intake tag',
          'Fabric-matched wash & rinse cycle',
          'Crisp steam iron pressing',
          'Folded or hung per preference',
        ],
        preparationNotes: 'Confirm whether you prefer shirts folded or returned on hangers when booking your slot.',
        featured: true,
        active: true,
        createdAt: now,
      },
      {
        id: 'svc-delicate-care',
        slug: 'silk-sarees-delicate-care',
        name: 'Sarees & Delicate Garment Care',
        category: 'Dry Cleaning',
        shortDescription: 'Gentle care for silk sarees, knitwear, festive attire, and delicate embroidered fabrics.',
        description:
          'Careful handling for silk sarees, woolens, zari borders, and fine cottons that need gentle low-agitation cleaning and soft finishing. Rate and turnaround time are confirmed upon in-store inspection.',
        price: 0,
        durationMinutes: 30,
        imageUrl: '/src/assets/images/laundry_delicate_care_1798264466575.jpg',
        includedSteps: [
          'Border, embroidery & colorfastness check',
          'Gentle specialized cleaning cycle',
          'Soft protective pressing',
          'Protective wrap folding',
        ],
        preparationNotes: 'Please bring delicate garments separately and inform us of any fragile trims or beads.',
        featured: true,
        active: true,
        createdAt: now,
      },
      {
        id: 'svc-household-linens',
        slug: 'bedsheets-towels-linens',
        name: 'Bedsheets, Towels & Linens',
        category: 'Laundry',
        shortDescription: 'Fresh bulk washing and neat folding for bedsheets, pillowcases, blankets, and bath towels.',
        description:
          'Dedicated wash cycles for household linens, hostel bedding, curtains, and thick towels. Separate handling keeps linens hygienic, fresh, and neatly bundled for easy storage.',
        price: 0,
        durationMinutes: 30,
        imageUrl: '/src/assets/images/laundry_linens_pickup_1798264471095.jpg',
        includedSteps: [
          'Separate heavy-load sorting',
          'Deep hygienic wash & rinse',
          'Complete dry & bundle fold',
          'Clean bag packaging for pickup',
        ],
        preparationNotes: 'For oversized blankets or duvets, share the size in your booking notes or message on WhatsApp.',
        featured: false,
        active: true,
        createdAt: now,
      },
    ],
    users: [],
    bookings: [],
    gallery: [
      {
        id: 'gal-1',
        title: 'Storefront & Washers',
        caption: 'Clean commercial front-load machines and bright counter space.',
        category: 'Shop',
        imageUrl: '/src/assets/images/laundry_hero_storefront_1798264465142.jpg',
        createdAt: now,
      },
      {
        id: 'gal-2',
        title: 'Wash & Fold Finishing',
        caption: 'Sorted, folded cotton loads stacked cleanly for pickup.',
        category: 'Laundry',
        imageUrl: '/src/assets/images/laundry_wash_fold_1798264467307.jpg',
        createdAt: now,
      },
      {
        id: 'gal-3',
        title: 'Dry Cleaning Rack',
        caption: 'Tailored shirts, blazers, and trousers returned neatly on hangers.',
        category: 'Dry Cleaning',
        imageUrl: '/src/assets/images/laundry_dry_cleaning_1798264468296.jpg',
        createdAt: now,
      },
      {
        id: 'gal-4',
        title: 'Steam Pressing Table',
        caption: 'Controlled steam finishing for crisp everyday and formal wear.',
        category: 'Pressing',
        imageUrl: '/src/assets/images/laundry_steam_press_1798264468512.jpg',
        createdAt: now,
      },
      {
        id: 'gal-5',
        title: 'Delicate Fabric Care',
        caption: 'Gentle handling for silk sarees, woolens, and fine garments.',
        category: 'Delicates',
        imageUrl: '/src/assets/images/laundry_delicate_care_1798264466575.jpg',
        createdAt: now,
      },
      {
        id: 'gal-6',
        title: 'Pickup & Linens Counter',
        caption: 'Neatly bundled bedding and towels ready for collection.',
        category: 'Pickup',
        imageUrl: '/src/assets/images/laundry_linens_pickup_1798264471095.jpg',
        createdAt: now,
      },
    ],
    // No fabricated reviews — add verified Google Maps reviews in Admin Dashboard
    // or allow customers to review completed orders.
    reviews: [],
    inquiries: [],
    notifications: [],
  };
}

let memoryCache: DatabaseSchema | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

async function ensureDbLoaded(): Promise<DatabaseSchema> {
  if (memoryCache) return memoryCache;
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_PATH, 'utf8');
    memoryCache = JSON.parse(raw) as DatabaseSchema;
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      memoryCache = buildInitialData();
      await writeAtomic(memoryCache);
    } else {
      throw err;
    }
  }
  return memoryCache;
}

async function writeAtomic(data: DatabaseSchema): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempPath = `${DB_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tempPath, DB_PATH);
}

export async function readStore(): Promise<DatabaseSchema> {
  await writeQueue;
  return ensureDbLoaded();
}

export function mutateStore<T>(mutator: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
  const operation = writeQueue.then(async () => {
    const db = await ensureDbLoaded();
    const result = await mutator(db);
    await writeAtomic(db);
    return result;
  });
  writeQueue = operation.catch(() => undefined);
  return operation;
}

export function generateBookingId(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `L963-${year}-${suffix}`;
}

export function generateEntityId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(5).toString('hex')}`;
}
