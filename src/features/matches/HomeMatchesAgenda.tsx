import Link from "next/link";
import { ChevronRight, MapPin } from "lucide-react";
import { TeamLogo } from "@/components/ui/Logo";
import type { MatchListItemDto } from "@/lib/api/matches";
import { displayName } from "@/lib/ui/display-name";
import { OutcomeBox, type MatchCardClub } from "./MatchCard";
import { clubSideLabel, matchDateParts, matchOutcome } from "./match-display";

/**
 * "Pour les matchs à domicile, faut faire 2 colonnes car là il y a 2
 * gymnases pour le club de sète. Je veux un rendu type agenda carré propre
 * premium" (demande du club, 2026-09-28).
 *
 * Les 2 gymnases réels du club, confirmés par les données réelles (jamais
 * devinés — requête SQL sur `matches.venue_raw_label` pour les matchs à
 * domicile de SC Sète Basket, 2026-09-28) : GYMNASE MAURICE CLAVEL (67
 * matchs) et COMPLEXE SPORTIF DU LIDO (9 matchs). Une poignée de matchs
 * "à domicile" pointent vers d'autres salles (GYMNASE LE HETET, PALAIS DES
 * SPORTS, SALLE THOMAS BARONCHELLI) avec un adversaire ET une équipe Sète
 * inconnue — a priori une particularité FFBB (plateau/salle de repli) plutôt
 * qu'une 3e salle régulière du club ; ils sont regroupés dans "Autre salle"
 * plutôt que forcés dans l'une des 2 colonnes, pour ne jamais afficher une
 * fausse localisation.
 *
 * Le rapprochement se fait par mot-clé tolérant (normalisation des accents,
 * comme `venuesLikelyMatch` côté ball-manager-back) plutôt que par égalité
 * stricte : `venueLabel` renvoyé par l'API peut différer en formatage de
 * `venue_raw_label` observé en base.
 */
const HOME_VENUES = [
  { key: "clavel", keyword: "CLAVEL", label: "Gymnase Maurice Clavel" },
  { key: "lido", keyword: "LIDO", label: "Complexe sportif du Lido" },
] as const;

/** Retire les diacritiques (accents) après décomposition NFD — évite tout souci d'échappement Unicode dans une regex. */
function normalizeVenue(label: string): string {
  let result = "";
  for (const char of label.normalize("NFD")) {
    const codePoint = char.codePointAt(0) ?? 0;
    const isCombiningMark = codePoint >= 0x0300 && codePoint <= 0x036f;
    if (!isCombiningMark) result += char;
  }
  return result.toUpperCase();
}

function resolveVenueColumnKey(venueLabel: string | null): (typeof HOME_VENUES)[number]["key"] | "autre" {
  if (!venueLabel) return "autre";
  const normalized = normalizeVenue(venueLabel);
  const match = HOME_VENUES.find((venue) => normalized.includes(venue.keyword));
  return match?.key ?? "autre";
}

function dayLabel(iso: string | null): string {
  if (!iso) return "Date à confirmer";
  const label = new Date(iso).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Une ligne du planning de salle : heure, filet vertical, affiche, score. */
export function TimelineRow({ match, href, club, showVenue = false, lead = "time" }: { match: MatchListItemDto; href: string; club: MatchCardClub; showVenue?: boolean; lead?: "time" | "date" }) {
  const parts = matchDateParts(match.matchDatetime);
  const played = match.scoreHome !== null && match.scoreAway !== null;
  const outcome = matchOutcome(match);
  const ours = played ? (match.isHome === false ? match.scoreAway : match.scoreHome) : null;
  const theirs = played ? (match.isHome === false ? match.scoreHome : match.scoreAway) : null;
  const opponent = displayName(match.opponentName) || "Adversaire à confirmer";
  return (
    <Link
      href={href}
      data-press
      aria-label={`${clubSideLabel(match, club.name)} contre ${opponent}${parts ? ` à ${parts.time}` : ""}${played ? `, score ${ours} à ${theirs}` : ""}`}
      className="row-link group grid grid-cols-[56px_minmax(0,1fr)_auto] items-start gap-x-4 px-4 py-3.5 transition-colors duration-[var(--duration-base)] hover:bg-surface-hover sm:grid-cols-[64px_minmax(0,1fr)_auto] sm:px-5"
    >
      {lead === "date" ? (
        <span className="flex flex-col pt-0.5 leading-none">
          <span className="type-numeric text-xl text-foreground">{parts?.day ?? "--"}</span>
          <span className="mt-1 text-[13px] text-muted">{parts?.month ?? ""}</span>
        </span>
      ) : (
        <span className="type-numeric pt-0.5 text-xl leading-none text-foreground">{parts?.time ?? "--:--"}</span>
      )}
      <span className="flex min-w-0 flex-col gap-1">
        <span className="flex min-w-0 items-center gap-2">
          <TeamLogo name={club.name} src={club.logoUrl} size="xs" accent />
          <span className="truncate text-[15px] font-medium text-foreground">{clubSideLabel(match, club.name)}</span>
        </span>
        <span className="flex min-w-0 items-center gap-2">
          <TeamLogo name={match.opponentName ?? "?"} src={match.opponentLogoUrl} size="xs" />
          <span className="line-clamp-2 text-sm text-muted">
            {match.isHome === false ? "à " : ""}
            {opponent}
          </span>
        </span>
        {showVenue ? (
          <span className="flex min-w-0 items-center gap-1.5 pl-8 text-[13px] text-muted">
            <MapPin aria-hidden strokeWidth={1.5} className="size-3.5 shrink-0" />
            <span className="truncate">{displayName(match.venueLabel) || "Salle à confirmer"}</span>
          </span>
        ) : null}
      </span>
      <span className="flex items-center gap-2 self-center">
        {played ? (
          <>
            <span className="type-numeric text-lg text-foreground">
              {ours}–{theirs}
            </span>
            <OutcomeBox outcome={outcome ?? "draw"} />
          </>
        ) : (
          <ChevronRight aria-hidden strokeWidth={1.5} className="row-chevron size-4 text-subtle" />
        )}
      </span>
    </Link>
  );
}

export function AgendaColumn({
  label,
  matches,
  basePath,
  club,
  showVenue = false,
  icon,
}: {
  showVenue?: boolean;
  icon?: React.ReactNode;
  wide?: boolean;
  label: string;
  matches: MatchListItemDto[];
  basePath: string;
  club: MatchCardClub;
}) {
  const days: { key: string; label: string; items: MatchListItemDto[] }[] = [];
  for (const match of [...matches].sort((a, b) => (a.matchDatetime ?? "").localeCompare(b.matchDatetime ?? ""))) {
    const key = match.matchDatetime ? new Date(match.matchDatetime).toLocaleDateString("en-CA", { timeZone: "Europe/Paris" }) : "tbd";
    const last = days[days.length - 1];
    if (last && last.key === key) last.items.push(match);
    else days.push({ key, label: dayLabel(match.matchDatetime), items: [match] });
  }
  return (
    <section className="surface-card overflow-hidden" aria-label={label}>
      <header className="flex items-baseline justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
        <h4 className="flex min-w-0 items-center gap-2 text-[15px] font-medium text-foreground">
          <span aria-hidden className="inline-flex text-subtle [&_svg]:size-4">{icon ?? <MapPin strokeWidth={1.5} />}</span>
          <span className="truncate">{label}</span>
        </h4>
        <span className="type-numeric shrink-0 text-sm text-muted">
          {matches.length} match{matches.length > 1 ? "s" : ""}
        </span>
      </header>
      {days.map((day) => (
        <div key={day.key}>
          <p className="border-b border-border bg-surface-muted/60 px-4 py-1.5 text-[13px] text-muted sm:px-5">{day.label}</p>
          <ul className="stagger divide-y divide-border">
            {day.items.map((match) => (
              <li key={match.id}>
                <TimelineRow match={match} href={`${basePath}/${match.id}`} club={club} showVenue={showVenue} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/**
 * Rendu "agenda carré" des matchs à domicile, 2 colonnes (une par gymnase du
 * club) + une 3e colonne repliée uniquement si des matchs "autre salle"
 * existent réellement (jamais affichée vide).
 */
export function HomeMatchesAgenda({
  matches,
  basePath,
  club,
}: {
  matches: MatchListItemDto[];
  /** Préfixe des liens vers la fiche match — `/c/{clubSlug}/matchs` (vue admin) ou `/public/{clubSlug}/matchs` (vue publique sans compte, retour du club, 2026-09-29). */
  basePath: string;
  club: MatchCardClub;
}) {
  const autreMatches = matches.filter((match) => resolveVenueColumnKey(match.venueLabel) === "autre");
  // Colonnes vides masquées : avec le regroupement par week-end, une salle
  // sans match ce week-end-là répéterait sinon « aucun match » à chaque journée.
  const columns = [
    ...HOME_VENUES.map((venue) => ({ key: venue.key as string, label: venue.label as string, matches: matches.filter((match) => resolveVenueColumnKey(match.venueLabel) === venue.key) })),
    { key: "autre", label: "Autre salle", matches: autreMatches },
  ].filter((column) => column.matches.length > 0);

  return (
    <div className={`grid grid-cols-1 items-start gap-4 ${columns.length >= 3 ? "xl:grid-cols-3" : columns.length === 2 ? "lg:grid-cols-2" : ""}`}>
      {columns.map((column) => (
        <AgendaColumn key={column.key} label={column.label} matches={column.matches} basePath={basePath} club={club} wide={columns.length === 1} />
      ))}
    </div>
  );
}
