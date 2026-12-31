"use client";

import { useEffect, useState } from "react";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";
import { getPublicHome } from "@/lib/api/publicHome";

const NONE: string[] = [];

/**
 * Équipes jouées ou coachées par la personne ouverte sur l'Accueil : en tête du panneau de filtre. Raccourci seulement :
 * un visiteur, une personne sans équipe ou une panne ne donnent rien.
 */
export function useMyTeams(clubSlug: string): string[] {
  const { identity } = usePublicIdentity();
  const token = identity?.token;
  const [mine, setMine] = useState<{ token: string; ids: string[] } | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getPublicHome(clubSlug, token)
      .then((home) => !cancelled && setMine({ token, ids: home.teams.map((t) => t.id) }))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [clubSlug, token]);

  // Pendant un changement de personne, jamais les équipes de la précédente.
  return mine && mine.token === token ? mine.ids : NONE;
}
