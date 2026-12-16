import Link from 'next/link';

import { toneStyles, type BookingTone } from '@/lib/my-bookings';

export type BookingCardData = {
  key: string;
  href: string;
  category: string;
  title: string;
  subtitle: string;
  image: string | null;
  initials: string;
  statusLabel: string;
  tone: BookingTone;
  reference: string;
  dateRange: string;
  meta: string;
  totalAmount: string;
};

export default function BookingCard({ booking }: { booking: BookingCardData }) {
  return (
    <div className="overflow-hidden rounded-[1.5rem] border border-[#dde6f4] bg-[linear-gradient(180deg,#ffffff_0%,#f8fbff_100%)] p-3 shadow-[0_18px_40px_rgba(15,23,42,0.05)] ring-1 ring-white/80">
      <div className="flex flex-col gap-4 md:flex-row md:items-center">
        <div className="relative grid h-[160px] w-full shrink-0 place-items-center overflow-hidden rounded-[1.15rem] border border-[#e5edf9] bg-[linear-gradient(135deg,#edf3ff,#dbe6fb)] md:w-[200px]">
          {booking.image ? (
            <img src={booking.image} alt={booking.title} className="h-full w-full object-cover object-[50%_20%] transition-transform duration-500 hover:scale-105" />
          ) : (
            <span className="text-4xl font-black tracking-[-0.04em] text-[#0f3d9c]/70" aria-hidden="true">
              {booking.initials}
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-4 px-1 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-sm font-medium text-[#49536b]">
              <span className="inline-flex items-center rounded-full bg-[#edf4ff] px-2.5 py-1 text-[0.62rem] font-bold uppercase tracking-[0.14em] text-[#0f3d9c]">
                {booking.category}
              </span>
              <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[0.7rem] font-semibold ${toneStyles[booking.tone]}`}>
                {booking.statusLabel}
              </span>
              <span className="text-[0.76rem] font-medium uppercase tracking-[0.08em] text-[#6d7280]">#{booking.reference}</span>
            </div>

            <h3 className="truncate text-[1.1rem] font-black tracking-[-0.04em] text-[#001a43] md:text-[1.45rem]">{booking.title}</h3>
            <p className="mt-1 truncate text-sm text-[#566277]">{booking.subtitle}</p>

            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.92rem] text-[#3d4455]">
              <span className="flex items-center gap-2">
                <svg viewBox="0 0 24 24" className="h-4 w-4 stroke-current text-[#4f586e]" fill="none" strokeWidth="1.8" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="16" rx="2" />
                  <path d="M8 3v4M16 3v4M3 10h18" />
                </svg>
                {booking.dateRange}
              </span>
              <span className="flex items-center gap-2">
                <svg viewBox="0 0 24 24" className="h-4 w-4 stroke-current text-[#4f586e]" fill="none" strokeWidth="1.8" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
                {booking.meta}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-start gap-3 lg:items-end">
            <div className="text-left lg:text-right">
              <div className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-[#6d7280]">Total amount</div>
              <div className="brand-page-title mt-1 text-[1.15rem] font-extrabold text-[#001a43] md:text-[1.35rem]">{booking.totalAmount}</div>
            </div>

            <Link
              href={booking.href}
              className="btn-primary rounded-xl px-6 py-2 text-sm font-semibold text-white shadow-[0_12px_25px_rgba(13,74,190,0.28)] transition hover:bg-[#083d9d]"
            >
              View details
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
