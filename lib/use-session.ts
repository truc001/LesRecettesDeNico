"use client";

import { useCallback, useEffect, useState } from "react";

export type SessionUser = { name: string };
/** Why the visitor left for Google: lets the page react once they are back. */
export type AuthIntent = "admin" | "share";

const INTENT_KEY = "nico-auth-intent";

/** Leaves for Google sign-in; the server brings the visitor back to this page. */
export function startGoogleSignIn(intent: AuthIntent) {
  try { sessionStorage.setItem(INTENT_KEY, intent); } catch { /* The sign-in still works, without the follow-up. */ }
  const next = `${window.location.pathname}${window.location.search}`;
  // A full page load on purpose: the API route redirects to Google, which the client router cannot follow.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/api/auth/google?next=${encodeURIComponent(next)}`);
}

/** The intent saved before leaving for Google, read once. */
function takeAuthIntent(): AuthIntent | null {
  try {
    const intent = sessionStorage.getItem(INTENT_KEY);
    sessionStorage.removeItem(INTENT_KEY);
    return intent === "admin" || intent === "share" ? intent : null;
  } catch { return null; }
}

/** Signed-in Google user, and whether the server treats them as the administrator. */
export function useSession() {
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [returnedFrom, setReturnedFrom] = useState<AuthIntent | null>(null);
  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => response.json() as Promise<{ user?: SessionUser | null; isAdmin?: boolean }>)
      .catch(() => ({ user: null, isAdmin: false }))
      .then((data) => {
        if (!active) return;
        setCurrentUser(data.user ?? null);
        setIsAdmin(Boolean(data.isAdmin));
        setReturnedFrom(takeAuthIntent());
      });
    return () => { active = false; };
  }, []);
  const signOut = useCallback(async () => {
    try { await fetch("/api/auth/session", { method: "DELETE" }); }
    finally { setCurrentUser(null); setIsAdmin(false); }
  }, []);
  /** Marks the return from Google as handled. */
  const clearReturn = useCallback(() => setReturnedFrom(null), []);
  return { currentUser, isAdmin, signOut, returnedFrom, clearReturn };
}
