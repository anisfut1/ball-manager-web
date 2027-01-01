"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Megaphone, Shirt } from "lucide-react";
import { PageHeader, SectionHeader } from "@/components/ui/PageHeader";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { LicensedAccessGate } from "@/features/licensed-access/LicensedAccessGate";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";
import { listPublicTeams } from "@/lib/api/publicMatches";
import { getPublicHome } from "@/lib/api/publicHome";
import { getDeviceTokens } from "@/lib/publicToken";
import { teamDisplayName } from "./labels";

interface MyTeam {
  id: string;
  name: string;
  coach: boolean;
  /** Prénoms concernés sur l'appareil (« Lina, Hugo ») quand il y a plusieurs personnes. */
  who: string[];
}

/** Équipes des personnes de l'appareil, équipes coachées d'abord. Une seule → page de l'équipe directement. */
export function collectTeams(homes: { licencie: { firstName: string }; teams: { id: string; name: string; relation: string }[] }[]): MyTeam[] {
  const byId = new Map<string, MyTeam>();
  for (const home of homes) {
    for (const t of home.teams) {
      const current = byId.get(t.id) ?? { id: t.id, name: t.name, coach: false, who: [] };
      if (t.relation === "COACH") current.coach = true;
      if (!current.who.includes(home.licencie.firstName)) current.who.push(home.licencie.firstName);
      byId.set(t.id, current);
    }
  }
  return [...byId.values()].sort((a, b) => Number(b.coach) - Number(a.coach) || a.name.localeCompare(b.name, "fr", { numeric: true }));
}

/** Onglet « Équipe » de la barre du bas (retour du club, 2026-10-10). */
export function PublicTeamsApp({ clubSlug }: { clubSlug: string; clubName: string }) {
  const { identity } = usePublicIdentity();
  const router = useRouter();
  const token = identity?.token;
  const isAdmin = identity?.isClubAdmin ?? false;
  const [state, setState] = useState<{ teams: MyTeam[] | null; others: { id: string; name: string }[]; error: string | null }>({ teams: null, others: [], error: null });

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const tokens = [...new Set([token, ...getDeviceTokens(clubSlug)])];
    // Un lien invalide de l'appareil n'empêche pas d'afficher les autres équipes.
    // Administrateur : les autres équipes du club (une panne de cette liste ne cache pas les siennes).
    const all = isAdmin ? listPublicTeams(clubSlug).catch(() => []) : Promise.resolve([]);
    Promise.all([Promise.allSettled(tokens.map((t) => getPublicHome(clubSlug, t))), all]).then(([results, clubTeams]) => {
      if (cancelled) return;
      const homes = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      if (!homes.length) return setState({ teams: null, others: [], error: "Tes équipes sont indisponibles pour le moment." });
      const teams = collectTeams(homes);
      const mine = new Set(teams.map((t) => t.id));
      const others = clubTeams.filter((t) => t.active && !mine.has(t.id)).map((t) => ({ id: t.id, name: teamDisplayName(t) })).sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
      if (teams.length === 1 && others.length === 0) router.replace(`/public/${clubSlug}/equipes/${teams[0]!.id}`);
      setState({ teams, others, error: null });
    });
    return () => {
      cancelled = true;
    };
  }, [clubSlug, isAdmin, router, token]);

  if (identity === undefined) return <ListSkeleton rows={4} />;
  if (identity === null) return <LicensedAccessGate module="team" />;
  if (state.error) return <ErrorState title="Équipes indisponibles" description={state.error} />;
  if (!state.teams || (state.teams.length === 1 && state.others.length === 0)) return <ListSkeleton rows={4} />;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Mes équipes" description="Prochain match, entraînements et effectif" />
      {state.teams.length === 0 ? (
        <EmptyState title="Aucune équipe" description="Aucune équipe n'est encore associée à ton profil. Préviens le club." />
      ) : (
        <ul className="stagger flex flex-col gap-2">
          {state.teams.map((t) => (
            <li key={t.id}>
              <TeamLink href={`/public/${clubSlug}/equipes/${t.id}`} name={t.name} detail={t.coach ? "Tu coaches cette équipe" : t.who.join(", ")} coach={t.coach} />
            </li>
          ))}
        </ul>
      )}
      {state.others.length ? (
        <section aria-labelledby="autres-equipes" className="flex flex-col gap-3">
          <SectionHeader id="autres-equipes" title="Toutes les équipes" description="Visibles parce que tu es administrateur du club" />
          <ul className="flex flex-col gap-2">
            {state.others.map((t) => (
              <li key={t.id}>
                <TeamLink href={`/public/${clubSlug}/equipes/${t.id}`} name={t.name} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function TeamLink({ href, name, detail, coach = false }: { href: string; name: string; detail?: string; coach?: boolean }) {
  return (
    <Link href={href} className="flex min-h-14 items-center gap-3 rounded-[var(--radius-md)] border border-border bg-surface-raised px-4 py-3 shadow-1 transition-colors hover:bg-surface-muted [&_svg]:size-4">
      {coach ? <Megaphone aria-hidden className="text-info" /> : <Shirt aria-hidden className="text-subtle" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium text-foreground">{name}</span>
        {detail ? <span className="type-meta block truncate">{detail}</span> : null}
      </span>
      <ChevronRight aria-hidden className="text-muted" />
    </Link>
  );
}
