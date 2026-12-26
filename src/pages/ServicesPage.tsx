import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { StudioImage } from '../components/StudioImage.tsx';
import { formatServicePrice } from '../lib/api.ts';

export function ServicesPage() {
  const { site, navigate } = useApp();
  const [category, setCategory] = useState<string>('All');
  const [query, setQuery] = useState('');

  const services = site?.services ?? [];
  const symbol = site?.profile.currencySymbol || '$';

  const categories = useMemo(() => {
    const unique = Array.from(new Set(services.map((s) => s.category)));
    return ['All', ...unique];
  }, [services]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter((service) => {
      const catMatch = category === 'All' || service.category === category;
      const queryMatch =
        !q ||
        service.name.toLowerCase().includes(q) ||
        service.description.toLowerCase().includes(q) ||
        service.category.toLowerCase().includes(q);
      return catMatch && queryMatch;
    });
  }, [services, category, query]);

  if (!site) return null;

  return (
    <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-14 md:py-20">
      <div className="max-w-2xl space-y-3 mb-10">
        <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Services &amp; Pricing</p>
        <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
          Laundry &amp; dry cleaning services.
        </h1>
        <p className="text-[15px] leading-relaxed text-[#475569] dark:text-[#94A3B8]">
          Book a convenient drop-off or pickup slot in Vidyagiri, Bagalkot. Exact rates are confirmed on garment count or weight in-store until published by the shop owner.
        </p>
      </div>

      {/* Interactive Filter Controls & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-8 mb-10 border-b border-[#DCE4ED] dark:border-[#1F2E3D]">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F0F4F8] dark:bg-[#121C27] rounded-sm">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-2 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-[#F8FAFC] dark:bg-[#1D2E3E] text-[#0F172A] dark:text-[#F1F5F9] shadow-xs'
                  : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <label className="relative w-full md:w-72">
          <span className="sr-only">Search services</span>
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8]"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search laundry services..."
            className="w-full pl-9 pr-4 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#8E8C84]"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="py-20 text-center space-y-3 border border-[#DCE4ED] dark:border-[#1F2E3D] rounded-sm">
          <p className="text-base font-medium">No services match your current filter.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setQuery('');
            }}
            className="text-sm text-[#0F4C81] dark:text-[#60A5FA] underline underline-offset-4 cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-12">
          {filtered.map((service) => (
            <article key={service.id} className="group flex flex-col border-b border-[#DCE4ED] dark:border-[#1F2E3D] pb-7">
              <button
                type="button"
                onClick={() => navigate(`/services/${service.slug}`)}
                className="block w-full text-left cursor-pointer mb-4 rounded-sm overflow-hidden"
              >
                <StudioImage
                  src={service.imageUrl}
                  alt={service.name}
                  aspectClass="aspect-[4/3]"
                  className="group-hover:[&_img]:scale-[1.03]"
                />
              </button>

              <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8] mb-1.5">
                <span>{service.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{service.durationMinutes} min</span>
              </div>

              <div className="flex items-baseline justify-between gap-3">
                <button
                  type="button"
                  onClick={() => navigate(`/services/${service.slug}`)}
                  className="text-left cursor-pointer"
                >
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9] group-hover:text-[#0F4C81] dark:group-hover:text-[#60A5FA] transition-colors">
                    {service.name}
                  </h2>
                </button>
                <span className="font-mono text-sm font-medium tabular-nums shrink-0 text-[#0F172A] dark:text-[#F1F5F9]">
                  {formatServicePrice(service.price, symbol, service.priceUnit)}
                </span>
              </div>

              <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] mt-2 mb-5">
                {service.shortDescription}
              </p>

              <div className="mt-auto flex items-center gap-4">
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
                  className="text-xs font-medium text-[#334155] dark:text-[#CBD5E1] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Details
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
