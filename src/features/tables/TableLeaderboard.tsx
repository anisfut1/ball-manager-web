import Link from "next/link";
import { ChevronRight, ClipboardList } from "lucide-react";
import { PersonAvatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/States";
import { cn } from "@/components/ui/cn";
import type { TableLeaderboardDto, TableLeaderboardEntryDto } from "@/lib/api/publicTables";
import { Podium } from "./Podium";
import { roleTally } from "./role-labels";

/** « 38 tables tenues cette saison. Merci à toutes et tous » : sous le titre de la page. */
export function leaderboardSummary({ totalDone }: Pick<TableLeaderboardDto, "totalDone">): string | undefined {
  if (totalDone === 0) return undefined;
  const s = totalDone > 1 ? "s" : "";
  return `${totalDone} table${s} tenue${s} cette saison. Merci à toutes et tous`;
}

/**
 * Classement des tables de marque (retour du club, 2026-10-08 : « visible de
 * tous, top 3 en surbrillance avec leur tête »). Podium en verre pour les trois
 * premiers, puis la liste : dessous sur téléphone, à droite sur ordinateur. Ex æquo = même rang, donné
 * par l'API. `playerBasePath` : lien vers la fiche joueur (publique ou club) ; absent = aucun lien (visiteur anonyme : l'identifiant d'un mineur est aléatoire et mène à une 404). Clés par position : des entrées réduites peuvent partager un nom.
 */
export function TableLeaderboard({ leaderboard, playerBasePath }: { leaderboard: TableLeaderboardDto; playerBasePath?: string }) {
  const { entries } = leaderboard;
  if (entries.length === 0) {
    return <EmptyState icon={<ClipboardList />} title="Pas encore de table tenue cette saison" description="Le classement apparaîtra dès les premières tables de marque passées" />;
  }

  const rest = entries.slice(3);
  const hrefOf = (e: TableLeaderboardEntryDto) => (playerBasePath ? `${playerBasePath}/${e.licencie.id}` : null);

  return (
    <div className={cn("flex flex-col gap-4 lg:gap-6", rest.length > 0 && "lg:grid lg:grid-cols-[26rem_minmax(0,1fr)] lg:items-start")}>
      <div className={cn("mx-auto w-full max-w-[26rem]", rest.length > 0 && "lg:sticky lg:top-24")}>
        <Podium entries={entries.slice(0, 3)} hrefOf={hrefOf} />
      </div>
      {rest.length > 0 ? (
        <ol className="surface-card overflow-hidden px-4 sm:px-5" aria-label="Suite du classement">
          {rest.map((e, i) => (
            <li key={`rest-${i}`} className="border-t border-border first:border-t-0">
              <Row entry={e} href={hrefOf(e)} />
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

function Row({ entry, href }: { entry: TableLeaderboardEntryDto; href: string | null }) {
  const name = `${entry.licencie.firstName} ${entry.licencie.lastName}`;
  const detail = [roleTally(entry.byRole), entry.upcoming > 0 ? `${entry.upcoming} à venir` : null].filter(Boolean).join(", ");
  const content = (
    <>
      <span className="type-numeric w-6 shrink-0 text-center text-[15px] text-muted">
        {entry.rank}
        <span className="sr-only">{entry.rank === 1 ? "re" : "e"} place</span>
      </span>
      <PersonAvatar name={name} src={entry.licencie.photoUrl} size="md" />
      <span className="min-w-0 flex-1">
        <span className="text-reflow block text-[15px] font-semibold text-foreground">{name}</span>
        {detail ? <span className="text-reflow block text-[13px] text-muted">{detail}</span> : null}
      </span>
      <span className="type-numeric shrink-0 text-xl leading-none text-foreground">
        {entry.done}
        <span className="sr-only"> table{entry.done > 1 ? "s" : ""}</span>
      </span>
      {href ? <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" /> : null}
    </>
  );
  const row = "flex min-h-16 items-center gap-3 py-3";
  return href ? (
    <Link href={href} className={cn("row-link", row)}>
      {content}
    </Link>
  ) : (
    <div className={row}>{content}</div>
  );
}
