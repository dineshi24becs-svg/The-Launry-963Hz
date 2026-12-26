import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { StudioImage } from '../components/StudioImage.tsx';
import { apiRequest, formatServicePrice } from '../lib/api.ts';
import type { ServiceItem } from '../types.ts';

export function ServiceDetailPage({ slug }: { slug: string }) {
  const { site, navigate } = useApp();
  const [service, setService] = useState<ServiceItem | null>(null);
  const [related, setRelated] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiRequest<{ service: ServiceItem; related: ServiceItem[] }>(`/api/services/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!active) return;
        setService(res.service);
        setRelated(res.related);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Service not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const symbol = site?.profile.currencySymbol || '$';

  if (loading) {
    return (
      <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-16">
        <div className="h-96 bg-[#E4ECF3] dark:bg-[#15212E] rounded-sm" />
      </div>
    );
  }

  if (error || !service) {
    return (
      <div className="max-w-[640px] mx-auto px-5 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold">Service not found</h1>
        <p className="text-sm text-[#475569] dark:text-[#94A3B8]">{error}</p>
        <button
          type="button"
          onClick={() => navigate('/services')}
          className="px-5 py-2.5 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer"
        >
          Back to Services
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-12 md:py-16 space-y-16">
      <button
        type="button"
        onClick={() => navigate('/services')}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] cursor-pointer"
      >
        <ArrowLeft size={14} />
        <span>All Services</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        <div className="lg:col-span-7 space-y-8">
          <StudioImage src={service.imageUrl} alt={service.name} aspectClass="aspect-[4/3]" className="rounded-sm" />

          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold">Service overview</h2>
            <p className="text-[15px] leading-[1.72] text-[#334155] dark:text-[#CBD5E1]">{service.description}</p>
          </div>

          {service.includedSteps.length > 0 && (
            <div className="border-t border-[#DCE4ED] dark:border-[#1F2E3D] pt-8 space-y-4">
              <h2 className="font-display text-2xl font-semibold">What is included</h2>
              <ul className="space-y-3">
                {service.includedSteps.map((step) => (
                  <li key={step} className="flex items-start gap-3 text-sm text-[#334155] dark:text-[#CBD5E1]">
                    <Check size={15} className="mt-0.5 shrink-0 text-[#0F4C81] dark:text-[#60A5FA]" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {service.preparationNotes && (
            <div className="border-t border-[#DCE4ED] dark:border-[#1F2E3D] pt-8 space-y-2">
              <h2 className="font-sans text-sm font-semibold">Preparation guidance</h2>
              <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8]">{service.preparationNotes}</p>
            </div>
          )}
        </div>

        <aside className="lg:col-span-5 lg:sticky lg:top-24 border border-[#DCE4ED] dark:border-[#1F2E3D] rounded-sm p-7 bg-[#F0F4F8] dark:bg-[#111A24] space-y-6">
          <div className="space-y-2">
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{service.category}</p>
            <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
              {service.name}
            </h1>
            <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8]">{service.shortDescription}</p>
          </div>

          <div className="py-5 border-y border-[#D1DCE7] dark:border-[#1F2E3D] space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[#475569] dark:text-[#94A3B8]">Service fee</span>
              <span className="font-mono text-lg font-medium tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
                {formatServicePrice(service.price, symbol, service.priceUnit)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[#475569] dark:text-[#94A3B8]">
                <Clock size={14} />
                <span>Estimated duration</span>
              </span>
              <span className="font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
                {service.durationMinutes} min
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate(`/book?service=${encodeURIComponent(service.id)}`)}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] hover:bg-[#0B3A63] dark:bg-[#FFFFFF] dark:text-[#0F172A] dark:hover:bg-white transition-colors cursor-pointer"
          >
            <span>Book This Service</span>
            <ArrowRight size={15} />
          </button>

          {site?.profile.cancellationPolicy && (
            <p className="text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
              {site.profile.cancellationPolicy}
            </p>
          )}
        </aside>
      </div>

      {related.length > 0 && (
        <section className="border-t border-[#DCE4ED] dark:border-[#1F2E3D] pt-14">
          <h2 className="font-display text-2xl font-semibold mb-8">More laundry services</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {related.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(`/services/${item.slug}`)}
                className="text-left group cursor-pointer space-y-3"
              >
                <StudioImage src={item.imageUrl} alt={item.name} aspectClass="aspect-[4/3]" className="rounded-sm" />
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-xl font-semibold group-hover:text-[#0F4C81] dark:group-hover:text-[#60A5FA]">
                    {item.name}
                  </span>
                  <span className="font-mono text-xs tabular-nums shrink-0">
                    {formatServicePrice(item.price, symbol, item.priceUnit)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
