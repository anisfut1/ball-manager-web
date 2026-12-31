import { cn } from "@/components/ui/cn";

/** « 58 : 41 » : le club qui reçoit à gauche, le perdant en gris (REGLES_UI.md §8). Rien si le score manque. */
export function MatchScore({ home, away, className }: { home: number | null; away: number | null; className?: string }) {
  if (home === null || away === null) return null;
  return (
    <span className={cn("type-numeric whitespace-nowrap font-semibold tracking-[-0.03em]", className)}>
      <span className="sr-only">{`${home} à ${away}`}</span>
      <span aria-hidden className={home < away ? "text-subtle" : "text-foreground"}>
        {home}
      </span>
      <span aria-hidden className="px-[0.2em] font-normal text-subtle">
        :
      </span>
      <span aria-hidden className={away < home ? "text-subtle" : "text-foreground"}>
        {away}
      </span>
    </span>
  );
}
