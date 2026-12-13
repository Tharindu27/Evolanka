// Four photos standing in a zig-zag down the right of the hero. When the page opens they fade in one after another
// and then stay (see `.zigzag-card` in globals.css).
export type ZigzagPhoto = { image: string; label: string };

export default function ZigzagGallery({ photos }: { photos: ZigzagPhoto[] }) {
  return (
    <div aria-hidden="true" className="flex h-full w-[440px] flex-col justify-between py-6 pr-6 xl:w-[480px] xl:pr-8">
      {photos.slice(0, 4).map((photo, index) => {
        const leansRight = index % 2 === 0;
        return (
          <div
            key={photo.image}
            data-step={index}
            className={`zigzag-card relative min-h-0 w-60 flex-1 xl:w-64 ${leansRight ? 'ml-auto rotate-[5deg]' : 'mr-auto -rotate-[5deg]'} ${
              index < 3 ? 'mb-3' : ''
            }`}
          >
            <div className="absolute inset-0 overflow-hidden rounded-[26px] border border-white/30 shadow-[0_18px_36px_rgba(0,0,0,0.35)]">
              <img src={photo.image} alt="" className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#001a43]/85 via-transparent to-transparent" />
              <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-white backdrop-blur-md">
                <span className="h-1.5 w-1.5 rounded-full bg-[#ffd977]" />
                {photo.label}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
