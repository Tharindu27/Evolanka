"use client";

import Link from "next/link";

export function AdminBrand() {
  return (
    <>
      <Link href="/" className="flex items-center gap-2 text-xl font-black uppercase tracking-tight text-on-surface">
        EVOLANKA
        <span className="h-2.5 w-2.5 rounded-full bg-[#c9a227]" aria-hidden="true" />
      </Link>
      <span className="hidden whitespace-nowrap text-[10px] font-bold uppercase tracking-wider text-on-surface-variant sm:inline">Admin Portal</span>
    </>
  );
}

interface AdminTopbarProps {
  onOpenMenu: () => void;
}

// Small screens only: on large screens the logo sits at the top of the sidebar instead.
export default function AdminTopbar({ onOpenMenu }: AdminTopbarProps) {
  return (
    <header className="sticky top-0 z-50 flex h-16 w-full items-center justify-between bg-surface-container-lowest/90 pr-4 backdrop-blur-md sm:pr-5 lg:hidden">
      <div className="flex h-full w-auto shrink-0 items-center gap-3 px-4 sm:px-5">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation"
          className="rounded-full p-2 text-on-surface-variant transition hover:bg-surface-container-high hover:text-on-surface"
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">menu</span>
        </button>
        <AdminBrand />
      </div>

    </header>
  );
}
