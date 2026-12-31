import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PersonAvatar } from "@/components/ui/Avatar";
import { cn } from "@/components/ui/cn";
import type { MatchDetailsDto } from "@/lib/api/matches";
import { formatSecondsPlayed } from "./labels";

type StatRow = MatchDetailsDto["stats"][number];

/**
 * Stats d'une équipe, pensées mobile d'abord (retour du club, 2026-10-08 :
 * "plutôt des cartes avec la photo du joueur", puis "un truc UX friendly,
 * vue d'ensemble, natif mobile, simple") :
 *  - top 3 marqueurs, photo et points ;
 *  - toute l'équipe en liste, meilleur marqueur d'abord : photo, nom, points
 *    en grand, le reste en une ligne — lisible d'un coup d'œil, sans
 *    défilement horizontal.
 * Photo seulement si la fiche joueur en a une (espace club) ; sinon initiales.
 */
export function PlayerStatCards({ rows, playerBasePath }: { rows: StatRow[]; playerBasePath?: string }) {
  const sorted = [...rows].sort((a, b) => (b.points ?? -1) - (a.points ?? -1) || (b.secondsPlayed ?? 0) - (a.secondsPlayed ?? 0));
  const total = (pick: (r: StatRow) => number | null) => rows.reduce((sum, r) => sum + (pick(r) ?? 0), 0);

  // Top 3 marqueurs uniquement (retour du club, 2026-10-08 : "juste le top 3 scoreurs, c'est tout").
  const highlights = sorted
    .filter((r) => (r.points ?? 0) > 0)
    .slice(0, 3)
    .map((row, index) => ({ label: `${index + 1}${index === 0 ? "er" : "e"} marqueur`, row }));

  return (
    <div className="flex flex-col gap-3">
      <dl className="surface-card grid grid-cols-3 divide-x divide-border py-5 text-center">
        <TeamTotal label="points" value={total((r) => r.points)} />
        <TeamTotal label="tirs à 3 points" value={total((r) => r.threePointsMade)} />
        <TeamTotal label="lancers francs" value={total((r) => r.freeThrowsMade)} />
      </dl>

      {highlights.length > 0 ? (
        <section aria-label="Top 3 marqueurs" className="surface-card flex flex-col gap-3.5 px-3.5 pb-3.5 pt-5">
          <h4 className="px-1.5 text-lg font-semibold tracking-[-0.024em] text-foreground">Top 3 marqueurs</h4>
          <ul className="grid grid-cols-3 gap-2">
            {highlights.map((h) => (
              <li key={h.label} className="min-w-0">
                <Highlight label={h.label} row={h.row} href={linkFor(h.row, playerBasePath)} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ul className="surface-card divide-y divide-border overflow-hidden" aria-label="Statistiques par joueur">
        {sorted.map((row) => (
          <li key={row.participantId}>
            <PlayerRow row={row} href={linkFor(row, playerBasePath)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function linkFor(row: StatRow, playerBasePath?: string): string | null {
  return playerBasePath && row.licencieId ? `${playerBasePath}/${row.licencieId}` : null;
}

function displayName(row: StatRow): string {
  return `${row.firstName?.trim() ?? ""} ${row.lastName?.trim() ?? ""}`.trim() || "Joueur·se";
}

function TeamTotal({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse gap-1 px-1">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="type-numeric text-[2.125rem] font-semibold leading-none tracking-[-0.05em] text-foreground">{value}</dd>
    </div>
  );
}

/** Un des trois meilleurs marqueurs : la photo, les points, le nom. */
function Highlight({ label, row, href }: { label: string; row: StatRow; href: string | null }) {
  const name = displayName(row);
  const className = "flex h-full flex-col items-center rounded-[20px] bg-surface-muted px-2 pb-3.5 pt-4 text-center";
  const body = (
    <>
      <span className="sr-only">{label} : </span>
      <PersonAvatar name={name} src={row.photoUrl} size="xl" />
      <span className="type-numeric mt-2.5 text-[1.625rem] font-semibold leading-none tracking-[-0.05em] text-foreground">{row.points}</span>
      <span className="mt-1 text-[13px] text-muted">points</span>
      <span className="mt-1.5 max-w-full truncate text-sm font-semibold text-foreground">
        <span className="sr-only">n° {row.jerseyNumber ?? "?"} </span>
        {row.firstName?.trim() || name}
      </span>
    </>
  );
  return href ? (
    <Link href={href} className={cn(className, "transition-colors hover:bg-surface-sunken")}>
      {body}
    </Link>
  ) : (
    <article className={className}>{body}</article>
  );
}

function PlayerRow({ row, href }: { row: StatRow; href: string | null }) {
  const name = displayName(row);
  const content = (
    <div className={cn("flex min-h-16 items-center gap-3 px-4 py-3 sm:px-5", href && "transition-colors hover:bg-surface-hover")}>
      <PersonAvatar name={name} src={row.photoUrl} size="md" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-foreground">
          <span className="type-numeric mr-1.5 font-normal text-muted">{row.jerseyNumber ?? "?"}</span>
          {name}
        </p>
        <p className="type-numeric text-[13px] text-muted">
          {formatSecondsPlayed(row.secondsPlayed)}, {row.threePointsMade ?? "—"} × 3 pts, {row.twoPointsInteriorMade ?? "—"} int., {row.twoPointsExteriorMade ?? "—"} ext., {row.freeThrowsMade ?? "—"} LF, {row.foulsCommitted ?? "—"} f.
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end">
        <span className="type-numeric text-xl font-semibold leading-none text-foreground">{row.points ?? "—"}</span>
        <span className="mt-1 text-[13px] text-muted">pts</span>
      </div>
      {href ? <ChevronRight aria-hidden strokeWidth={1.8} className="size-4 shrink-0 text-subtle" /> : null}
    </div>
  );
  return href ? (
    <Link href={href} className="block">
      {content}
    </Link>
  ) : (
    content
  );
}
