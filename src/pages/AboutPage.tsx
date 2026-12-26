import { ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { StudioImage } from '../components/StudioImage.tsx';
import { formatTime12h } from '../lib/api.ts';

export function AboutPage() {
  const { site, navigate } = useApp();
  if (!site) return null;

  const { profile, gallery, hours, holidays } = site;

  return (
    <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-14 md:py-20 space-y-20">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
          <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">About {profile.name}</p>
          <h1
            className="font-display text-4xl md:text-5xl font-semibold tracking-tight leading-[1.08] text-[#0F172A] dark:text-[#F1F5F9]"
            style={{ textWrap: 'balance' }}
          >
            Designed for calm, unhurried appointments.
          </h1>
          <p className="text-[15px] leading-[1.72] text-[#334155] dark:text-[#CBD5E1]">
            {profile.aboutStory}
          </p>
          <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8]">
            {profile.cancellationPolicy}
          </p>
          <div className="pt-2 flex flex-wrap gap-4">
            <button
              type="button"
              onClick={() => navigate('/book')}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] hover:bg-[#0B3A63] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer whitespace-nowrap"
            >
              <span>Reserve a Session</span>
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              onClick={() => navigate('/services')}
              className="inline-flex items-center px-5 py-3 text-sm font-medium rounded-sm border border-[#C6D3E1] dark:border-[#2A3E52] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F0F4F8] dark:hover:bg-[#181C1A] cursor-pointer whitespace-nowrap"
            >
              Explore Services
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <StudioImage
            src="/src/assets/images/laundry_linens_pickup_1798264471095.jpg"
            alt={`${profile.name} pickup counter and fresh linens`}
            aspectClass="aspect-[4/3] lg:h-full"
            className="rounded-sm"
          />
        </div>
      </section>

      <section className="border-t border-[#DCE4ED] dark:border-[#1F2E3D] pt-16">
        <h2 className="font-display text-3xl font-semibold tracking-tight mb-10">Shop standards</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {profile.whyChooseUs.map((item, idx) => (
            <div key={item.title} className="space-y-2 border-t border-[#C6D3E1] dark:border-[#253647] pt-4">
              <span className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">0{idx + 1}.</span>
              <h3 className="font-sans text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{item.title}</h3>
              <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8]">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {gallery.length > 0 && (
        <section className="border-t border-[#DCE4ED] dark:border-[#1F2E3D] pt-16">
          <div className="mb-10 space-y-2">
            <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Studio Gallery</p>
            <h2 className="font-display text-3xl font-semibold tracking-tight">Inside our rooms &amp; spaces.</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {gallery.map((item) => (
              <figure key={item.id} className="space-y-2.5">
                <StudioImage src={item.imageUrl} alt={item.title} aspectClass="aspect-[4/3]" className="rounded-sm" />
                <figcaption>
                  <p className="text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9]">{item.title}</p>
                  {item.caption && (
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">{item.caption}</p>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <section className="border-t border-[#DCE4ED] dark:border-[#1F2E3D] pt-16 grid grid-cols-1 md:grid-cols-2 gap-10">
        <div>
          <h2 className="font-display text-2xl font-semibold mb-4">Weekly Opening Hours</h2>
          <div className="divide-y divide-[#E4ECF3] dark:divide-[#1F2E3D] border-y border-[#E4ECF3] dark:border-[#1F2E3D]">
            {hours.map((day) => (
              <div key={day.day} className="py-3 flex items-center justify-between text-sm">
                <span>{day.label}</span>
                <span className="font-mono text-xs tabular-nums text-[#475569] dark:text-[#94A3B8]">
                  {day.isOpen ? `${formatTime12h(day.openTime)} – ${formatTime12h(day.closeTime)}` : 'Weekly holiday'}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="font-display text-2xl font-semibold mb-4">Scheduled Closures</h2>
          {holidays.length > 0 ? (
            <div className="divide-y divide-[#E4ECF3] dark:divide-[#1F2E3D] border-y border-[#E4ECF3] dark:border-[#1F2E3D]">
              {holidays.map((h) => (
                <div key={h.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <span className="text-[#0F172A] dark:text-[#F1F5F9]">{h.reason}</span>
                  <span className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8] shrink-0">{h.date}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#475569] dark:text-[#94A3B8]">No upcoming holiday closures scheduled.</p>
          )}
        </div>
      </section>
    </div>
  );
}
