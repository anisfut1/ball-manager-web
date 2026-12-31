import { createContext, useContext, type ReactNode } from "react";
import { Check, MapPin } from "lucide-react";
import { TimeMark } from "@/features/days/DayList";
import { shortDateTime, timeOf } from "./labels";

/** Ce que la liste sait de la ligne : faite depuis l'ouverture de la page, ou montrée hors de son jour (alors la date est écrite). */
export const TodoRowContext = createContext<{ done: boolean; dated: boolean }>({ done: false, dated: true });

/**
 * Une chose à faire : l'heure à gauche, le texte au milieu, les réponses à
 * droite quand la carte est assez large, dessous sinon (plan 38).
 */
export function TodoRow({ at, until, timezone, icon, answers, children }: { at: string | null; until?: string | null; timezone: string; /** À la place de l'heure (sondage). */ icon?: ReactNode; answers?: ReactNode; children: ReactNode }) {
  const { done, dated } = useContext(TodoRowContext);
  return (
    <div className="flex flex-col gap-3.5 py-4 @2xl:flex-row @2xl:items-center @2xl:gap-6">
      <div className="flex min-w-0 flex-1 gap-3">
        <TimeMark start={icon ? <span aria-hidden className="inline-flex text-muted [&_svg]:size-5 [&_svg]:stroke-[1.6]">{icon}</span> : at ? timeOf(at, timezone) : "–"} end={until ? timeOf(until, timezone) : null}>
          {done ? (
            <span className="mt-1 inline-flex items-center gap-0.5 text-[13px] font-medium text-success [&_svg]:size-3.5">
              <Check aria-hidden /> <span>Fait</span>
            </span>
          ) : null}
        </TimeMark>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {dated && !icon ? <p className="type-numeric -mb-1.5 text-[13px] font-medium text-muted">{shortDateTime(at, timezone)}</p> : null}
          {children}
        </div>
      </div>
      {answers ? <div className="shrink-0 @2xl:w-[19.5rem]">{answers}</div> : null}
    </div>
  );
}

export function TodoTitle({ children }: { children: ReactNode }) {
  return <p className="text-reflow text-base font-semibold leading-snug tracking-[-0.02em] text-foreground">{children}</p>;
}

/** Lieu, puis précisions, sur une ligne qui se replie. */
export function TodoPlace({ place, details = [] }: { place: string | null; details?: (string | null)[] }) {
  const rest = details.filter(Boolean).join(", ");
  if (!place && !rest) return null;
  return (
    <p className="text-reflow flex items-start gap-1 text-[13px] leading-snug text-muted [&_svg]:mt-0.5 [&_svg]:size-3.5 [&_svg]:shrink-0">
      {place ? <MapPin aria-hidden /> : null}
      <span>{[place, rest].filter(Boolean).join(", ")}</span>
    </p>
  );
}
