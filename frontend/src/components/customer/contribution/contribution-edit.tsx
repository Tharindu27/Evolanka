'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import ContributionForm from '@/components/customer/contribution/contribution-form';
import { getErrorMessage, type AuthRole } from '@/lib/api';
import { fetchMyLocations, type ApiLocation } from '@/lib/locations-api';

type ContributionEditProps = { id: number; role: AuthRole; contributionsHref: string };

// Loads one of the signed-in user's own contributions and opens the form with everything they saved.
export default function ContributionEdit({ id, role, contributionsHref }: ContributionEditProps) {
  const [state, setState] = useState<{ location?: ApiLocation; error?: string; loading: boolean }>({ loading: true });

  useEffect(() => {
    let active = true;
    fetchMyLocations(role)
      .then((locations) => {
        if (!active) return;
        const location = locations.find((item) => item.id === id);
        if (!location) setState({ loading: false, error: 'This contribution could not be found.' });
        else if (location.status !== 'DRAFT' && location.status !== 'REJECTED')
          setState({ loading: false, error: 'Only drafts and rejected contributions can be edited. Withdraw a pending one from review first.' });
        else setState({ loading: false, location });
      })
      .catch((error) => active && setState({ loading: false, error: getErrorMessage(error) }));
    return () => {
      active = false;
    };
  }, [id, role]);

  if (state.loading) {
    return (
      <p className="text-sm font-semibold text-[#566277]" role="status">
        Loading your contribution…
      </p>
    );
  }

  if (!state.location) {
    return (
      <div role="alert" className="rounded-2xl border border-[#f1b8bb] bg-[#fff1f1] px-5 py-4 text-sm font-medium text-[#c4161c]">
        {state.error}{' '}
        <Link href={contributionsHref} className="font-bold underline underline-offset-4">
          Back to My Contributions
        </Link>
      </div>
    );
  }

  return <ContributionForm key={state.location.id} existing={state.location} role={role} contributionsHref={contributionsHref} />;
}
