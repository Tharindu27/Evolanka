import Link from 'next/link';

import { wishlistHref, type WishlistEntry } from '@/lib/wishlist-api';

type WishlistCardProps = {
  item: WishlistEntry;
  removing: boolean;
  onRemove: (item: WishlistEntry) => void;
};

const iconProps = {
  viewBox: '0 0 24 24',
  className: 'h-3.5 w-3.5 shrink-0 stroke-current',
  fill: 'none',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

const KIND_BADGE: Record<WishlistEntry['kind'], string> = {
  location: 'Location',
  'tour-guide': 'Tour guide',
  rental: 'Rental',
};

function KindIcon({ kind }: { kind: WishlistEntry['kind'] }) {
  if (kind === 'tour-guide') {
    return (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="9" />
        <path d="m8.5 12.2 2.4 2.4 4.6-4.9" />
      </svg>
    );
  }

  if (kind === 'rental') {
    return (
      <svg {...iconProps}>
        <path d="m4 14 1.8-5.1A2 2 0 0 1 7.7 7.5h8.6a2 2 0 0 1 1.9 1.4L20 14v4h-2v-2H6v2H4z" />
        <path d="M4.5 13.5h15" />
      </svg>
    );
  }

  return (
    <svg {...iconProps}>
      <path d="M12 21s7-5.6 7-11a7 7 0 0 0-14 0c0 5.4 7 11 7 11Z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

export default function WishlistCard({ item, removing, onRemove }: WishlistCardProps) {
  const href = wishlistHref(item);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[1.25rem] border border-[#e3eaf6] bg-white shadow-[0_12px_30px_rgba(15,23,42,0.06)]">
      <button
        type="button"
        onClick={() => onRemove(item)}
        disabled={removing}
        aria-label={`Remove ${item.name} from wishlist`}
        title="Remove from wishlist"
        className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-[0_6px_16px_rgba(15,23,42,0.18)] transition hover:scale-105 disabled:opacity-60"
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] fill-[#c4161c] stroke-[#c4161c]" strokeWidth="1.8" aria-hidden="true">
          <path d="M12 20.5s-7.5-4.4-9-8.2C1.7 9.4 3.9 5 8.5 5c2 0 3.1 1.1 3.5 2.1.4-1 1.5-2.1 3.5-2.1 4.6 0 6.8 4.4 5.5 7.3-1.5 3.8-9 8.2-9 8.2Z" />
        </svg>
      </button>

      <Link href={href} className="flex flex-1 flex-col">
        <div className="relative h-[150px] w-full overflow-hidden bg-[#edf3ff]">
          {item.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.image}
              alt={item.name}
              className={[
                'h-full w-full transition-transform duration-500 group-hover:scale-105',
                item.kind === 'rental' ? 'object-contain bg-white p-4' : 'object-cover',
                item.kind === 'tour-guide' ? 'object-top' : '',
              ].join(' ')}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-5xl font-black text-[#40506f]/50" aria-hidden="true">
              {item.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#071a34]/45 to-transparent" />

          <span className="absolute left-3 top-3 rounded-md bg-[#001a43]/85 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
            {KIND_BADGE[item.kind]}
          </span>
          <span
            className={[
              'absolute bottom-3 left-3 max-w-[85%] truncate rounded-md px-2.5 py-1 text-[0.68rem] font-semibold text-white backdrop-blur-sm',
              item.kind === 'tour-guide' ? 'bg-[#0f9d58]/90' : 'bg-[#1f2d4a]/85',
            ].join(' ')}
          >
            {item.tag}
          </span>
        </div>

        <div className="flex flex-1 flex-col px-4 pb-4 pt-3">
          <div className="flex items-center justify-between gap-2 text-[0.72rem]">
            {item.reviews > 0 ? (
              <span className="flex items-center gap-1 font-bold text-[#8a5a00]">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-[#8a5a00]" aria-hidden="true">
                  <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9L12 2.5Z" />
                </svg>
                {item.rating.toFixed(1)}
                <span className="font-medium text-[#6d7280]">({item.reviews})</span>
              </span>
              ) : (
              <span className="font-semibold text-[#6d7280]">{item.kind === 'location' ? 'Destination' : 'No reviews yet'}</span>
            )}
            <span className="flex min-w-0 items-center gap-1 font-medium text-[#6d7280]">
              <KindIcon kind={item.kind} />
              <span className="truncate">{item.place}</span>
            </span>
          </div>

          <h3 className="mt-2 truncate text-[1.15rem] font-black tracking-[-0.03em] text-[#001a43]">{item.name}</h3>
          <p className="mt-1 line-clamp-2 text-[0.72rem] font-semibold leading-snug text-[#3d4455]">{item.subtitle}</p>
        </div>
      </Link>
    </article>
  );
}
