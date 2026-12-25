"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { cn } from "@/components/ui/cn";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";
import { getPublicHome } from "@/lib/api/publicHome";

interface TeamLink {
  id: string;
  label: string;
  active: boolean;
  /** Filtre sur cette équipe, ou l'enlève si elle est déjà choisie. */
  href: string;
}

/**
 * « Mes équipes » : un appui pour ne voir que l'équipe jouée ou coachée par
 * la personne ouverte sur l'Accueil. Raccourci seulement : ni visiteur, ni
 * personne sans équipe, ni panne n'affiche quoi que ce soit, et le filtre
 * par équipe reste disponible.
 */
export function MyTeamsFilter({ clubSlug, teams }: { clubSlug: string; teams: TeamLink[] }) {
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
  const shown = mine && mine.token === token ? teams.filter((t) => mine.ids.includes(t.id)) : [];
  if (shown.length === 0) return null;
  return (
    <nav aria-label="Mes équipes" className="-mx-4 -mt-4 flex items-center gap-3 px-4 sm:mx-0 sm:px-0">
      <span aria-hidden className="type-meta shrink-0">
        Mes équipes
      </span>
      <ul className="scrollbar-none flex min-w-0 gap-2 overflow-x-auto">
        {shown.map((t) => (
          <li key={t.id} className="shrink-0">
            <Link
              href={t.href}
              scroll={false}
              aria-current={t.active ? "true" : undefined}
              className={cn("inline-flex h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40 sm:h-9", t.active ? "border-foreground bg-foreground text-surface-raised" : "border-border-strong bg-surface-raised text-foreground hover:bg-surface-hover")}
            >
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
