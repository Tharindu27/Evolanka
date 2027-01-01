'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

import { isAgencyProfile, updateMyTourGuide, type MyTourGuide, type MyTourGuideUpdate } from '@/lib/guides-api';
import { useMyTourGuide } from '@/lib/use-my-tour-guide';

import AgencyDashboard from './agency-dashboard';

const REGISTER_HREF = '/provider/verification-main/guide-verification/guide-type';

function Message({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-[#f6f8fc] p-6 text-center">
      <div className="max-w-md rounded-[22px] border border-[#e6ebf4] bg-white px-8 py-10 text-[15px] leading-relaxed text-slate-600 shadow-[0_10px_30px_rgba(0,26,67,0.04)]">{children}</div>
    </div>
  );
}

const linkClass = 'font-bold text-[#001a43] underline';

function AgencySwitcher({ agency, agencies }: { agency: MyTourGuide; agencies: MyTourGuide[] }) {
  const router = useRouter();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[#e6ebf4] bg-white px-5 py-3 text-sm text-slate-600 shadow-[0_10px_30px_rgba(0,26,67,0.04)]">
      <span className="flex items-center gap-2">
        <span className="material-symbols-outlined text-[20px] text-[#b08d1f]" aria-hidden="true">
          apartment
        </span>
        Managing <strong className="text-[#001a43]">{agency.fullName}</strong>
        <span className="rounded-full bg-[#f1f5fc] px-2 py-0.5 text-[11px] font-bold text-slate-500">{agency.reference}</span>
        {agency.status !== 'ACTIVE' ? <span className="rounded-full bg-[#fef6e4] px-2 py-0.5 text-[11px] font-bold text-[#a16207]">{agency.status.toLowerCase()}</span> : null}
      </span>
      {agencies.length > 1 ? (
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-500">
          Agency
          <select
            value={agency.tourGuideId}
            onChange={(event) => router.push(`/dashboard/agency?agency=${event.target.value}`)}
            className="cursor-pointer rounded-lg border border-[#e6ebf4] bg-[#f6f8fc] px-3 py-1.5 text-xs font-semibold text-[#001a43] focus:outline-none focus:ring-2 focus:ring-[#c9a227]/40"
          >
            {agencies.map((item) => (
              <option key={item.tourGuideId} value={item.tourGuideId}>
                {item.fullName} · {item.location}
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </div>
  );
}

// tourGuideId picks one of the provider's agency profiles; without it, the first agency opens.
export default function AgencyDashboardLoader({ tourGuideId }: { tourGuideId?: number }) {
  const { state, setGuide } = useMyTourGuide(tourGuideId);

  if (state.status === 'loading') return <Message>Loading your agency dashboard…</Message>;
  if (state.status === 'signed-out') {
    return (
      <Message>
        Please{' '}
        <Link href="/provider/login" className={linkClass}>
          sign in
        </Link>{' '}
        as a provider to open your agency dashboard.
      </Message>
    );
  }
  if (state.status === 'none') {
    return (
      <Message>
        You have not registered a tour guide agency yet.{' '}
        <Link href={REGISTER_HREF} className={linkClass}>
          Register your agency
        </Link>
      </Message>
    );
  }
  if (state.status === 'error') return <Message>{state.message}</Message>;

  const agencies = state.guides.filter(isAgencyProfile);
  const agency = tourGuideId === undefined ? agencies[0] : isAgencyProfile(state.guide) ? state.guide : undefined;

  if (!agency) {
    const individual = tourGuideId === undefined ? state.guides[0] : state.guide;
    return (
      <Message>
        {tourGuideId === undefined ? 'None of your tour guide profiles is registered as an agency.' : 'This profile is registered as an individual guide, not an agency.'}{' '}
        <Link href={`/dashboard/guide?guide=${individual.tourGuideId}`} className={linkClass}>
          Open the guide dashboard
        </Link>{' '}
        or{' '}
        <Link href={REGISTER_HREF} className={linkClass}>
          register an agency
        </Link>
        .
      </Message>
    );
  }

  const handleSave = async (update: MyTourGuideUpdate) => {
    const saved = await updateMyTourGuide(agency.tourGuideId, update);
    setGuide(saved);
    return saved;
  };

  return <AgencyDashboard key={agency.tourGuideId} agency={agency} onSave={handleSave} switcher={<AgencySwitcher agency={agency} agencies={agencies} />} />;
}
