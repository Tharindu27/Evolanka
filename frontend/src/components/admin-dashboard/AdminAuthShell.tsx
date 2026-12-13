import Link from 'next/link';
import type { ReactNode } from 'react';

export const adminInputClass =
  'w-full rounded-xl border border-[#d8e0ec] bg-[#f9fbfe] py-3.5 pl-11 pr-4 text-sm text-[#001a43] outline-none transition placeholder:text-slate-400 focus:border-[#315b96] focus:bg-white focus:ring-4 focus:ring-[#315b96]/10';

export const adminPrimaryButton =
  'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#001a43] px-5 py-3.5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(0,26,67,0.2)] transition hover:-translate-y-0.5 hover:bg-[#082b5f] focus:outline-none focus:ring-4 focus:ring-[#315b96]/25 disabled:cursor-not-allowed disabled:opacity-60';

export function AdminFieldIcon({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 fill-none stroke-[#718096] stroke-[1.7]">
      {children}
    </svg>
  );
}

// The admin sign-in look (background, logo, card) shared by the password reset pages.
export default function AdminAuthShell({
  eyebrow,
  title,
  subtitle,
  icon,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-[#f4f7fc] px-4 py-10 text-[#001a43] sm:px-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_10%_10%,rgba(0,61,155,0.12),transparent_35%),radial-gradient(ellipse_at_90%_90%,rgba(201,162,39,0.13),transparent_38%)]" />
        <div className="absolute -left-24 top-1/4 h-72 w-72 rounded-full border border-[#001a43]/[0.07]" />
        <div className="absolute -right-28 -top-24 h-[28rem] w-[28rem] rotate-12 rounded-[5rem] border border-[#c9a227]/20" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(0,26,67,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(0,26,67,0.025)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_78%)]" />
      </div>

      <section className="w-full max-w-[460px]">
        <Link href="/" className="mx-auto mb-7 flex w-fit items-center gap-2 text-xl font-black tracking-[0.18em] text-[#001a43]">
          EVOLANKA
          <span className="h-2.5 w-2.5 rounded-full bg-[#c9a227]" aria-hidden="true" />
        </Link>

        <div className="overflow-hidden rounded-[28px] border border-white/80 bg-white/90 shadow-[0_28px_90px_rgba(0,26,67,0.14)] backdrop-blur-xl">
          <div className="h-1.5 bg-gradient-to-r from-[#001a43] via-[#174783] to-[#c9a227]" />
          <div className="p-7 sm:p-10">
            <div className="mb-8">
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#001a43] text-[#ffd977] shadow-[0_8px_20px_rgba(0,26,67,0.2)]">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-current stroke-[1.7]">
                  {icon}
                </svg>
              </div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-[#9a7611]">{eyebrow}</p>
              <h1 className="text-3xl font-black tracking-tight text-[#001a43]">{title}</h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">{subtitle}</p>
            </div>

            {children}

            <div className="mt-7 border-t border-[#e7edf5] pt-5 text-center">
              <Link href="/admin/admin-login" replace className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#315b96] transition hover:text-[#001a43]">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2">
                  <path d="M19 12H5m6-6-6 6 6 6" />
                </svg>
                Back to admin sign in
              </Link>
            </div>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-[#66758b]">© {new Date().getFullYear()} EVOLANKA · Platform administration</p>
      </section>
    </main>
  );
}
