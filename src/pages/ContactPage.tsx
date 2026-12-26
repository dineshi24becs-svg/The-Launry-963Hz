import { useState, type FormEvent } from 'react';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { apiRequest, buildMapsHref, buildWhatsAppHref, formatTime12h } from '../lib/api.ts';

export function ContactPage() {
  const { site } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (!site) return null;
  const { profile, hours, holidays } = site;
  const mapsHref = buildMapsHref(profile);
  const whatsappHref = profile.whatsapp
    ? buildWhatsAppHref(profile.whatsapp, `Hello ${profile.name}, I have a question regarding your services.`)
    : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest('/api/inquiries', {
        method: 'POST',
        body: { name, email, phone, subject, message },
      });
      setSent(true);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send your message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-14 md:py-20 space-y-16">
      <div className="max-w-2xl space-y-3">
        <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Contact</p>
        <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">Get in touch.</h1>
        <p className="text-[15px] leading-relaxed text-[#475569] dark:text-[#94A3B8]">
          Reach out with scheduling questions, group inquiries, or service guidance.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-5 space-y-8">
          <div className="space-y-4 border-b border-[#DCE4ED] dark:border-[#1F2E3D] pb-8">
            <h2 className="font-sans text-sm font-semibold">Shop Address</h2>
            <p className="text-sm leading-relaxed text-[#334155] dark:text-[#CBD5E1]">
              {profile.name}
              <br />
              {profile.address}
              {profile.city ? (
                <>
                  <br />
                  {profile.city}
                </>
              ) : null}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href={mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A]"
              >
                <MapPin size={14} />
                <span>Open in Google Maps</span>
              </a>
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-sm border border-[#C6D3E1] dark:border-[#2A3E52]"
                >
                  <MessageCircle size={14} />
                  <span>WhatsApp Chat</span>
                </a>
              )}
            </div>
          </div>

          <div className="space-y-3 border-b border-[#DCE4ED] dark:border-[#1F2E3D] pb-8 text-sm">
            <h2 className="font-sans text-sm font-semibold">Direct Channels</h2>
            {profile.phone ? (
              <a
                href={`tel:${profile.phone.replace(/[^\d+]/g, '')}`}
                className="flex items-center gap-2.5 text-[#334155] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
              >
                <Phone size={15} />
                <span className="font-mono text-xs tabular-nums">{profile.phone}</span>
              </a>
            ) : (
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Phone number can be configured in Admin Dashboard.</p>
            )}
            {profile.email ? (
              <a
                href={`mailto:${profile.email}`}
                className="flex items-center gap-2.5 text-[#334155] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
              >
                <Mail size={15} />
                <span>{profile.email}</span>
              </a>
            ) : (
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Email address can be configured in Admin Dashboard.</p>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="font-sans text-sm font-semibold">Opening Hours</h2>
            <div className="divide-y divide-[#E4ECF3] dark:divide-[#1F2E3D]">
              {hours.map((h) => (
                <div key={h.day} className="py-2.5 flex justify-between text-sm">
                  <span>{h.label}</span>
                  <span className="font-mono text-xs tabular-nums text-[#475569] dark:text-[#94A3B8]">
                    {h.isOpen ? `${formatTime12h(h.openTime)} – ${formatTime12h(h.closeTime)}` : 'Closed'}
                  </span>
                </div>
              ))}
            </div>
            {holidays.length > 0 && (
              <div className="pt-3 text-xs text-[#64748B] dark:text-[#94A3B8] space-y-1">
                {holidays.map((hol) => (
                  <p key={hol.id}>
                    Holiday: <span className="font-mono tabular-nums">{hol.date}</span> — {hol.reason}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 border border-[#DCE4ED] dark:border-[#1F2E3D] rounded-sm p-6 md:p-9 bg-[#F0F4F8] dark:bg-[#111A24]">
          <h2 className="font-display text-2xl font-semibold mb-2">Send a message</h2>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] mb-6">
            Messages are saved directly to the studio inbox for prompt follow-up.
          </p>

          {sent ? (
            <div className="p-6 border border-[#C6DFCF] dark:border-[#2A4C38] bg-[#EFF6F1] dark:bg-[#14231A] rounded-sm space-y-3">
              <p className="text-sm font-semibold text-[#1E5631] dark:text-[#7EC699]">Inquiry received</p>
              <p className="text-sm text-[#354E3E] dark:text-[#B9D6C3]">
                Thank you for contacting {profile.name}. Our team has received your note and will respond shortly.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="text-xs font-medium underline underline-offset-4 cursor-pointer"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3.5 text-sm border border-[#E6B8B8] dark:border-[#5C2B2B] bg-[#FDF2F2] dark:bg-[#241515] text-[#9B1C1C] dark:text-[#F28B82] rounded-sm">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium">Full name</span>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#0B1117]"
                  />
                </label>
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium">Email address</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#0B1117]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium">Phone / WhatsApp *</span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Enter your phone / WhatsApp number"
                    className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#0B1117]"
                  />
                </label>
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium">Subject</span>
                  <input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Booking question"
                    className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#0B1117]"
                  />
                </label>
              </div>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Message</span>
                <textarea
                  required
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How can we help?"
                  className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#0B1117] resize-y"
                />
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] hover:bg-[#0B3A63] dark:bg-[#FFFFFF] dark:text-[#0F172A] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
