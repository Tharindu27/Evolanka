import Link from 'next/link';
import type { ReactNode } from 'react';

import type { AuthRole } from '@/lib/api';

export const loginHref = (role: AuthRole) => (role === 'provider' ? '/provider/login' : '/auth/login');

const backgrounds: Record<AuthRole, string> = {
  tourist: '/images/Auth/log-bg.png',
  provider: '/images/provider/auth/provider-log-bg.jpeg',
};

export const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white/85 py-3 pl-11 pr-4 text-sm text-slate-800 outline-none transition focus:border-[#003d9b] focus:bg-white';

export function FieldIcon({ children }: { children: ReactNode }) {
  return (
    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 transition-colors group-focus-within:text-[#003d9b]">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        {children}
      </svg>
    </span>
  );
}

// The same glass card and background as the sign-in pages, so the reset flow feels like part of them.
export default function PasswordResetShell({
  role,
  title,
  subtitle,
  children,
}: {
  role: AuthRole;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="brand-backdrop relative flex min-h-[100dvh] flex-col overflow-hidden bg-[#f4f5f7] font-[Inter,sans-serif] text-[#041b3c]">
      <div className="absolute inset-0 z-0">
        <img src={backgrounds[role]} alt="" className="h-full w-full object-cover" style={{ filter: 'saturate(1.08) contrast(0.8) brightness(0.8)' }} />
        <div className="absolute inset-0 bg-black/20" />
      </div>

      <header className="absolute left-0 right-0 top-0 z-20 flex items-center justify-between px-6 py-3">
        <Link href={loginHref(role)} className="btn-back">
          <span>Back to sign in</span>
        </Link>
      </header>

      <main className="relative z-10 flex min-h-[100dvh] items-center justify-center px-6 py-16">
        <div className="w-full max-w-[480px] rounded-[32px] border border-white/50 bg-white/40 p-6 shadow-xl backdrop-blur-md md:p-10">
          <div className="mb-6 text-center">
            <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/85 text-[#003d9b] shadow-md">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <rect x="4" y="11" width="16" height="9" rx="2" />
                <path d="M8 11V8a4 4 0 0 1 7.5-2" />
                <circle cx="12" cy="15.5" r="1.2" />
              </svg>
            </span>
            <h1 className="brand-page-title mb-1 text-2xl font-semibold md:text-3xl">{title}</h1>
            <p className="brand-page-subtitle text-sm">{subtitle}</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
