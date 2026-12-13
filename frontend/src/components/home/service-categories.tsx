import Link from 'next/link';
import type React from 'react';
import { Reveal } from './motion';

const services = [
  {
    title: 'Hotels',
    short: 'STAY',
    description: 'Find trusted stays and premium places to rest after every journey.',
    href: '/hotels',
    color: '#a07a00',
    icon: 'hotels' as const,
    accent: 'from-[#fff1d6] to-[#fffaf0]',
  },
  {
    title: 'Tour Guides',
    short: 'GUIDE',
    description: 'Meet experienced local guides for authentic and memorable trips.',
    href: '/tour-guides',
    color: '#0f8a5f',
    icon: 'guides' as const,
    accent: 'from-[#e7f7ef] to-[#f4fff9]',
  },
  {
    title: 'Rentals',
    short: 'RIDE',
    description: 'Book reliable vehicles and self-drive options for your travel plans.',
    href: '/rentals',
    color: '#6d3fd1',
    icon: 'rentals' as const,
    accent: 'from-[#efe5ff] to-[#f6f0ff]',
  },
  {
    title: 'Taxis',
    short: 'MOVE',
    description: 'Get quick, easy transport whenever you need to travel around.',
    href: '/taxis',
    color: '#0b7fa8',
    icon: 'taxis' as const,
    accent: 'from-[#dff6ff] to-[#f1fbff]',
  },
];

type ServiceIconName = (typeof services)[number]['icon'];

function ServiceIcon({ name }: { name: ServiceIconName }) {
  const paths: Record<ServiceIconName, React.ReactNode> = {
    hotels: (
      <>
        <path d="M3 19V6M21 19v-6a3 3 0 0 0-3-3h-7v6" />
        <path d="M3 16h18" />
        <circle cx="7" cy="11.5" r="2" />
      </>
    ),
    guides: (
      <>
        <circle cx="12" cy="7" r="3" />
        <path d="M6 20v-1.5A4.5 4.5 0 0 1 10.5 14h3a4.5 4.5 0 0 1 4.5 4.5V20" />
        <path d="M18 4v5M18 4l3 1.2L18 6.4" />
      </>
    ),
    rentals: (
      <>
        <path d="m4 14 1.8-5.1A2 2 0 0 1 7.7 7.5h8.6a2 2 0 0 1 1.9 1.4L20 14v4h-2v-2H6v2H4z" />
        <path d="M4.5 13.5h15M7 11h.01M17 11h.01" />
      </>
    ),
    taxis: (
      <>
        <path d="M9 4h6l1 3.5" />
        <path d="m4 15 1.8-5.1A2 2 0 0 1 7.7 8.5h8.6a2 2 0 0 1 1.9 1.4L20 15v4h-2v-2H6v2H4z" />
        <path d="M4.5 14.5h15M7.5 12h.01M16.5 12h.01" />
      </>
    ),
  };

  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export default function ServiceCategories() {
  return (
    <section className="relative overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(201,162,39,0.12),transparent_22%),linear-gradient(180deg,#f8f9ff_0%,#eef3ff_100%)] py-24">
      <div className="absolute inset-x-0 top-0 h-40 bg-[radial-gradient(circle_at_center,_rgba(0,50,120,0.08),transparent_60%)]" />

      <div className="relative mx-auto max-w-[1200px] px-6 lg:px-8">
        <Reveal className="mx-auto mb-12 max-w-3xl text-center">
          <span className="mb-4 inline-flex items-center rounded-full border border-[#c9a227]/30 bg-[#fffaf0] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.26em] text-[#745400]">
            Featured Services
          </span>
          <h2 className="text-3xl font-black tracking-tight text-[#041b3c] sm:text-4xl lg:text-5xl">
            Everything travelers and providers need in one place
          </h2>
          <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
            From unforgettable stays to trusted local experiences, Evolanka brings travelers, hotels, guides, and service
            providers together on one modern platform.
          </p>
        </Reveal>

        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {services.map((service, index) => (
            <Reveal key={service.title} delay={index * 90} from="scale">
              <Link
                href={service.href}
                style={{ '--service-color': service.color } as React.CSSProperties}
                className="group relative flex h-full flex-col overflow-hidden rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-[0_18px_40px_rgba(15,23,42,0.07)] outline-none transition-all duration-500 hover:-translate-y-2 hover:border-[color-mix(in_srgb,var(--service-color)_35%,white)] hover:shadow-[0_28px_60px_rgba(0,44,94,0.14)] focus-visible:ring-4 focus-visible:ring-[#c9a227]/50"
              >
                <div
                  className={`pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-gradient-to-br ${service.accent} opacity-70 blur-2xl transition-opacity duration-500 group-hover:opacity-100`}
                />

                <div className="relative flex items-start justify-between">
                  <div
                    className={`flex h-14 w-14 items-center justify-center rounded-2xl border border-white bg-gradient-to-br ${service.accent} text-[var(--service-color)] shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_10px_22px_rgba(15,23,42,0.08)] transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110`}
                  >
                    <ServiceIcon name={service.icon} />
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-300 transition-colors duration-300 group-hover:text-[var(--service-color)]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>

                <p className="relative mt-6 text-[10px] font-black uppercase tracking-[0.28em] text-[var(--service-color)]">{service.short}</p>
                <h3 className="relative mt-1.5 text-xl font-black tracking-[-0.02em] text-[#041b3c]">{service.title}</h3>
                <p className="relative mt-2 flex-1 text-sm leading-6 text-slate-600">{service.description}</p>

                <div className="relative mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-sm font-bold text-[#041b3c]">Explore</span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-[#041b3c] transition-all duration-300 group-hover:border-transparent group-hover:bg-[var(--service-color)] group-hover:text-white">
                    <svg viewBox="0 0 24 24" className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </span>
                </div>

                <span className="absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 bg-[var(--service-color)] transition-transform duration-500 group-hover:scale-x-100" />
              </Link>
            </Reveal>
          ))}
        </div>

        <Reveal
          from="scale"
          className="mt-12 overflow-hidden rounded-[30px] border border-[#dfe7ff] bg-[#041b3c] p-6 shadow-[0_24px_60px_rgba(4,27,60,0.18)] sm:p-8 lg:p-10"
        >
          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.28em] text-[#ffd977]">For service providers</p>
              <h3 className="text-2xl font-black text-white sm:text-3xl">Grow your business with Evolanka</h3>
              <p className="mt-4 text-base leading-relaxed text-slate-200">
                Hotels, tour guides, transport services, and local businesses can join our platform to reach travelers who are
                actively looking for trusted experiences across Sri Lanka.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
              <Link
                href="/provider/main-page/home"
                className="inline-flex items-center justify-center rounded-xl bg-[#c9a227] px-6 py-3 text-sm font-bold text-[#001a43] shadow-[0_12px_28px_rgba(201,162,39,0.3)] transition-transform duration-300 hover:-translate-y-0.5"
              >
                Join as Provider
              </Link>
              <Link
                href="/provider/login"
                className="inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/5 px-6 py-3 text-sm font-bold text-white transition-colors duration-300 hover:bg-white/10"
              >
                Provider Login
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
