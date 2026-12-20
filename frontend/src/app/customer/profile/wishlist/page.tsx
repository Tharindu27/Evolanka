'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

import Sidebar from '@/components/customer/common/sidebar';
import WishlistCard from '@/components/customer/wishlist/wishlist-card';
import { navigationItems } from '@/data/customer-account-data';
import { AUTH_CHANGE_EVENT, getErrorMessage, getToken } from '@/lib/api';
import {
  fetchWishlist,
  forgetWishlistItem,
  removeFromWishlist,
  WISHLIST_KIND_LABELS,
  type WishlistEntry,
  type WishlistKind,
} from '@/lib/wishlist-api';

type Tab = 'all' | WishlistKind;

const tabs: { id: Tab; label: string }[] = [
  { id: 'all', label: 'All Saved' },
  ...(Object.keys(WISHLIST_KIND_LABELS) as WishlistKind[]).map((kind) => ({ id: kind, label: WISHLIST_KIND_LABELS[kind] })),
];

const explore: { href: string; label: string }[] = [
  { href: '/locations', label: 'Explore locations' },
  { href: '/tour-guides', label: 'Find a tour guide' },
  { href: '/rentals', label: 'Browse rentals' },
];

const keyOf = (item: Pick<WishlistEntry, 'kind' | 'id'>) => `${item.kind}:${item.id}`;

function HeartBadge() {
  return (
    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#e8eefc] text-[#0d4abe]">
      <svg viewBox="0 0 24 24" className="h-7 w-7 stroke-current" fill="none" strokeWidth="1.8" aria-hidden="true">
        <path d="M12 20.5s-7.5-4.4-9-8.2C1.7 9.4 3.9 5 8.5 5c2 0 3.1 1.1 3.5 2.1.4-1 1.5-2.1 3.5-2.1 4.6 0 6.8 4.4 5.5 7.3-1.5 3.8-9 8.2-9 8.2Z" />
      </svg>
    </div>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-8 flex flex-col items-center rounded-[1.5rem] border border-[#e3eaf6] bg-white px-6 py-14 text-center shadow-[0_18px_40px_rgba(15,23,42,0.05)]">
      <HeartBadge />
      <h2 className="brand-page-title mt-5 text-lg font-black tracking-[-0.03em]">{title}</h2>
      {children}
    </div>
  );
}

export default function CustomerWishlistPage() {
  const [items, setItems] = useState<WishlistEntry[]>([]);
  const [status, setStatus] = useState<'loading' | 'signed-out' | 'error' | 'ready'>('loading');
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('all');
  const [removing, setRemoving] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!getToken('tourist')) {
      setStatus('signed-out');
      return;
    }
    setStatus('loading');
    try {
      setItems(await fetchWishlist());
      setStatus('ready');
    } catch (loadError) {
      setError(getErrorMessage(loadError));
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the saved items once the page is in the browser
    void load();
    const onAuthChange = () => void load();
    window.addEventListener(AUTH_CHANGE_EVENT, onAuthChange);
    return () => window.removeEventListener(AUTH_CHANGE_EVENT, onAuthChange);
  }, [load]);

  const removeItem = async (item: WishlistEntry) => {
    const key = keyOf(item);
    setRemoving(key);
    setError('');
    try {
      await removeFromWishlist(item.kind, item.id);
      setItems((current) => current.filter((entry) => keyOf(entry) !== key));
      forgetWishlistItem(item.kind, item.id);
    } catch (removeError) {
      setError(getErrorMessage(removeError));
    } finally {
      setRemoving(null);
    }
  };

  const savedLocations = items.filter((item) => item.kind === 'location').length;
  const countFor = (tab: Tab) => (tab === 'all' ? items.length : items.filter((item) => item.kind === tab).length);
  const visibleItems = activeTab === 'all' ? items : items.filter((item) => item.kind === activeTab);

  return (
    <div className="brand-backdrop h-screen overflow-hidden bg-[#f2f5fa] text-[#001a43]" style={{ fontFamily: 'Inter, sans-serif' }}>
      <div className="relative mx-auto flex h-full max-w-[1600px]">
        <Sidebar items={navigationItems} />

        <main className="flex-1 overflow-y-auto bg-[#f3f5fa] px-8 py-8 lg:px-10">
          <div className="max-w-[1120px]">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="brand-page-title text-4xl font-black tracking-[-0.05em]">Wishlist</h1>
                <p className="brand-page-subtitle mt-2 text-base">
                  Locations, tour guides and rental services you saved for your Sri Lankan trip.
                </p>
              </div>
              {status === 'ready' && savedLocations > 0 ? (
                <Link
                  href="/trip-plan?from=wishlist"
                  className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold shadow-[0_12px_25px_rgba(13,74,190,0.28)] transition"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 stroke-current" fill="none" strokeWidth="2" aria-hidden="true">
                    <path d="M9 18l-5 2V6l5-2 6 2 5-2v14l-5 2-6-2Z M9 4v14 M15 6v14" />
                  </svg>
                  Create my favorite itinerary
                </Link>
              ) : null}
            </div>

            {status === 'signed-out' ? (
              <Notice title="Sign in to see your wishlist">
                <p className="brand-page-subtitle mt-2 max-w-md text-sm">
                  Your saved places, guides and rentals are kept with your traveler account.
                </p>
                <Link
                  href={`/auth/login?next=${encodeURIComponent('/customer/profile/wishlist')}`}
                  className="btn-primary mt-6 inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold shadow-[0_12px_25px_rgba(13,74,190,0.28)] transition"
                >
                  Sign in
                </Link>
              </Notice>
            ) : status === 'error' ? (
              <Notice title="Couldn't load your wishlist">
                <p className="brand-page-subtitle mt-2 max-w-md text-sm">{error}</p>
                <button
                  type="button"
                  onClick={() => void load()}
                  className="btn-primary mt-6 inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold transition"
                >
                  Try again
                </button>
              </Notice>
            ) : (
              <>
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  {tabs.map((tab) => {
                    const isActive = tab.id === activeTab;

                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        aria-pressed={isActive}
                        className={[
                          'rounded-full border px-4 py-2 text-sm font-semibold transition-all',
                          isActive
                            ? 'border-[#001a43] bg-[#001a43] text-white shadow-[0_8px_20px_rgba(13,74,190,0.25)]'
                            : 'border-[#dfe7f5] bg-white text-[#3d4455] hover:text-[#001a43]',
                        ].join(' ')}
                      >
                        {tab.label} ({status === 'loading' ? '…' : countFor(tab.id)})
                      </button>
                    );
                  })}
                </div>

                {error ? (
                  <p
                    role="alert"
                    className="mt-5 rounded-xl border border-[#f3c9cb] bg-[#fff1f1] px-4 py-3 text-sm font-semibold text-[#a3141a]"
                  >
                    {error}
                  </p>
                ) : null}

                {status === 'loading' ? (
                  <div className="mt-7 grid gap-5 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true" aria-label="Loading your wishlist">
                    {[0, 1, 2, 3].map((index) => (
                      <div key={index} className="h-[250px] animate-pulse rounded-[1.25rem] border border-[#e3eaf6] bg-white" />
                    ))}
                  </div>
                ) : visibleItems.length > 0 ? (
                  <div className="mt-7 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                    {visibleItems.map((item) => (
                      <WishlistCard key={keyOf(item)} item={item} removing={removing === keyOf(item)} onRemove={removeItem} />
                    ))}
                  </div>
                ) : (
                  <Notice
                    title={activeTab === 'all' ? 'Your wishlist is empty' : `No saved ${WISHLIST_KIND_LABELS[activeTab].toLowerCase()} yet`}
                  >
                    <p className="brand-page-subtitle mt-2 max-w-md text-sm">
                      Tap the heart on a location, tour guide or rental service to save it here.
                    </p>
                    <div className="mt-6 flex flex-wrap justify-center gap-3">
                      {explore.map((link, index) => (
                        <Link
                          key={link.href}
                          href={link.href}
                          className={[
                            'inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition',
                            index === 0
                              ? 'btn-primary shadow-[0_12px_25px_rgba(13,74,190,0.28)]'
                              : 'border border-[#dfe7f5] bg-white text-[#001a43] hover:bg-[#f4f7fc]',
                          ].join(' ')}
                        >
                          {link.label}
                        </Link>
                      ))}
                    </div>
                  </Notice>
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
