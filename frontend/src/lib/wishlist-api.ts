'use client';

import axios from 'axios';
import { useSyncExternalStore } from 'react';
import { api, AUTH_CHANGE_EVENT, getToken } from '@/lib/api';

export type WishlistKind = 'location' | 'tour-guide' | 'rental';

export type WishlistEntry = {
  kind: WishlistKind;
  id: number;
  name: string;
  subtitle: string;
  place: string;
  tag: string;
  image: string | null;
  rating: number;
  reviews: number;
  savedAt: string;
};

export type WishlistIds = Record<WishlistKind, number[]>;

export const WISHLIST_KIND_LABELS: Record<WishlistKind, string> = {
  location: 'Locations',
  'tour-guide': 'Tour Guides',
  rental: 'Rentals',
};

// Where a saved item lives on the site. Registered rental services have no profile page yet, so they open the directory.
export const wishlistHref = (entry: Pick<WishlistEntry, 'kind' | 'id'>) =>
  entry.kind === 'location' ? `/locations/place/${entry.id}` : entry.kind === 'tour-guide' ? `/tour-guides/${entry.id}` : '/rentals';

const auth = () => ({ headers: { Authorization: `Bearer ${getToken('tourist')}` } });

export const fetchWishlist = async () => (await api.get<WishlistEntry[]>('/wishlist', auth())).data;

export const fetchWishlistIds = async () => (await api.get<WishlistIds>('/wishlist/ids', auth())).data;

export const addToWishlist = async (kind: WishlistKind, id: number) => {
  await api.post('/wishlist', { kind, id }, auth());
};

export const removeFromWishlist = async (kind: WishlistKind, id: number) => {
  await api.delete(`/wishlist/${kind}/${id}`, auth());
};

// ---------------------------------------------------------------------------
// One shared copy of the saved ids, so every heart on a page reads the same state from a single request.

type StoreState = { status: 'signed-out' | 'loading' | 'ready'; keys: ReadonlySet<string> };

const keyOf = (kind: WishlistKind, id: number) => `${kind}:${id}`;
const PENDING_KEY = 'evolanka-wishlist-pending';

let state: StoreState = { status: 'loading', keys: new Set() };
let started = false;
let generation = 0;
const listeners = new Set<() => void>();

const setState = (next: StoreState) => {
  state = next;
  listeners.forEach((listener) => listener());
};

const setKey = (key: string, saved: boolean) => {
  const keys = new Set(state.keys);
  if (saved) keys.add(key);
  else keys.delete(key);
  setState({ ...state, keys });
};

// Saving while signed out sends the traveler to sign in; the item is saved once they come back.
const readPending = (): { kind: WishlistKind; id: number } | null => {
  try {
    return JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? 'null');
  } catch {
    return null;
  }
};

const load = async () => {
  const current = ++generation;
  if (!getToken('tourist')) {
    setState({ status: 'signed-out', keys: new Set() });
    return;
  }
  setState({ status: 'loading', keys: state.keys });

  const pending = readPending();
  if (pending) {
    sessionStorage.removeItem(PENDING_KEY);
    await addToWishlist(pending.kind, pending.id).catch(() => undefined);
  }

  try {
    const ids = await fetchWishlistIds();
    if (current !== generation) return;
    const keys = new Set((Object.keys(ids) as WishlistKind[]).flatMap((kind) => ids[kind].map((id) => keyOf(kind, id))));
    setState({ status: 'ready', keys });
  } catch (error) {
    if (current !== generation) return;
    const signedOut = axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403);
    setState({ status: signedOut ? 'signed-out' : 'ready', keys: new Set() });
  }
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  if (!started) {
    started = true;
    window.addEventListener(AUTH_CHANGE_EVENT, () => void load());
    void load();
  }
  return () => listeners.delete(listener);
};

const serverState: StoreState = { status: 'loading', keys: new Set() };

export function useWishlist() {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => state,
    () => serverState,
  );

  return {
    status: snapshot.status,
    isSaved: (kind: WishlistKind, id: number) => snapshot.keys.has(keyOf(kind, id)),
  };
}

export type ToggleResult = 'saved' | 'removed' | 'sign-in' | 'error';

// Optimistic: the heart changes at once and is put back if the server refuses.
export async function toggleWishlist(kind: WishlistKind, id: number): Promise<ToggleResult> {
  if (!getToken('tourist')) {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify({ kind, id }));
    return 'sign-in';
  }

  const key = keyOf(kind, id);
  const wasSaved = state.keys.has(key);
  setKey(key, !wasSaved);
  try {
    if (wasSaved) await removeFromWishlist(kind, id);
    else await addToWishlist(kind, id);
    return wasSaved ? 'removed' : 'saved';
  } catch (error) {
    setKey(key, wasSaved);
    if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
      sessionStorage.setItem(PENDING_KEY, JSON.stringify({ kind, id }));
      return 'sign-in';
    }
    return 'error';
  }
}

// Keeps the shared state in step when an item is removed from the wishlist page itself.
export const forgetWishlistItem = (kind: WishlistKind, id: number) => setKey(keyOf(kind, id), false);
