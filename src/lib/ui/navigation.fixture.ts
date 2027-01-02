import { useSyncExternalStore } from "react";

/**
 * `next/navigation` pour les tests d'écrans qui gardent leurs vues dans l'adresse : `useSearchParams` suit
 * `history.replaceState`, comme le vrai. À utiliser dans `vi.mock("next/navigation", …)`.
 */
export function navigationMock(pathname: string, router: Record<string, unknown> = {}) {
  const listeners = new Set<() => void>();
  const original = window.history.replaceState.bind(window.history);
  window.history.replaceState = (...args) => {
    original(...args);
    listeners.forEach((listener) => listener());
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };
  const search = () => window.location.search;
  return { useRouter: () => router, usePathname: () => pathname, useSearchParams: () => new URLSearchParams(useSyncExternalStore(subscribe, search)) };
}
