'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

import { updateMyTourGuide, type MyTourGuideUpdate } from '@/lib/guides-api';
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

export default function GuideDashboardLoader() {
  const { state, setGuide } = useMyTourGuide();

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
        <Link href="/provider/verification-main/guide-verification/guide-type" style={linkStyle}>
          Become a tour guide
        </Link>
      </Message>
    );
  }
  if (state.status === 'error') return <Message>{state.message}</Message>;

  const handleSave = async (update: MyTourGuideUpdate) => {
    const guide = await updateMyTourGuide(update);
    setGuide(guide);
    return guide;
  };

  return <GuideProviderDashboard key={state.guide.tourGuideId} guide={state.guide} onSave={handleSave} />;
}
