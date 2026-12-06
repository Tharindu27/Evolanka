"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { logout, type AuthRole } from "@/lib/api";

// Same destinations as the navbar's account menu.
const afterSignOut: Record<AuthRole, string> = {
  tourist: "/",
  provider: "/provider/main-page/home",
};

// Asks once, then clears the session for this role and leaves the account pages.
export default function SignOutButton({
  role,
  className,
  children,
}: {
  role: AuthRole;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const onKey = (event: KeyboardEvent) =>
      event.key === "Escape" && setConfirming(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [confirming]);

  const signOut = () => {
    logout(role);
    setConfirming(false);
    router.replace(afterSignOut[role]);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className={className}
      >
        {children}
      </button>

      {/* Rendered on <body> so no sidebar or card can sit above it or clip it. */}
      {confirming && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="sign-out-title"
              className="fixed inset-0 z-[1000] flex items-center justify-center p-4 backdrop-blur-sm"
              style={{ backgroundColor: "rgba(0, 26, 67, 0.45)" }}
              onClick={(event) =>
                event.target === event.currentTarget && setConfirming(false)
              }
            >
              <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#fff1f1] text-[#d24d50]">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-6 w-6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    aria-hidden="true"
                  >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <path d="m16 17 5-5-5-5M21 12H9" />
                  </svg>
                </span>
                <h2
                  id="sign-out-title"
                  className="mt-4 text-lg font-bold text-[#001a43]"
                >
                  Sign out?
                </h2>
                <p className="mt-1 text-sm text-[#566277]">
                  You&apos;ll need to sign in again to use your{" "}
                  {role === "provider" ? "provider account" : "account"}.
                </p>
                <div className="mt-6 flex gap-3">
                  <button
                    type="button"
                    autoFocus
                    onClick={() => setConfirming(false)}
                    className="flex-1 rounded-xl border border-[#dfe4f2] py-2.5 text-sm font-semibold text-[#3d4455] transition hover:bg-[#f4f6fb]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={signOut}
                    className="flex-1 rounded-xl py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(210,77,80,0.8)] transition hover:brightness-95"
                    style={{ backgroundColor: "#d24d50", color: "#ffffff" }}
                  >
                    Sign out
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
