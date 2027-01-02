import Link from "next/link";
import { CountUp } from "@/components/motion/CountUp";
import type { MatchListItemDto } from "@/lib/api/matches";
import { cn } from "@/components/ui/cn";
import { against } from "@/lib/ui/against";
import { displayName } from "@/lib/ui/display-name";
import { matchOutcome, outcomeWord } from "@/features/matches/match-display";
import type { ResultGroup } from "./result-groups";
import { seasonRecord, type SeasonRecord } from "./season-record";

/** Les dernières cases de feuille de marque, de la plus ancienne à la plus récente. */
export function FormStrip({ results, limit = 5, size = "md" }: { results: MatchListItemDto[]; limit?: number; size?: "sm" | "md" }) {
  const recent = results.slice(0, limit).reverse();
  if (recent.length === 0) return <span className="text-muted">–</span>;
  return (
    <span className="inline-flex items-center gap-1" aria-label={`Forme : ${recent.map((m) => (matchOutcome(m) === "win" ? "victoire" : matchOutcome(m) === "loss" ? "défaite" : "nul")).join(", ")}`}>
      {recent.map((m) => {
        const o = matchOutcome(m);
        return (
          <span key={m.id} aria-hidden className="sheet-box" data-shape="dot" data-tone={o === "win" ? "success" : o === "loss" ? "danger" : undefined} style={size === "sm" ? { width: 20, height: 20, fontSize: 11 } : undefined}>
            {o === "win" ? "V" : o === "loss" ? "D" : "N"}
          </span>
        );
      })}
    </span>
  );
}

/** « Plus large victoire +12 contre Étoile du Port » : ouvre ce match. */
export function BestWin({ best, matchBasePath, className }: { best: NonNullable<SeasonRecord["best"]>; matchBasePath: string; className?: string }) {
  return (
    <Link href={`${matchBasePath}/${best.match.id}`} className={cn("text-reflow inline-flex min-h-8 w-fit items-center text-sm text-muted transition-colors hover:text-foreground", className)}>
      <span>
        Plus large victoire <span className="type-numeric text-foreground">+{best.gap}</span> {against(best.match.isHome, best.match.opponentName)}
      </span>
    </Link>
  );
}

/**
 * Le bilan de la saison sur le tableau d'affichage : victoires et défaites
 * de tout le club, la suite des derniers résultats en cases, et le plus
 * gros écart. Les chiffres se comptent à l'ouverture.
 */
export function SeasonBoard({ groups, matchBasePath }: { groups: ResultGroup[]; matchBasePath: string }) {
  const all = groups.flatMap((g) => g.results).sort((a, b) => (b.matchDatetime ?? "").localeCompare(a.matchDatetime ?? ""));
  const { won, lost, played, pct, best } = seasonRecord(all);
  if (played === 0) return null;

  return (
    <section aria-label="Bilan de la saison" className="surface-card enter grid grid-cols-1 gap-8 p-6 sm:p-8 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-end lg:gap-12">
      <div className="flex flex-col gap-2">
        <p className="board-muted text-sm">Bilan du club cette saison</p>
        <p className="type-numeric flex flex-wrap items-baseline gap-x-6 gap-y-2 text-5xl leading-none sm:text-6xl">
          <span className="flex items-baseline gap-2">
            <CountUp value={won} className="text-foreground" />
            <span className="text-base font-normal tracking-normal text-muted">victoire{won > 1 ? "s" : ""}</span>
          </span>
          <span className="flex items-baseline gap-2">
            <CountUp value={lost} className="text-subtle" />
            <span className="text-base font-normal tracking-normal text-muted">défaite{lost > 1 ? "s" : ""}</span>
          </span>
        </p>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="board-muted">Derniers résultats</span>
          <span className="type-numeric text-foreground">
            {pct} % <span className="board-muted">de victoires</span>
          </span>
        </div>
        {/* Une case par match, la plus récente à droite */}
        <div className="stagger flex flex-wrap gap-1">
          {all
            .slice(0, 24)
            .reverse()
            .map((m) => {
              const o = matchOutcome(m);
              return (
                <Link key={m.id} href={`${matchBasePath}/${m.id}`} className="sheet-box" data-shape="dot" data-tone={o === "win" ? "success" : o === "loss" ? "danger" : undefined} title={`${[m.teamName, outcomeWord(o)].filter(Boolean).join(", ")} ${m.scoreHome} : ${m.scoreAway} contre ${displayName(m.opponentName)}`}>
                  {o === "win" ? "V" : o === "loss" ? "D" : "N"}
                </Link>
              );
            })}
        </div>
        {/* Part des victoires : un trait plein, sans dégradé */}
        <div aria-hidden className="h-1 overflow-hidden rounded-full bg-surface-muted">
          <div className="h-full origin-left rounded-full bg-foreground" style={{ transform: `scaleX(${pct / 100})`, transition: "transform 600ms var(--ease-out)" }} />
        </div>
      </div>

      {best ? (
        <Link href={`${matchBasePath}/${best.match.id}`} className="flex flex-col gap-1 rounded-[var(--radius-md)] bg-surface-muted px-4 py-3 transition-colors duration-[var(--duration-base)] hover:bg-surface-sunken">
          <span className="board-muted text-[13px]">Plus large victoire</span>
          <span className="type-numeric text-2xl text-foreground">+{best.gap}</span>
          <span className="board-muted max-w-48 truncate text-[13px]">
            {best.match.teamName ?? "Le club"} contre {displayName(best.match.opponentName)}
          </span>
        </Link>
      ) : null}
    </section>
  );
}
