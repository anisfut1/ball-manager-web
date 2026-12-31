"use client";

import { useSyncExternalStore } from "react";

function subscribe(onTick: () => void) {
  const id = setInterval(onTick, 1000);
  return () => clearInterval(id);
}
const nowSeconds = () => Math.floor(Date.now() / 1000);
const serverSeconds = () => null;

const UNITS = [
  { key: "d", label: "jours", short: "j", size: 86_400, mod: Infinity },
  { key: "h", label: "heures", short: "h", size: 3_600, mod: 86_400 },
  { key: "m", label: "min", short: "min", size: 60, mod: 3_600 },
  { key: "s", label: "s", short: "s", size: 1, mod: 60 },
] as const;

/**
 * Compte à rebours du tableau d'affichage : jours, heures, minutes, secondes.
 * Chaque chiffre qui change tombe en place (`.tick`). Rien côté serveur :
 * les cases affichent un tiret jusqu'à l'hydratation. Passé l'heure, plus rien.
 */
export function Countdown({ to, className, inline = false }: { to: string; className?: string; /** Sur une ligne, sans les secondes (choix du club) : « 2 j 20 h 45 min ». */ inline?: boolean }) {
  const now = useSyncExternalStore(subscribe, nowSeconds, serverSeconds);
  const target = Math.floor(new Date(to).getTime() / 1000);
  if (!Number.isFinite(target)) return null;
  if (now !== null && target <= now) return null;
  const rest = now === null ? null : target - now;

  if (inline) {
    return (
      <span role="timer" aria-label="Temps restant avant le match" className={className}>
        {UNITS.filter((unit) => unit.key !== "s" && !(unit.key === "d" && rest !== null && rest < unit.size))
          .map((unit) => `${rest === null ? "–" : Math.floor((rest % unit.mod) / unit.size)} ${unit.short}`)
          .join(" ")}
      </span>
    );
  }

  return (
    <div role="timer" aria-label="Temps restant avant le match" className={className}>
      <div className="grid grid-cols-4 gap-2">
        {UNITS.map((unit) => {
          const value = rest === null ? null : Math.floor((rest % unit.mod) / unit.size);
          return (
            <div key={unit.key} className="board-cell flex flex-col items-center px-1 pb-2 pt-2.5">
              {/* la clé change avec la valeur : l'animation rejoue à chaque changement */}
              <span key={value ?? "x"} className="tick type-numeric text-2xl leading-none text-foreground">
                {value ?? "–"}
              </span>
              <span className="board-muted mt-1 text-[11px]">{unit.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
