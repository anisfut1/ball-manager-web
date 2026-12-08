import { cn } from "@/components/ui/cn";

/**
 * Aperçu « feuille du samedi » pour la page de connexion : ce que l'outil
 * produit réellement (horaires à domicile et postes de table), en données
 * d'exemple. Décoratif, masqué aux lecteurs d'écran.
 */
const ROWS = [
  { time: "10:00", team: "U11 1 M", opponent: "Mauguio Basket", posts: [true, true, true] },
  { time: "13:30", team: "U13 M", opponent: "BC Florensac", posts: [true, true, false] },
  { time: "15:30", team: "U18 F", opponent: "FO Piscénois", posts: [true, false, false] },
  { time: "20:30", team: "Seniors 1 M", opponent: "Le Crès Basket", posts: [true, true, true] },
] as const;

const POSTS = ["Marqueur", "Chrono", "24 s"] as const;

export function SheetPreview({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("w-full max-w-lg rounded-[var(--radius-xl)] border border-border bg-surface-raised shadow-3", className)}>
      <div className="flex items-baseline justify-between gap-4 border-b border-border px-6 py-4">
        <p className="text-[15px] font-medium text-foreground">Samedi 6 décembre</p>
        <p className="text-[13px] text-muted">Gymnase Maurice Clavel</p>
      </div>
      <div className="grid grid-cols-[56px_minmax(0,1fr)_repeat(3,48px)] items-center gap-x-2 px-6 pb-2 pt-3 text-xs text-muted">
        <span>Heure</span>
        <span>Match</span>
        {POSTS.map((p) => (
          <span key={p} className="text-center">
            {p}
          </span>
        ))}
      </div>
      <ul className="divide-y divide-border">
        {ROWS.map((row) => (
          <li key={row.time} className="grid grid-cols-[56px_minmax(0,1fr)_repeat(3,48px)] items-center gap-x-2 px-6 py-3">
            <span className="type-numeric text-lg text-foreground">{row.time}</span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-foreground">{row.team}</span>
              <span className="block truncate text-[13px] text-muted">contre {row.opponent}</span>
            </span>
            {row.posts.map((filled, i) => (
              <span key={i} className="flex justify-center">
                <span className="sheet-box" data-filled={filled || undefined}>
                  {filled ? "✓" : ""}
                </span>
              </span>
            ))}
          </li>
        ))}
      </ul>
      <p className="border-t border-border px-6 py-3 text-[13px] text-muted">3 postes à pourvoir</p>
    </div>
  );
}
