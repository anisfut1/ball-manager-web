"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Vote } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";
import { getDeviceTokens } from "@/lib/publicToken";
import { teamPollsHref } from "./model";
import { TeamPollRow } from "./TeamPollRow";
import { useTeamPollList } from "./TeamPollsApp";

/** Au-delà, « Tout voir » (comme dans l'app). */
const SECTION_MAX = 3;
const LINK = "inline-flex items-center gap-1 text-sm font-medium text-accent-text hover:underline [&_svg]:size-4";

/** « Sondages de l'équipe » sur la page de l'équipe : à n'afficher que si l'API dit `canManage`. */
export function TeamPollsSection({ clubSlug, teamId, timezone }: { clubSlug: string; teamId: string; timezone: string }) {
  const { identity } = usePublicIdentity();
  if (!identity) return null;
  return <Section key={identity.token} clubSlug={clubSlug} teamId={teamId} timezone={timezone} activeToken={identity.token} />;
}

function Section({ clubSlug, teamId, timezone, activeToken }: { clubSlug: string; teamId: string; timezone: string; activeToken: string }) {
  const tokens = useMemo(() => [...new Set([activeToken, ...getDeviceTokens(clubSlug)])], [clubSlug, activeToken]);
  const { polls: all, error, retry } = useTeamPollList(clubSlug, tokens);
  const polls = all?.filter((p) => p.teams.some((t) => t.id === teamId)) ?? null;
  return (
    <Card padded={false} className="overflow-hidden lg:col-span-2">
      <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4 sm:px-5">
        <h2 className="type-eyebrow flex items-center gap-1.5 [&_svg]:size-3.5">
          <Vote aria-hidden /> Sondages de l&apos;équipe
        </h2>
        <Link href={teamPollsHref(clubSlug, `/nouveau?equipe=${teamId}`)} aria-label="Nouveau sondage" className={LINK}>
          Nouveau
        </Link>
      </div>
      {error ? (
        <p role="alert" className="px-4 pb-4 text-sm text-danger sm:px-5">
          {error}{" "}
          <button type="button" onClick={retry} className="font-medium underline underline-offset-4">
            Réessayer
          </button>
        </p>
      ) : !polls ? (
        <div className="px-4 pb-4 sm:px-5">
          <Skeleton className="h-16 w-full" />
        </div>
      ) : polls.length === 0 ? (
        <p className="type-meta px-4 pb-4 sm:px-5">Aucun sondage pour l&apos;instant.</p>
      ) : (
        <ul className="divide-y divide-border">
          {polls.slice(0, SECTION_MAX).map((p) => (
            <li key={p.id}>
              <TeamPollRow poll={p} clubSlug={clubSlug} timezone={timezone} showTeams={false} />
            </li>
          ))}
        </ul>
      )}
      {polls && polls.length > SECTION_MAX ? (
        <p className="border-t border-border px-4 py-3 sm:px-5">
          <Link href={teamPollsHref(clubSlug)} className={LINK}>
            Tout voir <ArrowRight aria-hidden />
          </Link>
        </p>
      ) : null}
    </Card>
  );
}
