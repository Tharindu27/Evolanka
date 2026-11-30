import type { PostStat } from '@/data/customer-post-data';

type PostProfileHeaderProps = {
  name: string;
  avatarUrl: string | null;
  coverImage: string;
  bio: string;
  memberSince: string;
  stats: PostStat[];
  // Which image is being uploaded or removed right now.
  busy: 'avatar' | 'cover' | null;
  error?: string;
  onAvatarChange: (file: File) => void;
  onAvatarRemove: () => void;
  onCoverChange: (file: File) => void;
  onCoverRemove: () => void;
  memberLabel?: string;
};

const iconProps = {
  viewBox: '0 0 24 24',
  className: 'h-3.5 w-3.5 stroke-current',
  fill: 'none',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

const trashPath = 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3';

export default function PostProfileHeader({
  name,
  avatarUrl,
  coverImage,
  bio,
  memberSince,
  stats,
  busy,
  error,
  onAvatarChange,
  onAvatarRemove,
  onCoverChange,
  onCoverRemove,
  memberLabel = 'Traveler Member',
}: PostProfileHeaderProps) {
  const pick = (callback: (file: File) => void) => (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) callback(file);
    event.target.value = '';
  };

  return (
    <section className="overflow-hidden rounded-[22px] border border-[#dfe4f2] bg-white shadow-[0_18px_45px_rgba(0,26,67,0.08)]">
      <div className="relative h-[200px] w-full bg-gradient-to-br from-[#dfe9ff] to-[#f3f7ff]">
        {coverImage ? <img src={coverImage} alt="Profile cover" className="h-full w-full object-cover" /> : null}

        <div className="absolute right-4 top-4 flex items-center gap-2">
          <label
            aria-disabled={busy !== null}
            className="btn-primary inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/60 bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#001a43] shadow-sm backdrop-blur-sm transition focus-within:ring-2 focus-within:ring-white hover:bg-white aria-disabled:pointer-events-none aria-disabled:opacity-60"
          >
            <svg {...iconProps}>
              <rect x="3" y="6" width="18" height="14" rx="2" />
              <path d="M8 6l1.5-2h5L16 6" />
              <circle cx="12" cy="13" r="3.2" />
            </svg>
            {busy === 'cover' ? 'Saving...' : coverImage ? 'Edit Cover' : 'Add Cover'}
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy !== null} className="sr-only" onChange={pick(onCoverChange)} />
          </label>

          {coverImage ? (
            <button
              type="button"
              aria-label="Delete cover photo"
              title="Delete cover photo"
              disabled={busy !== null}
              onClick={onCoverRemove}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/60 bg-white/90 text-[#c4161c] shadow-sm backdrop-blur-sm transition hover:bg-[#c4161c] hover:text-white disabled:opacity-60"
            >
              <svg {...iconProps}>
                <path d={trashPath} />
              </svg>
            </button>
          ) : null}
        </div>
      </div>

      <div className="px-6 pb-6">
        <div className="flex items-start gap-4">
          <div className="relative -mt-12 flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-[#eef3ff] shadow-inner ring-4 ring-white">
            {avatarUrl ? (
              <img src={avatarUrl} alt={name} className="h-[4.75rem] w-[4.75rem] rounded-full object-cover" />
            ) : (
              <div className="flex h-[4.75rem] w-[4.75rem] items-center justify-center rounded-full bg-[radial-gradient(circle_at_30%_30%,#f9d2a1,#d99162_45%,#a85a3d_75%)] text-[2.2rem] text-[#2b1d16]">
                {name.charAt(0).toUpperCase()}
              </div>
            )}
            {busy === 'avatar' ? (
              <span className="absolute inset-0 flex items-center justify-center rounded-full bg-white/70 text-[0.65rem] font-bold text-[#001a43]">Saving...</span>
            ) : null}
            <label
              aria-label={avatarUrl ? 'Change profile photo' : 'Add profile photo'}
              title={avatarUrl ? 'Change profile photo' : 'Add profile photo'}
              aria-disabled={busy !== null}
              className="absolute -bottom-0.5 right-0.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#001a43] text-white focus-within:ring-2 focus-within:ring-[#0d4abe] aria-disabled:pointer-events-none aria-disabled:opacity-60"
            >
              <svg {...iconProps}>
                <rect x="3" y="6" width="18" height="14" rx="2" />
                <circle cx="12" cy="13" r="3.2" />
              </svg>
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy !== null} className="sr-only" onChange={pick(onAvatarChange)} />
            </label>
            {avatarUrl ? (
              <button
                type="button"
                aria-label="Remove profile photo"
                title="Remove profile photo"
                disabled={busy !== null}
                onClick={onAvatarRemove}
                className="absolute -bottom-0.5 left-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-white text-[#c4161c] shadow transition hover:bg-[#c4161c] hover:text-white disabled:opacity-60"
              >
                <svg {...iconProps}>
                  <path d={trashPath} />
                </svg>
              </button>
            ) : null}
          </div>

          <div className="pt-4">
            <h2 className="text-[1.7rem] font-black tracking-[-0.05em] text-[#001a43]">{name}</h2>
            <p className="brand-page-subtitle mt-1 text-xs">
              {memberLabel}
              {memberSince ? <> &middot; Registered on EVOLANKA since {memberSince}</> : null}
            </p>
          </div>
        </div>

        {error ? (
          <p role="alert" className="mt-4 rounded-xl border border-[#f4c7c7] bg-[#fff5f5] px-4 py-2.5 text-xs font-semibold text-[#c4161c]">
            {error}
          </p>
        ) : null}

        {bio ? <p className="brand-page-subtitle mt-5 whitespace-pre-line text-sm leading-relaxed">{bio}</p> : null}

        <div className="mt-5 grid grid-cols-2 gap-y-4 rounded-4xl border border-[#001a43] bg-[#ffffff] py-4 sm:grid-cols-3">
          {stats.map((stat, index) => (
            <div key={stat.label} className={['text-center', index > 0 ? 'sm:border-l sm:border-[#d6e0f3]' : ''].join(' ')}>
              <div className={['text-lg font-black tracking-[-0.03em]', stat.highlight ? 'brand-secondary-text' : 'text-[#001a43]'].join(' ')}>
                {stat.value}
              </div>
              <div className="mt-0.5 text-[0.68rem] font-medium text-[#6d7280]">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
