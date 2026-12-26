import { useState, type ReactNode } from 'react';
import { Menu, Moon, Sun, X, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { buildMapsHref, buildWhatsAppHref, formatTime12h } from '../lib/api.ts';

export function Layout({ children }: { children: ReactNode }) {
  const { site, user, theme, toggleTheme, currentPath, navigate } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const profile = site?.profile;
  const brandName = profile?.name || 'THE LAUNDRY 963Hz';

  const accountHref = user ? (user.role === 'admin' ? '/admin' : '/dashboard') : '/account';
  const accountLabel = user ? (user.role === 'admin' ? 'Admin' : 'Dashboard') : 'Account';

  const navItems = [
    { label: 'Services', path: '/services' },
    { label: 'About', path: '/about' },
    { label: 'Contact', path: '/contact' },
    { label: accountLabel, path: accountHref },
  ];

  const handleNav = (path: string) => {
    setMobileOpen(false);
    navigate(path);
  };

  const whatsappHref = profile?.whatsapp
    ? buildWhatsAppHref(profile.whatsapp, `Hello ${profile.name}, I would like to inquire about an appointment.`)
    : null;
  const mapsHref = profile ? buildMapsHref(profile) : 'https://www.google.com/maps';

  const openDays = site?.hours.filter((h) => h.isOpen) ?? [];
  const closedDays = site?.hours.filter((h) => !h.isOpen) ?? [];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B1117] dark:text-[#F1F5F9] transition-colors duration-200">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-[#DCE4ED] dark:border-[#1F2E3D] bg-[#F8FAFC]/95 dark:bg-[#0B1117]/95 backdrop-blur-sm no-print">
        <div className="max-w-[1200px] mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
          >
            {brandName}
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569] dark:text-[#94A3B8]"
          >
            {navItems.map((item) => {
              const isActive =
                currentPath === item.path ||
                (item.path === '/services' && currentPath.startsWith('/services/'));
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  className={`whitespace-nowrap shrink-0 cursor-pointer pb-0.5 transition-colors border-b ${
                    isActive
                      ? 'text-[#0F172A] dark:text-[#F1F5F9] border-[#0F4C81] dark:border-[#60A5FA]'
                      : 'border-transparent hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:border-[#B6C6D6] dark:hover:border-[#3D4541]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action on desktop, menu trigger on mobile */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('/book')}
              className="hidden md:inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] hover:bg-[#0B3A63] dark:bg-[#FFFFFF] dark:text-[#0F172A] dark:hover:bg-[#FFFFFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Book Appointment
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 text-[#0F172A] dark:text-[#F1F5F9] cursor-pointer"
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-[#DCE4ED] dark:border-[#1F2E3D] bg-[#F8FAFC] dark:bg-[#0B1117] px-5 py-5 space-y-1">
            <button
              type="button"
              onClick={() => handleNav('/')}
              className="block w-full text-left py-3 text-base font-medium border-b border-[#E4ECF3] dark:border-[#1B2A38]"
            >
              Home
            </button>
            {navItems.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className="block w-full text-left py-3 text-base font-medium border-b border-[#E4ECF3] dark:border-[#1B2A38]"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleNav('/book')}
                className="flex-1 py-3 px-4 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A]"
              >
                Book Appointment
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="inline-flex items-center justify-center w-11 h-11 border border-[#D1DCE7] dark:border-[#283B4E] rounded-sm"
              >
                {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Quiet, structured commercial footer */}
      <footer className="border-t border-[#DCE4ED] dark:border-[#1F2E3D] bg-[#F0F4F8] dark:bg-[#0F1720] no-print">
        <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-14 md:py-16">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#D1DCE7] dark:border-[#1F2E3D]">
            <div className="md:col-span-4 space-y-4">
              <div className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
                {brandName}
              </div>
              <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] max-w-xs">
                {profile?.tagline || 'Quiet craft, considered rituals, and unhurried appointments.'}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="inline-flex items-center gap-2 text-xs font-medium text-[#334155] dark:text-[#CBD5E1] border border-[#C6D3E1] dark:border-[#2A3E52] px-3 py-2 rounded-sm hover:bg-[#E9E7E0] dark:hover:bg-[#172533] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
                  <span>{theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}</span>
                </button>
              </div>
            </div>

            <div className="md:col-span-2 space-y-3">
              <h3 className="font-sans text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Navigate</h3>
              <ul className="space-y-2.5 text-sm text-[#475569] dark:text-[#94A3B8]">
                <li>
                  <button type="button" onClick={() => navigate('/')} className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9] cursor-pointer">
                    Home
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/services')} className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9] cursor-pointer">
                    Services
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/about')} className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9] cursor-pointer">
                    About Us
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/book')} className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9] cursor-pointer">
                    Book Appointment
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/contact')} className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9] cursor-pointer">
                    Contact
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h3 className="font-sans text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Opening Hours</h3>
              {openDays.length > 0 ? (
                <div className="space-y-1.5 text-sm text-[#475569] dark:text-[#94A3B8]">
                  {openDays.slice(0, 4).map((h) => (
                    <div key={h.day} className="flex justify-between gap-4">
                      <span>{h.label}</span>
                      <span className="font-mono text-xs tabular-nums">
                        {formatTime12h(h.openTime)} – {formatTime12h(h.closeTime)}
                      </span>
                    </div>
                  ))}
                  {openDays.length > 4 && (
                    <button
                      type="button"
                      onClick={() => navigate('/contact')}
                      className="text-xs text-[#0F4C81] dark:text-[#60A5FA] underline underline-offset-4 pt-1 cursor-pointer"
                    >
                      View full weekly schedule
                    </button>
                  )}
                  {closedDays.length > 0 && (
                    <p className="text-xs text-[#73726B] dark:text-[#94A3B8] pt-1">
                      Closed: {closedDays.map((d) => d.label).join(', ')}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-[#475569] dark:text-[#94A3B8]">Hours configurable in Admin Dashboard.</p>
              )}
            </div>

            <div className="md:col-span-3 space-y-3">
              <h3 className="font-sans text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Location &amp; Contact</h3>
              <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                {profile?.address}
                {profile?.city ? `, ${profile.city}` : ''}
              </p>
              <div className="flex flex-col gap-2 pt-1 text-sm">
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-[#0F4C81] dark:text-[#60A5FA] hover:underline underline-offset-4"
                >
                  <MapPin size={14} />
                  <span>Open in Google Maps</span>
                </a>
                {profile?.phone && (
                  <a
                    href={`tel:${profile.phone.replace(/[^\d+]/g, '')}`}
                    className="inline-flex items-center gap-2 text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
                  >
                    <Phone size={14} />
                    <span className="font-mono text-xs tabular-nums">{profile.phone}</span>
                  </a>
                )}
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
                  >
                    <MessageCircle size={14} />
                    <span>Message on WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#64748B] dark:text-[#94A3B8]">
            <span>
              © {new Date().getFullYear()} {brandName}. All rights reserved.
            </span>
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => navigate('/account')}
                className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9] cursor-pointer"
              >
                Customer Sign In
              </button>
              <button
                type="button"
                onClick={() => navigate(user?.role === 'admin' ? '/admin' : '/account')}
                className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9] cursor-pointer"
              >
                Admin Portal
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
