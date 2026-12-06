"use client";

import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "evolanka-hidden-posts";
const CHANGE_EVENT = "evolanka-hidden-posts-change";

const readHidden = (): string[] => {
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
};

// Posts an admin has hidden; kept in localStorage until the feed has a backend.
export function useHiddenPosts() {
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => setHiddenIds(readHidden());
    sync();
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setHidden = useCallback((postId: string, hidden: boolean) => {
    const current = readHidden().filter((id) => id !== postId);
    const next = hidden ? [...current, postId] : current;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage unavailable: the change simply won't persist.
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return { hiddenIds, hidePost: (postId: string) => setHidden(postId, true), showPost: (postId: string) => setHidden(postId, false) };
}
