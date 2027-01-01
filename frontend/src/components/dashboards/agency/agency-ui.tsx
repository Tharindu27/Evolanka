'use client';

import axios from 'axios';
import { useEffect, type ReactNode } from 'react';

import type { GuideBookingStatus } from '@/lib/guides-api';

// Small building blocks shared by the agency dashboard's sections, in the light provider-portal style.

export function Icon({ name, className = 'text-[20px]' }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined leading-none ${className}`} aria-hidden="true">
      {name}
    </span>
  );
}

export function Card({ title, eyebrow, actions, children, className = '' }: { title?: string; eyebrow?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[22px] border border-[#e6ebf4] bg-white p-5 shadow-[0_10px_30px_rgba(0,26,67,0.04)] sm:p-6 ${className}`}>
      {title || actions ? (
        <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            {eyebrow ? <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#b08d1f]">{eyebrow}</p> : null}
            {title ? <h2 className="mt-0.5 text-lg font-bold text-[#001a43]">{title}</h2> : null}
          </div>
          {actions}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function StatCard({ icon, label, value, hint, tone = 'navy' }: { icon: string; label: string; value: ReactNode; hint?: string; tone?: 'navy' | 'gold' | 'green' | 'amber' }) {
  const tones = {
    navy: 'bg-[#eef3fc] text-[#001a43]',
    gold: 'bg-[#fbf5e3] text-[#8a6d10]',
    green: 'bg-[#e8f7ef] text-[#15803d]',
    amber: 'bg-[#fef6e4] text-[#a16207]',
  };
  return (
    <div className="rounded-[20px] border border-[#e6ebf4] bg-white p-5 shadow-[0_10px_30px_rgba(0,26,67,0.04)]">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <span className={`grid h-9 w-9 place-items-center rounded-xl ${tones[tone]}`}>
          <Icon name={icon} className="text-[19px]" />
        </span>
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-[#001a43]">{value}</p>
      {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export const statusLabels: Record<GuideBookingStatus, string> = {
  PENDING: 'New request',
  CONFIRMED: 'Confirmed',
  COMPLETED: 'Completed',
  DECLINED: 'Declined',
  CANCELLED: 'Cancelled',
};

const statusTones: Record<GuideBookingStatus, string> = {
  PENDING: 'bg-[#fef6e4] text-[#a16207]',
  CONFIRMED: 'bg-[#e8f7ef] text-[#15803d]',
  COMPLETED: 'bg-[#e8effc] text-[#1d4ed8]',
  DECLINED: 'bg-[#fdecec] text-[#b91c1c]',
  CANCELLED: 'bg-[#fdecec] text-[#b91c1c]',
};

export function StatusPill({ status }: { status: GuideBookingStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusTones[status]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {statusLabels[status]}
    </span>
  );
}

export const buttonClass = {
  primary:
    'inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#001a43] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#003d9b] disabled:cursor-not-allowed disabled:opacity-55',
  secondary:
    'inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#e6ebf4] bg-white px-4 py-2.5 text-sm font-semibold text-[#001a43] transition hover:border-[#001a43] disabled:cursor-not-allowed disabled:opacity-55',
  danger:
    'inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#f3c7c7] bg-white px-4 py-2.5 text-sm font-semibold text-[#b91c1c] transition hover:border-[#b91c1c] hover:bg-[#fdecec] disabled:cursor-not-allowed disabled:opacity-55',
  small:
    'inline-flex items-center justify-center gap-1 rounded-lg border border-[#e6ebf4] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#001a43] transition hover:border-[#001a43] disabled:cursor-not-allowed disabled:opacity-55',
};

export const inputClass =
  'w-full rounded-xl border border-[#dbe3f0] bg-white px-3 py-2.5 text-sm text-[#001a43] outline-none transition placeholder:text-slate-400 focus:border-[#001a43] focus:ring-2 focus:ring-[#001a43]/10 aria-[invalid=true]:border-[#d93025] aria-[invalid=true]:ring-[#d93025]/10';

export function FormField({ label, htmlFor, error, hint, children }: { label: string; htmlFor: string; error?: string | null; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-xs font-semibold text-slate-600">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="mt-1 text-xs font-semibold text-[#d93025]">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) {
  return (
    <div className="grid place-items-center rounded-[18px] border border-dashed border-[#dbe3f0] bg-[#fafbfe] px-6 py-10 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#eef3fc] text-[#001a43]">
        <Icon name={icon} className="text-[24px]" />
      </span>
      <p className="mt-3 text-sm font-semibold text-[#001a43]">{title}</p>
      {children ? <div className="mt-1 text-sm text-slate-500">{children}</div> : null}
    </div>
  );
}

// A centred dialog; Escape and the backdrop close it.
export function Modal({ title, eyebrow, onClose, children, footer, width = 'max-w-lg' }: { title: string; eyebrow?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; width?: string }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-[#04122b]/50 p-4 backdrop-blur-[2px]" role="presentation" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="agency-modal-title"
        onClick={(event) => event.stopPropagation()}
        className={`flex max-h-[calc(100dvh-2rem)] w-full ${width} flex-col overflow-hidden rounded-[22px] border border-[#e6ebf4] bg-white shadow-[0_30px_80px_rgba(0,26,67,0.22)]`}
      >
        <header className="flex items-start justify-between gap-4 border-b border-[#e6ebf4] bg-[linear-gradient(180deg,#f4f7fd,#fff)] px-6 py-5">
          <div>
            {eyebrow ? <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#b08d1f]">{eyebrow}</p> : null}
            <h2 id="agency-modal-title" className="mt-0.5 text-lg font-bold text-[#001a43]">
              {title}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-xl border border-[#e6ebf4] text-slate-500 transition hover:bg-[#001a43] hover:text-white">
            <Icon name="close" className="text-[18px]" />
          </button>
        </header>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer ? <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-[#e6ebf4] bg-[#fafbfe] px-6 py-4">{footer}</footer> : null}
      </section>
    </div>
  );
}

export function Avatar({ name, imageUrl, size = 40 }: { name: string; imageUrl?: string | null; size?: number }) {
  const letters = name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase() || '?';
  if (imageUrl) {
    return <img src={imageUrl} alt="" className="shrink-0 rounded-xl object-cover object-[50%_20%]" style={{ width: size, height: size }} />;
  }
  return (
    <span className="grid shrink-0 place-items-center rounded-xl bg-[#001a43] text-xs font-bold text-white" style={{ width: size, height: size }} aria-hidden="true">
      {letters}
    </span>
  );
}

const pad = (value: number) => String(value).padStart(2, '0');
export const localDateKey = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const addDaysKey = (key: string, days: number) => {
  const [year, month, day] = key.split('-').map(Number);
  return localDateKey(new Date(year, month - 1, day + days));
};

const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const longDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const keyToDate = (key: string) => {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
};
export const formatShort = (key: string) => shortDate.format(keyToDate(key));
export const formatLong = (key: string) => longDate.format(keyToDate(key));
export const formatRange = (start: string, end: string) => (start === end ? formatShort(start) : `${formatShort(start)} – ${formatShort(end)}`);

export const formatUsd = (amount: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);
export const formatAmount = (amount: number | null) => (amount === null ? 'Price on request' : formatUsd(amount));

export function apiError(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const message = (error.response?.data as { message?: string | string[] } | undefined)?.message;
    if (Array.isArray(message)) return message[0] ?? fallback;
    if (message) return message;
    if (!error.response) return 'Cannot reach the server. Please check your connection.';
  }
  return fallback;
}
