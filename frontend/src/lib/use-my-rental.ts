'use client';

import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';

import { AUTH_CHANGE_EVENT, getErrorMessage, getToken, logout } from '@/lib/api';
import { fetchMyRentalServices, type MyRentalService } from '@/lib/rentals-api';

type State =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'none' }
  | { status: 'error'; message: string }
  | { status: 'ready'; rental: MyRentalService; rentals: MyRentalService[] };

// Loads the signed-in provider's rental services; "none" means they have not registered one yet.
// `rental` is the one asked for by id, or the first one when no id is given.
export function useMyRentalService(rentalId?: number) {
  const [state, setState] = useState<State>({ status: 'loading' });

  const load = useCallback(async () => {
    if (!getToken('provider')) {
      setState({ status: 'signed-out' });
      return;
    }
    try {
      const rentals = await fetchMyRentalServices();
      if (rentals.length === 0) {
        setState({ status: 'none' });
        return;
      }
      const rental = rentalId === undefined ? rentals[0] : rentals.find((item) => item.rentalId === rentalId);
      setState(
        rental
          ? { status: 'ready', rental, rentals }
          : { status: 'error', message: 'This rental service was not found in your account.' },
      );
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        logout('provider');
        setState({ status: 'signed-out' });
        return;
      }
      setState({ status: 'error', message: getErrorMessage(error) });
    }
  }, [rentalId]);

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
