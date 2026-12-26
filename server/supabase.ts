import type { BookingRecord } from '../src/types.ts';

export interface SupabaseSyncResult {
  status: 'synced' | 'skipped' | 'not_configured' | 'failed';
  detail: string;
}

interface ResolvedSupabaseConfig {
  url: string;
  apiKey: string;
  isServiceKey: boolean;
  table: string;
}

function resolveSupabaseUrl(): string | null {
  const rawUrl = process.env.SUPABASE_URL?.trim();
  const projectId = process.env.SUPABASE_PROJECT_ID?.trim();

  let candidate = rawUrl || '';
  if (!candidate && projectId && /^[a-z0-9-]+$/i.test(projectId)) {
    candidate = `https://${projectId}.supabase.co`;
  }
  if (!candidate) return null;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.hostname.endsWith('.supabase.co')) {
      return `${parsed.protocol}//${parsed.host}`;
    }
    if (parsed.hostname === 'supabase.com') {
      const match = /^\/dashboard\/project\/([a-z0-9-]+)(?:\/|$)/i.exec(parsed.pathname);
      if (match) return `https://${match[1]}.supabase.co`;
    }
    return null;
  } catch {
    return null;
  }
}

function resolveSupabaseTable(): string {
  const raw = process.env.SUPABASE_BOOKINGS_TABLE?.trim() || 'bookings';
  return /^[a-z_][a-z0-9_]*$/i.test(raw) ? raw : 'bookings';
}

function resolveSupabaseConfig(): ResolvedSupabaseConfig | null {
  const url = resolveSupabaseUrl();
  if (!url) return null;

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  const publishableKey =
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.SUPABASE_API_KEY?.trim() || '';

  if (serviceKey) {
    return {
      url,
      apiKey: serviceKey,
      isServiceKey: true,
      table: resolveSupabaseTable(),
    };
  }
  if (publishableKey) {
    return {
      url,
      apiKey: publishableKey,
      isServiceKey: false,
      table: resolveSupabaseTable(),
    };
  }
  return null;
}

function buildSupabaseHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: apiKey,
    'Content-Type': 'application/json',
    Prefer: 'return=minimal',
  };
  // Legacy Supabase JWT keys use Authorization Bearer; sb_publishable_ / sb_secret_ keys authenticate via apikey.
  if (apiKey.split('.').length === 3) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

function toSupabaseBookingRow(booking: BookingRecord) {
  return {
    id: booking.id,
    customer_id: booking.customerId,
    customer_name: booking.customerName,
    customer_phone: booking.customerPhone,
    customer_email: booking.customerEmail,
    service_id: booking.serviceId,
    service_name: booking.serviceName,
    service_duration_minutes: booking.serviceDurationMinutes,
    price: booking.price,
    currency_symbol: booking.currencySymbol,
    appointment_date: booking.date,
    appointment_time: booking.time,
    notes: booking.notes,
    status: booking.status,
    cancellation_reason: booking.cancellationReason || null,
    reschedule_request: booking.rescheduleRequest || null,
    admin_notes: booking.adminNotes || null,
    created_at: booking.createdAt,
    updated_at: booking.updatedAt,
  };
}

export function getSupabaseConfigStatus() {
  const config = resolveSupabaseConfig();
  return {
    configured: Boolean(config),
    canUpdate: Boolean(config?.isServiceKey),
  };
}

export async function syncBookingToSupabase(
  booking: BookingRecord,
  mode: 'insert' | 'update'
): Promise<SupabaseSyncResult> {
  const config = resolveSupabaseConfig();
  if (!config) {
    return {
      status: 'not_configured',
      detail: 'Supabase environment variables are not configured.',
    };
  }

  // Publishable keys are intentionally insert-only under RLS so customer records stay private.
  if (mode === 'update' && !config.isServiceKey) {
    return {
      status: 'skipped',
      detail: 'Skipped remote update because only a publishable key is configured.',
    };
  }

  const endpoint =
    mode === 'insert'
      ? `${config.url}/rest/v1/${encodeURIComponent(config.table)}`
      : `${config.url}/rest/v1/${encodeURIComponent(config.table)}?id=eq.${encodeURIComponent(booking.id)}`;

  const payload =
    mode === 'insert'
      ? toSupabaseBookingRow(booking)
      : {
          appointment_date: booking.date,
          appointment_time: booking.time,
          status: booking.status,
          cancellation_reason: booking.cancellationReason || null,
          reschedule_request: booking.rescheduleRequest || null,
          admin_notes: booking.adminNotes || null,
          updated_at: booking.updatedAt,
        };

  try {
    const response = await fetch(endpoint, {
      method: mode === 'insert' ? 'POST' : 'PATCH',
      headers: buildSupabaseHeaders(config.apiKey),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(6000),
    });

    if (!response.ok) {
      console.error(`[supabase] booking ${mode} failed: HTTP ${response.status}`);
      return {
        status: 'failed',
        detail: `Supabase returned HTTP ${response.status}.`,
      };
    }

    return {
      status: 'synced',
      detail: mode === 'insert' ? 'Saved booking to Supabase.' : 'Updated booking in Supabase.',
    };
  } catch {
    console.error(`[supabase] booking ${mode} request failed`);
    return {
      status: 'failed',
      detail: 'Unable to reach Supabase right now.',
    };
  }
}
