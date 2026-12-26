import type { BookingRecord, BusinessProfile, NotificationLog } from '../src/types.ts';
import { formatTimeLabel } from './validation.ts';
import { generateEntityId } from './store.ts';

type NotificationEvent = NotificationLog['event'];

export function getNotificationConfigStatus() {
  const emailConfigured = Boolean(process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim());
  const whatsappConfigured = Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
  );
  return { emailConfigured, whatsappConfigured };
}

function buildEventCopy(event: NotificationEvent, booking: BookingRecord, profile: BusinessProfile) {
  const timeLabel = formatTimeLabel(booking.time);
  const priceLabel = `${booking.currencySymbol}${booking.price.toFixed(2)}`;
  const subjects: Record<NotificationEvent, string> = {
    booking_created: `Appointment request received — ${booking.id}`,
    booking_confirmed: `Appointment confirmed — ${booking.id}`,
    booking_rejected: `Appointment update — ${booking.id}`,
    booking_cancelled: `Appointment cancelled — ${booking.id}`,
    reschedule_requested: `Reschedule request received — ${booking.id}`,
    reschedule_approved: `Appointment rescheduled — ${booking.id}`,
    reminder: `Reminder: upcoming visit on ${booking.date} — ${profile.name}`,
  };

  const lines = [
    `Hello ${booking.customerName},`,
    '',
    subjects[event],
    `Business: ${profile.name}`,
    `Service: ${booking.serviceName} (${booking.serviceDurationMinutes} min)`,
    `Date: ${booking.date}`,
    `Time: ${timeLabel}`,
    `Amount: ${priceLabel}`,
    `Booking ID: ${booking.id}`,
    `Status: ${booking.status.replace(/_/g, ' ')}`,
  ];

  if (booking.rescheduleRequest && event === 'reschedule_requested') {
    lines.push(
      `Requested new slot: ${booking.rescheduleRequest.requestedDate} at ${formatTimeLabel(booking.rescheduleRequest.requestedTime)}`
    );
  }

  lines.push('', profile.cancellationPolicy);

  return {
    subject: `${profile.name}: ${subjects[event]}`,
    text: lines.join('\n'),
  };
}

async function sendEmailReal(
  to: string,
  subject: string,
  text: string
): Promise<{ status: 'sent' | 'failed' | 'not_configured'; detail: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (!apiKey || !from) {
    return {
      status: 'not_configured',
      detail: 'Email delivery requires RESEND_API_KEY and EMAIL_FROM in server environment variables.',
    };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        text,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      return {
        status: 'failed',
        detail: `Provider rejected request (HTTP ${response.status})${errorText ? `: ${errorText.slice(0, 140)}` : ''}`,
      };
    }

    const payload = (await response.json().catch(() => ({}))) as { id?: string };
    return {
      status: 'sent',
      detail: payload.id ? `Accepted by email provider (ID: ${payload.id})` : 'Accepted by email provider.',
    };
  } catch (err) {
    return {
      status: 'failed',
      detail: err instanceof Error ? err.message : 'Network error sending email.',
    };
  }
}

async function sendWhatsAppReal(
  phoneRaw: string,
  text: string
): Promise<{ status: 'sent' | 'failed' | 'not_configured'; detail: string }> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const graphVersion = process.env.WHATSAPP_GRAPH_VERSION?.trim() || 'v20.0';

  if (!accessToken || !phoneNumberId) {
    return {
      status: 'not_configured',
      detail:
        'WhatsApp Cloud API requires WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in server environment variables.',
    };
  }

  const recipient = phoneRaw.replace(/[^\d]/g, '');
  if (recipient.length < 7) {
    return { status: 'failed', detail: 'Invalid recipient phone number for WhatsApp delivery.' };
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/${encodeURIComponent(graphVersion)}/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: recipient,
          type: 'text',
          text: { body: text },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      return {
        status: 'failed',
        detail: `WhatsApp API error (HTTP ${response.status})${errorText ? `: ${errorText.slice(0, 140)}` : ''}`,
      };
    }

    const payload = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
    };
    const msgId = payload.messages?.[0]?.id;
    return {
      status: 'sent',
      detail: msgId ? `Accepted by WhatsApp API (ID: ${msgId})` : 'Accepted by WhatsApp API.',
    };
  } catch (err) {
    return {
      status: 'failed',
      detail: err instanceof Error ? err.message : 'Network error calling WhatsApp API.',
    };
  }
}

export async function dispatchBookingNotifications(
  event: NotificationEvent,
  booking: BookingRecord,
  profile: BusinessProfile
): Promise<NotificationLog[]> {
  const { subject, text } = buildEventCopy(event, booking, profile);
  const createdAt = new Date().toISOString();

  const [emailResult, whatsappResult] = await Promise.all([
    sendEmailReal(booking.customerEmail, subject, text),
    sendWhatsAppReal(booking.customerPhone, text),
  ]);

  return [
    {
      id: generateEntityId('ntf'),
      bookingId: booking.id,
      channel: 'email',
      event,
      recipient: booking.customerEmail,
      status: emailResult.status,
      detail: emailResult.detail,
      createdAt,
    },
    {
      id: generateEntityId('ntf'),
      bookingId: booking.id,
      channel: 'whatsapp',
      event,
      recipient: booking.customerPhone,
      status: whatsappResult.status,
      detail: whatsappResult.detail,
      createdAt,
    },
  ];
}
