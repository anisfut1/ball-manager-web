"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useLatestRef } from "@/components/ui/useLatestRef";

/**
 * Saisie pas encore envoyée (REGLES_UI.md §6) : un lien de la page demande avant de partir, et le navigateur avant de
 * fermer ou de recharger. Un lien ouvert dans un autre onglet ne perd rien : on ne demande pas.
 */
export function useLeaveGuard(dirty: boolean, ask: () => Promise<boolean>): void {
  const router = useRouter();
  const askRef = useLatestRef(ask);
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.target === "_blank" || link.origin !== window.location.origin || link.pathname === window.location.pathname) return;
      event.preventDefault();
      event.stopPropagation();
      void askRef.current().then((leave) => leave && router.push(`${link.pathname}${link.search}${link.hash}`));
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, askRef, router]);
}
