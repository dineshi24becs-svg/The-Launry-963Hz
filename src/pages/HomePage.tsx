import { ArrowRight, MapPin, MessageCircle, Moon, Phone, Star, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { StudioImage } from '../components/StudioImage.tsx';
import { buildMapsHref, buildWhatsAppHref, formatServicePrice, formatTime12h } from '../lib/api.ts';

const HERO_IMAGE = '/src/assets/images/laundry_hero_storefront_1798264465142.jpg';

export function HomePage() {
  const { site, siteLoading, siteError, navigate, theme, toggleTheme, refreshSite } = useApp();

  if (siteLoading && !site) {
    return (
      <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-20 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-4">
            <div className="h-4 w-32 bg-[#E4ECF3] dark:bg-[#1B2A38] rounded-sm" />
            <div className="h-14 w-full bg-[#E4ECF3] dark:bg-[#1B2A38] rounded-sm" />
            <div className="h-20 w-5/6 bg-[#E4ECF3] dark:bg-[#1B2A38] rounded-sm" />
          </div>
          <div className="lg:col-span-7 aspect-[16/9] bg-[#E4ECF3] dark:bg-[#1B2A38] rounded-sm" />
        </div>
      </div>
    );
  }

  if (siteError || !site) {
    return (
      <div className="max-w-[700px] mx-auto px-5 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold">Unable to load studio details</h1>
        <p className="text-sm text-[#475569] dark:text-[#94A3B8]">{siteError || 'Please try again in a moment.'}</p>
        <button
          type="button"
          onClick={() => void refreshSite()}
          className="px-5 py-2.5 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const { profile, services, hours, holidays, gallery, reviews } = site;
  const featuredServices = services.filter((s) => s.featured).slice(0, 4);
  const displayServices = featuredServices.length > 0 ? featuredServices : services.slice(0, 4);
  const openDays = hours.filter((h) => h.isOpen);
  const closedDays = hours.filter((h) => !h.isOpen);

  const mapsHref = buildMapsHref(profile);
  const whatsappHref = profile.whatsapp
    ? buildWhatsAppHref(profile.whatsapp, `Hello ${profile.name}, I would like to book an appointment.`)
    : null;

  const avgRating =
    reviews.length > 0 ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1) : null;

  return (
    <div>
      {/* Hero Split Section */}
      <section className="max-w-[1200px] mx-auto px-5 md:px-8 pt-10 md:pt-14 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between py-2 lg:py-4">
            <div className="space-y-6">
              <p className="text-xs font-medium tracking-[0.04em] text-[#475569] dark:text-[#94A3B8]">
                {profile.category}
                {profile.city && !profile.city.startsWith('Set ') ? ` · ${profile.city}` : ''}
              </p>

              <h1
                className="font-display font-semibold tracking-tight leading-[1.06] text-[#0F172A] dark:text-[#F1F5F9]"
                style={{ fontSize: 'clamp(2.5rem, 4.4vw, 3.85rem)', textWrap: 'balance' }}
              >
                {profile.heroHeadline}
              </h1>

              <p className="text-[15px] md:text-base leading-[1.68] text-[#334155] dark:text-[#CBD5E1] max-w-[46ch]">
                {profile.heroSubheadline}
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigate('/book')}
                  className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] hover:bg-[#0B3A63] dark:bg-[#FFFFFF] dark:text-[#0F172A] dark:hover:bg-[#FFFFFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Book Appointment</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/services')}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] border-b border-[#0F172A]/30 dark:border-[#F1F5F9]/30 hover:border-[#0F172A] dark:hover:border-[#F1F5F9] pb-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Explore Services</span>
                </button>
              </div>
            </div>

            <div className="pt-10 mt-8 border-t border-[#DCE4ED] dark:border-[#1F2E3D] flex flex-wrap items-center justify-between gap-4 text-xs text-[#64748B] dark:text-[#94A3B8]">
              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="inline-flex items-center gap-1.5 hover:text-[#0F172A] dark:hover:text-[#F1F5F9] cursor-pointer"
              >
                <MapPin size={13} />
                <span>{openDays.length > 0 ? `Open ${openDays.length} days weekly` : 'View hours & location'}</span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-1.5 hover:text-[#0F172A] dark:hover:text-[#F1F5F9] cursor-pointer whitespace-nowrap"
              >
                {theme === 'light' ? <Moon size={13} /> : <Sun size={13} />}
                <span>{theme === 'light' ? 'Dark theme' : 'Light theme'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <StudioImage
              src={HERO_IMAGE}
              alt={`${profile.name} studio interior`}
              aspectClass="aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[460px]"
              className="rounded-sm"
            />
          </div>
        </div>

        {/* Full-width Shop Overview Strip */}
        <div className="mt-10 pt-8 pb-8 border-y border-[#DCE4ED] dark:border-[#1F2E3D] grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8">
          <div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-1">Services Offered</p>
            <p className="font-mono text-xl font-medium tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
              {services.length} services
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-1">Daily Hours</p>
            <p className="font-mono text-xl font-medium tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
              8 AM – 8 PM
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-1">Open Days</p>
            <p className="font-mono text-xl font-medium tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
              {openDays.length} days / week
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-1">Customer Reviews</p>
            <p className="font-mono text-xl font-medium tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
              {avgRating ? `${avgRating} / 5 (${reviews.length})` : 'Accepting first'}
            </p>
          </div>
        </div>
      </section>

      {/* Featured Services */}
      <section className="max-w-[1200px] mx-auto px-5 md:px-8 py-16 md:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div className="space-y-2 max-w-xl">
            <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Service Menu</p>
            <h2
              className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]"
              style={{ textWrap: 'balance' }}
            >
              Everyday laundry, steam pressing &amp; dry cleaning care.
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/services')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F4C81] dark:text-[#60A5FA] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>View all {services.length} services</span>
            <ArrowRight size={14} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-12">
          {displayServices.map((service) => (
            <article
              key={service.id}
              className="group flex flex-col border-b border-[#DCE4ED] dark:border-[#1F2E3D] pb-8"
            >
              <button
                type="button"
                onClick={() => navigate(`/services/${service.slug}`)}
                className="block w-full text-left cursor-pointer overflow-hidden rounded-sm mb-5"
              >
                <StudioImage
                  src={service.imageUrl}
                  alt={service.name}
                  aspectClass="aspect-[4/3]"
                  className="group-hover:[&_img]:scale-[1.03]"
                />
              </button>

              <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8] mb-2">
                <span>{service.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{service.durationMinutes} min</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
                  {formatServicePrice(service.price, profile.currencySymbol, service.priceUnit)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => navigate(`/services/${service.slug}`)}
                className="text-left cursor-pointer"
              >
                <h3 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9] group-hover:text-[#0F4C81] dark:group-hover:text-[#60A5FA] transition-colors">
                  {service.name}
                </h3>
              </button>

              <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] mt-2 mb-5 max-w-[54ch]">
                {service.shortDescription}
              </p>

              <div className="mt-auto flex items-center gap-5">
                <button
                  type="button"
                  onClick={() => navigate(`/book?service=${encodeURIComponent(service.id)}`)}
                  className="px-4 py-2 text-xs font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] hover:bg-[#0B3A63] dark:bg-[#FFFFFF] dark:text-[#0F172A] dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Book Now
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/services/${service.slug}`)}
                  className="text-xs font-medium text-[#334155] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  View details
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="border-y border-[#DCE4ED] dark:border-[#1F2E3D] bg-[#F0F4F8] dark:bg-[#0F1720]">
        <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-16 md:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-4 space-y-4">
              <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Why Guests Choose Us</p>
              <h2
                className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]"
                style={{ textWrap: 'balance' }}
              >
                Thoughtful scheduling from first click to final finish.
              </h2>
              <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                {profile.description}
              </p>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-10">
              {profile.whyChooseUs.map((item, idx) => (
                <div key={item.title} className="border-t border-[#C6D3E1] dark:border-[#253647] pt-5 space-y-2">
                  <span className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                    0{idx + 1}.
                  </span>
                  <h3 className="font-sans text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Studio Gallery */}
      {gallery.length > 0 && (
        <section className="max-w-[1200px] mx-auto px-5 md:px-8 py-16 md:py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Inside Our Shop</p>
              <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
                Clean care for daily wear &amp; fine garments.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/about')}
              className="text-sm font-medium text-[#0F4C81] dark:text-[#60A5FA] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Read our story
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {gallery.slice(0, 5).map((item, idx) => {
              const span =
                idx === 0
                  ? 'md:col-span-7'
                  : idx === 1
                    ? 'md:col-span-5'
                    : 'md:col-span-4';
              const aspect = idx === 0 || idx === 1 ? 'aspect-[16/10]' : 'aspect-[4/3]';
              return (
                <figure key={item.id} className={`${span} group`}>
                  <StudioImage src={item.imageUrl} alt={item.title} aspectClass={aspect} className="rounded-sm" />
                  <figcaption className="mt-2.5 flex items-baseline justify-between gap-3">
                    <span className="text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9]">{item.title}</span>
                    <span className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">{item.category}</span>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </section>
      )}

      {/* Customer Testimonials (Authentic DB-backed, never fabricated) */}
      <section className="border-y border-[#DCE4ED] dark:border-[#1F2E3D] bg-[#F0F4F8] dark:bg-[#0F1720]">
        <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-16 md:py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Customer Reviews</p>
              <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
                Verified guest impressions.
              </h2>
            </div>
            {avgRating && (
              <div className="flex items-center gap-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]">
                <Star size={15} className="fill-current text-[#8A5A00] dark:text-[#E5B85C]" />
                <span className="font-mono font-medium tabular-nums">{avgRating}</span>
                <span className="text-[#64748B] dark:text-[#94A3B8]">({reviews.length} published)</span>
              </div>
            )}
          </div>

          {reviews.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {reviews.slice(0, 6).map((rev) => (
                <blockquote
                  key={rev.id}
                  className="bg-[#F8FAFC] dark:bg-[#121C27] border border-[#DCE4ED] dark:border-[#1F2E3D] p-6 rounded-sm flex flex-col justify-between gap-6"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-1 text-[#8A5A00] dark:text-[#E5B85C]" aria-label={`${rev.rating} out of 5 stars`}>
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} size={13} className="fill-current" />
                      ))}
                    </div>
                    <p className="text-sm leading-relaxed text-[#2D2C28] dark:text-[#DDE1DE]">“{rev.comment}”</p>
                  </div>
                  <footer className="pt-4 border-t border-[#E4ECF3] dark:border-[#1F2E3D] text-xs">
                    <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{rev.authorName}</p>
                    <p className="text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                      {rev.serviceLabel} · {rev.source === 'google_maps' ? 'Google Maps' : 'Verified visit'}
                    </p>
                  </footer>
                </blockquote>
              ))}
            </div>
          ) : (
            <div className="bg-[#F8FAFC] dark:bg-[#121C27] border border-[#DCE4ED] dark:border-[#1F2E3D] p-8 md:p-10 rounded-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <h3 className="font-sans text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  No fabricated reviews displayed
                </h3>
                <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                  Only real reviews submitted after completed appointments or imported from your verified Google Maps profile appear here. Studio administrators can add and approve reviews from the Admin Dashboard.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate('/book')}
                  className="px-4 py-2.5 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer whitespace-nowrap"
                >
                  Book a Visit
                </button>
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 text-sm font-medium rounded-sm border border-[#C6D3E1] dark:border-[#2A3E52] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#E4ECF3] dark:hover:bg-[#1F2522] whitespace-nowrap"
                >
                  Google Maps Profile
                </a>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Location, Opening Hours & Direct Contact */}
      <section className="max-w-[1200px] mx-auto px-5 md:px-8 py-16 md:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Visit Us</p>
              <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
                Location &amp; opening hours.
              </h2>
            </div>

            <div className="space-y-1.5 text-sm text-[#334155] dark:text-[#CBD5E1]">
              <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">{profile.name}</p>
              <p>{profile.address}</p>
              {profile.city && <p>{profile.city}</p>}
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href={mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] hover:bg-[#0B3A63] dark:bg-[#FFFFFF] dark:text-[#0F172A] dark:hover:bg-white whitespace-nowrap"
              >
                <MapPin size={15} />
                <span>Get Directions</span>
              </a>
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-sm border border-[#C6D3E1] dark:border-[#2A3E52] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F0F4F8] dark:hover:bg-[#181C1A] whitespace-nowrap"
                >
                  <MessageCircle size={15} />
                  <span>WhatsApp</span>
                </a>
              )}
              {profile.phone && (
                <a
                  href={`tel:${profile.phone.replace(/[^\d+]/g, '')}`}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-sm border border-[#C6D3E1] dark:border-[#2A3E52] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F0F4F8] dark:hover:bg-[#181C1A] whitespace-nowrap"
                >
                  <Phone size={15} />
                  <span className="font-mono text-xs tabular-nums">{profile.phone}</span>
                </a>
              )}
            </div>

            {!profile.isProfileCustomized && (
              <p className="text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8] border-t border-[#DCE4ED] dark:border-[#1F2E3D] pt-4">
                {profile.verifiedNotice}
              </p>
            )}
          </div>

          <div className="lg:col-span-7 border border-[#DCE4ED] dark:border-[#1F2E3D] rounded-sm p-6 md:p-8 bg-[#F8FAFC] dark:bg-[#111A24]">
            <h3 className="font-sans text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] mb-4">
              Weekly Hours
            </h3>
            <div className="divide-y divide-[#E4ECF3] dark:divide-[#1F2E3D]">
              {hours.map((day) => (
                <div key={day.day} className="py-3 flex items-center justify-between text-sm">
                  <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">{day.label}</span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      day.isOpen
                        ? 'text-[#334155] dark:text-[#CBD5E1]'
                        : 'text-[#9B1C1C] dark:text-[#F28B82]'
                    }`}
                  >
                    {day.isOpen ? `${formatTime12h(day.openTime)} – ${formatTime12h(day.closeTime)}` : 'Closed'}
                  </span>
                </div>
              ))}
            </div>

            {(closedDays.length > 0 || holidays.length > 0) && (
              <div className="mt-5 pt-4 border-t border-[#DCE4ED] dark:border-[#1F2E3D] text-xs text-[#64748B] dark:text-[#94A3B8] space-y-1">
                {holidays.slice(0, 3).map((h) => (
                  <p key={h.id}>
                    Upcoming closure: <span className="font-mono tabular-nums">{h.date}</span> — {h.reason}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
