'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';

import { toggleWishlist, useWishlist, type WishlistKind } from '@/lib/wishlist-api';

type WishlistButtonProps = {
  kind: WishlistKind;
  id: number;
  name: string;
  // overlay: a round heart sitting on a photo; pill: a labelled button for detail pages.
  variant?: 'overlay' | 'pill';
  className?: string;
};

function Heart({ filled, className }: { filled: boolean; className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={[className, filled ? 'fill-[#c4161c] stroke-[#c4161c]' : 'fill-none stroke-current'].join(' ')}
      strokeWidth="1.9"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20.5s-7.5-4.4-9-8.2C1.7 9.4 3.9 5 8.5 5c2 0 3.1 1.1 3.5 2.1.4-1 1.5-2.1 3.5-2.1 4.6 0 6.8 4.4 5.5 7.3-1.5 3.8-9 8.2-9 8.2Z" />
    </svg>
  );
}

export default function WishlistButton({ kind, id, name, variant = 'overlay', className = '' }: WishlistButtonProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { isSaved } = useWishlist();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const saved = isSaved(kind, id);

  const onClick = async (event: React.MouseEvent) => {
    // The heart often sits inside a card link; saving must not also open the card.
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;

    setBusy(true);
    setFailed(false);
    const result = await toggleWishlist(kind, id);
    setBusy(false);

    if (result === 'sign-in') {
      const back = `${pathname}${window.location.search}`;
      router.push(`/auth/login?next=${encodeURIComponent(back)}`);
    } else if (result === 'error') {
      setFailed(true);
    }
  };

  const label = saved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`;
  const title = failed ? 'Could not update your wishlist. Try again.' : label;

  if (variant === 'pill') {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={saved}
        aria-label={label}
        title={title}
        disabled={busy}
        className={[
          'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition disabled:opacity-70',
          saved
            ? 'border-[#f3c9cb] bg-[#fff1f1] text-[#a3141a] hover:bg-[#ffe6e6]'
            : 'border-[#dce3f1] bg-white text-[#001a43] hover:border-[#b8c9ea] hover:bg-[#f4f7fc]',
          className,
        ].join(' ')}
      >
        <Heart filled={saved} className="h-[18px] w-[18px]" />
        {failed ? 'Try again' : saved ? 'Saved to wishlist' : 'Save to wishlist'}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={label}
      title={title}
      disabled={busy}
      className={[
        'flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#001a43] shadow-[0_6px_16px_rgba(15,23,42,0.18)] transition hover:scale-105 disabled:opacity-80',
        failed ? 'ring-2 ring-[#c4161c]/60' : '',
        className,
      ].join(' ')}
    >
      <Heart filled={saved} className="h-[18px] w-[18px]" />
    </button>
  );
}
