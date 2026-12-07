'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

import { updateMyTourGuide, type MyTourGuide, type MyTourGuideUpdate } from '@/lib/guides-api';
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
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        padding: '10px 24px',
        background: '#001a43',
        color: '#fff',
        fontSize: 13,
      }}
    >
      <span>
        Managing <strong>{guide.fullName}</strong> · {guide.reference}
      </span>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
        {guides.length > 1 ? (
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            Tour guide profile
            <select
              value={guide.tourGuideId}
              onChange={(event) => router.push(`/dashboard/guide?guide=${event.target.value}`)}
              style={{ borderRadius: 8, padding: '5px 10px', color: '#001a43', fontWeight: 600 }}
            >
              {guides.map((item) => (
                <option key={item.tourGuideId} value={item.tourGuideId}>
                  {item.fullName} · {item.location}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <Link href={REGISTER_GUIDE_HREF} style={{ fontWeight: 700, color: '#f3d27a', textDecoration: 'underline' }}>
          + Add another tour guide profile
        </Link>
      </div>
    </div>
  );
}

// tourGuideId picks which of the provider's tour guide profiles to manage; without it, the first one opens.
export default function GuideDashboardLoader({ tourGuideId }: { tourGuideId?: number }) {
  const { state, setGuide } = useMyTourGuide(tourGuideId);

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

  const handleSave = async (update: MyTourGuideUpdate) => {
    const guide = await updateMyTourGuide(state.guide.tourGuideId, update);
    setGuide(guide);
    return guide;
  };

  return (
    <>
      <GuideSwitcher guide={state.guide} guides={state.guides} />
      <GuideProviderDashboard key={state.guide.tourGuideId} guide={state.guide} onSave={handleSave} />
    </>
  );
}
