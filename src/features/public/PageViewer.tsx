"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Eye } from "lucide-react";
import { getAccountAccessToken } from "@/lib/account/client";
import type { PublicViewer } from "@/lib/api/publicViewerState";
import { usePublicIdentity } from "./PublicIdentityProvider";
import { refreshOnce } from "./refresh-once";

/**
 * À poser sur chaque page qui montre des personnes, avec l'état pour lequel
 * ELLE a été rendue. Dit pourquoi les noms sont abrégés, et remet l'en-tête et
 * la page d'accord : en changeant de page, Next garde l'en-tête d'avant, alors
 * qu'on a pu se connecter ou se déconnecter dans un autre onglet, ou que le
 * jeton d'une heure a expiré (seul le navigateur sait le renouveler).
 */
export function PageViewer({ viewer, showNote = true }: { viewer: PublicViewer | null; showNote?: boolean }) {
  const { identity, viewer: header, clubSlug } = usePublicIdentity();
  const router = useRouter();
  const memberInBrowser = Boolean(identity);
  const differs = viewer !== null && header !== null && (viewer.isMember !== header.isMember || (viewer.account?.email ?? null) !== (header.account?.email ?? null));
  const outdated = memberInBrowser && !viewer?.isMember;

  useEffect(() => {
    if (!differs && !outdated) return;
    let cancelled = false;
    void (outdated ? getAccountAccessToken(clubSlug) : Promise.resolve(null)).then(() => {
      if (!cancelled) refreshOnce(() => router.refresh());
    });
    return () => {
      cancelled = true;
    };
  }, [differs, outdated, clubSlug, router]);

  // Rien pour un membre, ni quand on ne sait pas encore, ni si le navigateur est en train de remettre la page à jour.
  if (!showNote || !viewer || viewer.isMember || memberInBrowser) return null;
  return (
    <p className="flex items-center gap-2 text-[13px] text-muted">
      <Eye aria-hidden strokeWidth={1.5} className="size-4 shrink-0" />
      {viewer.isPending
        ? "Noms abrégés et sans photo tant que le club n'a pas validé ton compte"
        : viewer.account
          ? "Noms abrégés et sans photo : ton compte n'est pas rattaché à ce club"
          : "Noms abrégés et sans photo pour les visiteurs"}
    </p>
  );
}
