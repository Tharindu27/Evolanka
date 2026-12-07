'use client';

import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';

import { AUTH_CHANGE_EVENT, getErrorMessage, getToken, logout } from '@/lib/api';
import { findMyRentalService, type MyRentalService } from '@/lib/rentals-api';

type State =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'none' }
  | { status: 'error'; message: string }
  | { status: 'ready'; rental: MyRentalService };

// Loads the signed-in provider's rental service profile; "none" means they have not registered yet.
export function useMyRentalService() {
  const [state, setState] = useState<State>({ status: 'loading' });

  const load = useCallback(async () => {
    if (!getToken('provider')) {
      setState({ status: 'signed-out' });
      return;
    }
    try {
      const rental = await findMyRentalService();
      setState(rental ? { status: 'ready', rental } : { status: 'none' });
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

  return { state, reload: load };
}
