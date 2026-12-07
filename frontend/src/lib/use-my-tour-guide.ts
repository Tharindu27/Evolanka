'use client';

import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';

import { AUTH_CHANGE_EVENT, getErrorMessage, getToken, logout } from '@/lib/api';
import { fetchMyTourGuides, type MyTourGuide } from '@/lib/guides-api';

type State =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'none' }
  | { status: 'error'; message: string }
  | { status: 'ready'; guide: MyTourGuide; guides: MyTourGuide[] };

// Loads the signed-in provider's tour guide profiles; "none" means they have not applied yet.
// `guide` is the one asked for by id, or the first one when no id is given.
export function useMyTourGuide(tourGuideId?: number) {
  const [state, setState] = useState<State>({ status: 'loading' });

  const load = useCallback(async () => {
    if (!getToken('provider')) {
      setState({ status: 'signed-out' });
      return;
    }
    try {
      const guides = await fetchMyTourGuides();
      if (guides.length === 0) {
        setState({ status: 'none' });
        return;
      }
      const guide = tourGuideId === undefined ? guides[0] : guides.find((item) => item.tourGuideId === tourGuideId);
      setState(
        guide
          ? { status: 'ready', guide, guides }
          : { status: 'error', message: 'This tour guide profile was not found in your account.' },
      );
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        logout('provider');
        setState({ status: 'signed-out' });
        return;
      }
      setState({ status: 'error', message: getErrorMessage(error) });
    }
  }, [tourGuideId]);

  useEffect(() => {
    // Defer so the state updates happen after the effect has run, not during it.
    const timer = setTimeout(load, 0);
    window.addEventListener(AUTH_CHANGE_EVENT, load);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(AUTH_CHANGE_EVENT, load);
    };
  }, [load]);

  // Swaps in a saved copy of one profile, keeping the rest of the list.
  const setGuide = useCallback(
    (guide: MyTourGuide) =>
      setState((current) => ({
        status: 'ready',
        guide,
        guides:
          current.status === 'ready'
            ? current.guides.map((item) => (item.tourGuideId === guide.tourGuideId ? guide : item))
            : [guide],
      })),
    [],
  );

  return { state, reload: load, setGuide };
}
