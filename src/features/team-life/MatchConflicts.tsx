import Link from "next/link";
import { CalendarX2 } from "lucide-react";
import { Notice } from "@/components/ui/Notice";
import { displayName } from "@/lib/ui/display-name";
import { dayOf, timeOf } from "./labels";
import { conflictsByPerson, type MatchConflict, type PersonMatchConflict } from "./match-conflicts";

/** Accueil : deux matchs en même temps, avec un lien vers chacun. `named` : plusieurs personnes sur l'appareil. */
export function HomeMatchConflicts({ conflicts, timezone, base, named }: { conflicts: readonly PersonMatchConflict[]; timezone: string; base: string; named: boolean }) {
  return conflicts.map((c) => {
    const coach = c.matches.some((m) => m.relation === "COACH");
    return (
      <Notice key={`${c.licencieId}-${c.matches.map((m) => m.id).join("-")}`} tone="warning" icon={<CalendarX2 />} title={`${named ? `${c.firstName} : deux` : "Deux"} matchs en même temps, ${dayOf(c.matches[0]!.startsAt, timezone)}`}>
        <ul className="mt-1 flex flex-col gap-1">
          {c.matches.map((m) => (
            <li key={m.id}>
              <Link href={`${base}/matchs/${m.id}`} className="font-medium text-foreground underline underline-offset-4">
                {timeOf(m.startsAt, timezone)} · {m.teamName}
                {m.opponent ? ` ${m.isHome === false ? "à" : "contre"} ${displayName(m.opponent)}` : ""}
              </Link>
              {m.relation === "COACH" ? " (coach)" : ""}
            </li>
          ))}
        </ul>
        <p className="mt-1.5">{coach ? "Organise-toi avec un autre coach ou un responsable du club." : "Préviens tes coachs, et réponds « Indisponible » pour le match où tu n'iras pas."}</p>
      </Notice>
    );
  });
}

/** Écran du coach : qui, dans cette équipe, est pris par un autre match à la même heure. */
export function TeamMatchConflicts({ conflicts, timezone }: { conflicts: readonly MatchConflict[]; timezone: string }) {
  const people = conflictsByPerson(conflicts, timezone).filter((p) => p.involved);
  if (people.length === 0) return null;
  return (
    <Notice tone="warning" icon={<CalendarX2 />} title={people.length > 1 ? `${people.length} personnes ont un autre match à la même heure` : "Une personne a un autre match à la même heure"}>
      <ul className="mt-1 flex flex-col gap-1">
        {people.map((p) => (
          <li key={p.licencieId}>
            <strong className="font-medium">
              {p.firstName} {p.lastName}
            </strong>
            {p.coach ? " (coach)" : ""} : {p.text}
          </li>
        ))}
      </ul>
    </Notice>
  );
}
