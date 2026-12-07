'use client';

import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';

import { AUTH_CHANGE_EVENT, getErrorMessage, getToken, logout } from '@/lib/api';
import { findMyTourGuide, type MyTourGuide } from '@/lib/guides-api';

type State =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'none' }
  | { status: 'error'; message: string }
  | { status: 'ready'; guide: MyTourGuide };

// Loads the signed-in provider's tour guide profile; "none" means they have not applied yet.
export function useMyTourGuide() {
  const [state, setState] = useState<State>({ status: 'loading' });

  const load = useCallback(async () => {
    if (!getToken('provider')) {
      setState({ status: 'signed-out' });
      return;
    }
    try {
      const guide = await findMyTourGuide();
      setState(guide ? { status: 'ready', guide } : { status: 'none' });
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        logout('provider');
        setState({ status: 'signed-out' });
        return;
      }
      setState({ status: 'error', message: getErrorMessage(error) });
    }
  }, []);

  useEffect(() => {
    // Defer so the state updates happen after the effect has run, not during it.
    const timer = setTimeout(load, 0);
    window.addEventListener(AUTH_CHANGE_EVENT, load);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(AUTH_CHANGE_EVENT, load);
    };
  }, [load]);

  const setGuide = useCallback((guide: MyTourGuide) => setState({ status: 'ready', guide }), []);

  return { state, reload: load, setGuide };
}
