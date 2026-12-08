import Link from "next/link";
import { CountUp } from "@/components/motion/CountUp";
import type { MatchListItemDto } from "@/lib/api/matches";
import { displayName } from "@/lib/ui/display-name";
import { matchOutcome } from "@/features/matches/match-display";
import type { ResultGroup } from "./result-groups";

/** Les dernières cases de feuille de marque, de la plus ancienne à la plus récente. */
export function FormStrip({ results, limit = 5, size = "md" }: { results: MatchListItemDto[]; limit?: number; size?: "sm" | "md" }) {
  const recent = results.slice(0, limit).reverse();
  if (recent.length === 0) return <span className="text-muted">—</span>;
  return (
    <span className="inline-flex items-center gap-1" aria-label={`Forme : ${recent.map((m) => (matchOutcome(m) === "win" ? "victoire" : matchOutcome(m) === "loss" ? "défaite" : "nul")).join(", ")}`}>
      {recent.map((m) => {
        const o = matchOutcome(m);
        return (
          <span key={m.id} aria-hidden className="sheet-box" data-tone={o === "win" ? "success" : o === "loss" ? "danger" : undefined} style={size === "sm" ? { width: 18, height: 18, fontSize: 11 } : undefined}>
            {o === "win" ? "V" : o === "loss" ? "D" : "N"}
          </span>
        );
      })}
    </span>
  );
}

/**
 * Le bilan de la saison sur le tableau d'affichage : victoires et défaites
 * de tout le club, la suite des derniers résultats en cases, et le plus
 * gros écart. Les chiffres se comptent à l'ouverture.
 */
export function SeasonBoard({ groups, matchBasePath }: { groups: ResultGroup[]; matchBasePath: string }) {
  const all = groups.flatMap((g) => g.results).sort((a, b) => (b.matchDatetime ?? "").localeCompare(a.matchDatetime ?? ""));
  const won = groups.reduce((n, g) => n + g.record.won, 0);
  const lost = groups.reduce((n, g) => n + g.record.lost, 0);
  const played = won + lost + groups.reduce((n, g) => n + g.record.draw, 0);
  const pct = played ? Math.round((won / played) * 100) : 0;
  const best = all
    .filter((m) => matchOutcome(m) === "win")
    .map((m) => ({ m, gap: Math.abs((m.scoreHome ?? 0) - (m.scoreAway ?? 0)) }))
    .sort((a, b) => b.gap - a.gap)[0];
  if (played === 0) return null;

  return (
    <section aria-label="Bilan de la saison" className="board enter grid grid-cols-1 gap-8 p-6 sm:p-8 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-end lg:gap-12">
      <div className="flex flex-col gap-2">
        <p className="board-muted text-sm">Bilan du club cette saison</p>
        <p className="type-numeric flex items-baseline gap-4 text-6xl leading-none sm:text-7xl">
          <span className="flex items-baseline gap-2">
            <CountUp value={won} className="text-white" />
            <span className="board-muted text-lg">V</span>
          </span>
          <span className="flex items-baseline gap-2">
            <CountUp value={lost} className="board-muted" />
            <span className="board-dim text-lg">D</span>
          </span>
        </p>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="board-muted">Derniers résultats</span>
          <span className="type-numeric text-white">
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
                <Link key={m.id} href={`${matchBasePath}/${m.id}`} className="sheet-box hover:border-white" data-tone={o === "win" ? "success" : o === "loss" ? "danger" : undefined} title={`${m.teamName ?? ""} ${m.scoreHome}–${m.scoreAway} ${displayName(m.opponentName)}`}>
                  {o === "win" ? "V" : o === "loss" ? "D" : "N"}
                </Link>
              );
            })}
        </div>
        {/* Part des victoires : un trait plein, sans dégradé */}
        <div aria-hidden className="h-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full origin-left rounded-full bg-accent" style={{ transform: `scaleX(${pct / 100})`, transition: "transform 600ms var(--ease-out)" }} />
        </div>
      </div>

      {best ? (
        <Link href={`${matchBasePath}/${best.m.id}`} className="flex flex-col gap-1 rounded-[var(--radius-md)] border border-white/10 px-4 py-3 transition-colors duration-[var(--duration-base)] hover:border-white/30">
          <span className="board-muted text-[13px]">Plus large victoire</span>
          <span className="type-numeric text-2xl text-white">+{best.gap}</span>
          <span className="board-muted max-w-48 truncate text-[13px]">
            {best.m.teamName ?? "Le club"} contre {displayName(best.m.opponentName)}
          </span>
        </Link>
      ) : null}
    </section>
  );
}
