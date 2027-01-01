'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';

import { isAgencyProfile, updateMyTourGuide, type MyTourGuide, type MyTourGuideUpdate } from '@/lib/guides-api';
import { useMyTourGuide } from '@/lib/use-my-tour-guide';
import GuideProviderDashboard from './guide-provider-dashboard';

function Message({ children }: { children: ReactNode }) {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
      <p style={{ maxWidth: 420, fontSize: 16, lineHeight: 1.6 }}>{children}</p>
    </div>
  );
}

const linkStyle = { fontWeight: 700, textDecoration: 'underline' } as const;
const REGISTER_GUIDE_HREF = '/provider/verification-main/guide-verification/guide-type';

// Lets a provider with several tour guide profiles switch between them, or add another.
function GuideSwitcher({ guide, guides }: { guide: MyTourGuide; guides: MyTourGuide[] }) {
  const router = useRouter();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[#e6ebf4] bg-white px-5 py-3 text-sm text-slate-600 shadow-[0_10px_30px_rgba(0,26,67,0.04)]">
      <span className="flex items-center gap-2">
        <span className="material-symbols-outlined text-[20px] text-[#b08d1f]" aria-hidden="true">badge</span>
        Managing <strong className="text-[#001a43]">{guide.fullName}</strong>
        <span className="rounded-full bg-[#f1f5fc] px-2 py-0.5 text-[11px] font-bold text-slate-500">{guide.reference}</span>
      </span>
      <div className="flex flex-wrap items-center gap-3">
        {guides.length > 1 ? (
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            Tour guide profile
            <select
              value={guide.tourGuideId}
              onChange={(event) => router.push(`/dashboard/guide?guide=${event.target.value}`)}
              className="cursor-pointer rounded-lg border border-[#e6ebf4] bg-[#f6f8fc] px-3 py-1.5 text-xs font-semibold text-[#001a43] focus:outline-none focus:ring-2 focus:ring-[#c9a227]/40"
            >
              {guides.map((item) => (
                <option key={item.tourGuideId} value={item.tourGuideId}>
                  {item.fullName} · {item.location}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <Link href={REGISTER_GUIDE_HREF} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#8a6d10] transition hover:bg-[#c9a227]/10">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add</span>
          Add another tour guide profile
        </Link>
      </div>
    </div>
  );
}

// tourGuideId picks which of the provider's tour guide profiles to manage; without it, the first one opens.
export default function GuideDashboardLoader({ tourGuideId }: { tourGuideId?: number }) {
  const { state, setGuide } = useMyTourGuide(tourGuideId);
  const router = useRouter();
  // Agency profiles have their own dashboard.
  const agencyId = state.status === 'ready' && isAgencyProfile(state.guide) ? state.guide.tourGuideId : null;
  useEffect(() => {
    if (agencyId !== null) router.replace(`/dashboard/agency?agency=${agencyId}`);
  }, [agencyId, router]);

  if (state.status === 'loading') return <Message>Loading your guide dashboard…</Message>;
  if (state.status === 'signed-out') {
    return (
      <Message>
        Please{' '}
        <Link href="/provider/login" style={linkStyle}>
          sign in
        </Link>{' '}
        as a provider to open your guide dashboard.
      </Message>
    );
  }
  if (state.status === 'none') {
    return (
      <Message>
        You have not registered as a tour guide yet.{' '}
        <Link href={REGISTER_GUIDE_HREF} style={linkStyle}>
          Become a tour guide
        </Link>
      </Message>
    );
  }
  if (state.status === 'error') return <Message>{state.message}</Message>;
  if (agencyId !== null) return <Message>Opening your agency dashboard…</Message>;

  const handleSave = async (update: MyTourGuideUpdate) => {
    const guide = await updateMyTourGuide(state.guide.tourGuideId, update);
    setGuide(guide);
    return guide;
  };

  return (
    <GuideProviderDashboard
      key={state.guide.tourGuideId}
      guide={state.guide}
      onSave={handleSave}
      switcher={<GuideSwitcher guide={state.guide} guides={state.guides} />}
    />
  );
}
