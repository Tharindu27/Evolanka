'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';

// The layout shared by the provider dashboards (tour guide and rental), modelled on the admin
// dashboard: a sticky top bar, a sidebar that slides in on small screens, and a page header.

export type PortalNavItem<T extends string> = {
  id: T;
  label: string;
  icon: ReactNode;
  badge?: number;
};

type PortalShellProps<T extends string> = {
  // Root class that carries the dashboard's own CSS variables (e.g. "guide-provider-app").
  rootClassName: string;
  portalLabel: string;
  navItems: PortalNavItem<T>[];
  activeId: T;
  onNavigate: (id: T) => void;
  account: { name: string; subtitle: string; imageUrl: string | null };
  notifications: { count: number; message: string; actionLabel?: string; onAction?: () => void };
  topbarTools?: ReactNode;
  sidebarAction?: ReactNode;
  onHelp?: () => void;
  helpLabel?: string;
  page: { eyebrow: string; title: string; description: string; actions?: ReactNode };
  beforeHeader?: ReactNode;
  children: ReactNode;
};

function Avatar({ name, imageUrl, size }: { name: string; imageUrl: string | null; size: number }) {
  if (imageUrl) {
    return (
      <Image
        src={imageUrl}
        alt=""
        width={size}
        height={size}
        unoptimized
        className="shrink-0 rounded-full object-cover object-[50%_15%] ring-2 ring-[#c9a227]/40"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full bg-[#edf2fb] text-xs font-black uppercase text-[#001a43] ring-2 ring-[#c9a227]/40"
      style={{ width: size, height: size }}
    >
      {name.slice(0, 2)}
    </span>
  );
}

export default function ProviderPortalShell<T extends string>({
  rootClassName,
  portalLabel,
  navItems,
  activeId,
  onNavigate,
  account,
  notifications,
  topbarTools,
  sidebarAction,
  onHelp,
  helpLabel = 'Help center',
  page,
  beforeHeader,
  children,
}: PortalShellProps<T>) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const navigate = (id: T) => {
    onNavigate(id);
    setMenuOpen(false);
    setNotificationsOpen(false);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className={`${rootClassName} provider-portal flex min-h-screen flex-col bg-[#f6f8fc] text-[#001a43]`}>
      <header className="sticky top-0 z-50 flex h-16 w-full items-center justify-between border-b border-[#e6ebf4] bg-white/90 pr-4 shadow-[0_4px_20px_rgba(0,26,67,0.03)] backdrop-blur-md sm:pr-6">
        <div className="flex h-full w-auto shrink-0 items-center gap-3 px-4 sm:px-5 lg:w-64 lg:border-r lg:border-[#e6ebf4]">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation"
            className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#001a43] lg:hidden"
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">menu</span>
          </button>
          <Link href="/" className="flex items-center gap-2 text-xl font-black uppercase tracking-tight text-[#001a43]">
            EVOLANKA
            <span className="h-2.5 w-2.5 rounded-full bg-[#c9a227]" aria-hidden="true" />
          </Link>
          <span className="hidden whitespace-nowrap text-[10px] font-bold uppercase tracking-wider text-slate-500 sm:inline">{portalLabel}</span>
        </div>

        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {topbarTools}
          <div className="relative">
            <button
              type="button"
              aria-label="Show notifications"
              aria-expanded={notificationsOpen}
              onClick={() => setNotificationsOpen((open) => !open)}
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#e6ebf4] bg-white text-slate-600 transition hover:border-[#cdd8ec] hover:text-[#001a43]"
            >
              <span className="material-symbols-outlined text-[21px]" aria-hidden="true">notifications</span>
              {notifications.count > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#c9a227] px-1 text-[10px] font-bold text-white">
                  {notifications.count}
                </span>
              ) : null}
            </button>
            {notificationsOpen ? (
              <div className="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-[#e6ebf4] bg-white p-4 shadow-[0_18px_45px_rgba(0,26,67,0.12)]">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Notifications</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{notifications.message}</p>
                {notifications.actionLabel && notifications.onAction ? (
                  <button
                    type="button"
                    onClick={() => {
                      notifications.onAction?.();
                      setNotificationsOpen(false);
                    }}
                    className="mt-3 inline-flex items-center gap-1 rounded-lg bg-[#001a43] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#003d9b]"
                  >
                    {notifications.actionLabel}
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">chevron_right</span>
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
          <div className="hidden items-center gap-2.5 border-l border-[#e6ebf4] pl-3 md:flex">
            <Avatar name={account.name} imageUrl={account.imageUrl} size={36} />
            <span className="min-w-0 leading-tight">
              <span className="block max-w-[11rem] truncate text-sm font-bold text-[#001a43]">{account.name}</span>
              <span className="block text-[11px] text-slate-500">{account.subtitle}</span>
            </span>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {menuOpen ? (
          <button type="button" aria-label="Close navigation" onClick={() => setMenuOpen(false)} className="fixed inset-0 top-16 z-30 bg-[#001a43]/30 lg:hidden" />
        ) : null}
        <aside
          className={`fixed bottom-0 left-0 top-16 z-40 flex w-64 shrink-0 flex-col justify-between overflow-y-auto border-r border-[#e6ebf4] bg-white p-4 transition-transform duration-200 lg:sticky lg:z-30 lg:h-[calc(100vh-4rem)] lg:translate-x-0 ${
            menuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="space-y-4">
            <p className="px-3 pt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Workspace</p>
            <nav className="space-y-1" aria-label={`${portalLabel} navigation`}>
              {navItems.map((item) => {
                const active = item.id === activeId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`group/nav flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-all [&_svg]:shrink-0 ${
                      active ? 'bg-[#001a43] text-white shadow-md shadow-[#001a43]/15' : 'text-slate-600 hover:bg-[#001a43] hover:text-white hover:shadow-md hover:shadow-[#001a43]/15'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && item.badge > 0 ? (
                      <span className={`ml-2 shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-bold ${active ? 'bg-white/20 text-[#ffd977]' : 'bg-[#c9a227]/15 text-[#8a6d10] group-hover/nav:bg-white/20 group-hover/nav:text-[#ffd977]'}`}>
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
            {sidebarAction ? <div className="pt-2">{sidebarAction}</div> : null}
          </div>

          <div className="mt-6 space-y-1 border-t border-[#e6ebf4] pt-4">
            {onHelp ? (
              <button
                type="button"
                onClick={onHelp}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-[#f1f5fc] hover:text-[#001a43]"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">help</span>
                {helpLabel}
              </button>
            ) : null}
            <Link href="/" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-[#f1f5fc] hover:text-[#001a43]">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">travel_explore</span>
              View public site
            </Link>
            <details className="group relative mt-2 border-t border-[#e6ebf4] pt-3">
              <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-[#f1f5fc] [&::-webkit-details-marker]:hidden">
                <Avatar name={account.name} imageUrl={account.imageUrl} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-[#001a43]">{account.name}</span>
                  <span className="mt-0.5 block truncate text-[10px] text-slate-500">{account.subtitle}</span>
                </span>
                <span className="material-symbols-outlined text-base text-slate-400 transition group-open:rotate-180" aria-hidden="true">expand_more</span>
              </summary>
              <div className="mt-1 overflow-hidden rounded-xl border border-[#e6ebf4] bg-white p-1.5">
                <Link href="/provider/main-page/home"className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-[#f1f5fc] hover:text-[#001a43]">
                  <span className="material-symbols-outlined text-base" aria-hidden="true">storefront</span>
                  Provider home
                </Link>
                <Link href="/provider/login" className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold text-rose-500 transition hover:bg-rose-50">
                  <span className="material-symbols-outlined text-base" aria-hidden="true">logout</span>
                  Back to provider sign in
                </Link>
              </div>
            </details>
          </div>
        </aside>

        <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 space-y-8 px-4 pb-12 pt-8 sm:px-6 lg:px-8">
          {beforeHeader}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#b08d1f]">{page.eyebrow}</p>
              <h1 className="text-2xl font-black tracking-tight text-[#001a43] sm:text-3xl">{page.title}</h1>
              <p className="max-w-2xl text-sm leading-relaxed text-slate-500">{page.description}</p>
            </div>
            {page.actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{page.actions}</div> : null}
          </div>
          <div className="provider-portal-content">{children}</div>
        </main>
      </div>
    </div>
  );
}
