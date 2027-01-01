import { notFound } from "next/navigation";
import { BarChart3, ChevronDown, Mail, Phone } from "lucide-react";
import { DeletePersonButton } from "@/features/licencies/DeletePersonButton";
import { PersonActions } from "@/features/licencies/PersonActions";
import { playerTeamNames } from "@/features/licencies/player-teams";
import { seasonFigures } from "@/features/licencies/season";
import { requireClubContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { part } from "@/lib/api/part";
import { ApiError } from "@/lib/api/client";
import { isClubAdmin } from "@/lib/permissions/roles";
import { PageContainer, BackButton, SectionHeader } from "@/components/ui/PageHeader";
import { PersonAvatar } from "@/components/ui/Avatar";
import { StatusBadge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import { MATCH_STATUS_LABELS, formatSecondsPlayed } from "@/features/matches/detail/labels";
import type { LicencieMatchDto } from "@/lib/api/licencies";
import { licenceNumberLabel } from "@/features/licencies/licence-number";
import { against } from "@/lib/ui/against";

const shortDay = (value: string | null) => (value ? new Date(value).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short" }) : "À fixer");

/**
 * Fiche d'une personne (demande du club, plan 38) : qui elle est, ce qu'on peut changer (une ligne, un panneau), sa saison,
 * puis ses matchs à déplier, chacun avec ses dix chiffres.
 */
export default async function LicencieProfilePage({ params, searchParams }: { params: Promise<{ clubSlug: string; licencieId: string }>; searchParams: Promise<{ equipe?: string | string[]; ouvrir?: string | string[] }> }) {
  const [{ clubSlug, licencieId }, { equipe, ouvrir }] = await Promise.all([params, searchParams]);
  const club = await requireClubContext(clubSlug);

  let profile;
  try {
    profile = await api.licencies.get(club.id, licencieId);
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) notFound();
    throw error;
  }

  const { licencie, matches, isSelf } = profile;
  const admin = isClubAdmin(club.roles);
  const mode = admin ? "admin" : isSelf ? "self" : null;
  // Accès : même source que la page Accès, club_admin uniquement. Sa panne ne cache que sa ligne.
  const [teams, publicAccess] = await Promise.all([api.clubs.teams(club.id), admin ? part(api.tables.listPublicAccess(club.id)) : null]);
  const access = publicAccess?.entries.find((e) => e.licencie.id === licencie.id) ?? null;
  const name = `${licencie.firstName} ${licencie.lastName}`;
  const from = typeof equipe === "string" ? { href: `/c/${clubSlug}/equipes/${encodeURIComponent(equipe)}?vue=effectif`, label: "Retour à l'équipe" } : null;

  return (
    <PageContainer width="default">
      <BackButton href={from?.href ?? `/c/${clubSlug}/joueurs#joueur-${licencie.id}`} label={from?.label ?? "Retour aux joueurs"} />

      <header className="flex flex-col items-center gap-4 text-center sm:flex-row sm:gap-6 sm:text-left">
        <PersonAvatar name={name} src={licencie.photoUrl} size="xl" />
        <div className="text-reflow flex flex-col items-center gap-1.5 sm:items-start">
          <h1 className="text-[2rem] font-semibold leading-[1.06] tracking-[-0.042em] text-foreground lg:text-[3.25rem]">{name}</h1>
          <p className="text-[15px] text-muted sm:text-[17px]">{[playerTeamNames(licencie, teams).join(", ") || "Sans équipe", licencie.licenseNumber ? `licence ${licencie.licenseNumber}` : licenceNumberLabel(licencie, "badge").toLowerCase(), isSelf ? "votre fiche" : null].filter(Boolean).join(", ")}</p>
          {licencie.active ? null : <StatusBadge tone="warning">Inactif·ve</StatusBadge>}
        </div>
      </header>

      {mode ? (
        <PersonActions
          clubId={club.id}
          clubSlug={clubSlug}
          licencie={licencie}
          mode={mode}
          teams={teams}
          access={access}
          linksEndOn={publicAccess?.linksEndOn ?? null}
          open={ouvrir === "coordonnees" || (admin && (ouvrir === "roles" || (ouvrir === "acces" && access))) ? (ouvrir as "coordonnees" | "roles" | "acces") : null}
        />
      ) : licencie.email || licencie.phone ? (
        <section aria-label="Contact" className="surface-card divide-y divide-border px-5">
          {licencie.email ? (
            <a href={`mailto:${licencie.email}`} className="flex min-h-14 items-center gap-4 py-3 text-base text-foreground">
              <Mail aria-hidden strokeWidth={1.8} className="size-5 shrink-0" />
              <span className="min-w-0 break-words">{licencie.email}</span>
            </a>
          ) : null}
          {licencie.phone ? (
            <a href={`tel:${licencie.phone.replace(/\s+/g, "")}`} className="flex min-h-14 items-center gap-4 py-3 text-base text-foreground">
              <Phone aria-hidden strokeWidth={1.8} className="size-5 shrink-0" />
              {licencie.phone}
            </a>
          ) : null}
        </section>
      ) : null}

      {matches.length ? (
        <section aria-labelledby="season" className="flex flex-col gap-3">
          <SectionHeader id="season" title="Saison" className="px-1" />
          <dl className="surface-card grid grid-cols-3 divide-x divide-border py-5">
            {seasonFigures(matches).map((figure) => (
              <div key={figure.label} className="flex flex-col-reverse items-center gap-1 px-2 text-center">
                <dt className="text-sm text-muted">{figure.label}</dt>
                <dd className="type-numeric text-[28px] font-semibold leading-none tracking-[-0.03em] text-foreground">{figure.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      <section aria-labelledby="matches" className="flex flex-col gap-3">
        <SectionHeader id="matches" title="Matchs" className="px-1" action={matches.length ? <span className="type-numeric text-sm text-muted">{matches.length}</span> : undefined} />
        {matches.length === 0 ? (
          <EmptyState icon={<BarChart3 />} title="Aucun match pour l'instant" description="Ses matchs arrivent ici avec les feuilles e-Marque." compact />
        ) : (
          <ul className="surface-card divide-y divide-border px-5 sm:px-6">
            {matches.map((match) => (
              <MatchLine key={match.matchId} match={match} href={`/c/${clubSlug}/matchs/${match.matchId}`} />
            ))}
          </ul>
        )}
      </section>

      {admin ? <DeletePersonButton clubId={club.id} licencieId={licencie.id} name={name} backHref={from?.href ?? `/c/${clubSlug}/joueurs`} /> : null}
    </PageContainer>
  );
}

function MatchLine({ match, href }: { match: LicencieMatchDto; href: string }) {
  const { stats } = match;
  const title = against(match.isHome, match.opponentName);
  const played = match.status === "played";
  const summary = [stats?.points != null ? `${stats.points} pt${stats.points > 1 ? "s" : ""}` : null, stats?.secondsPlayed ? `${Math.round(stats.secondsPlayed / 60)} min` : null].filter(Boolean).join(", ");
  const figures = [
    ["Maillot", match.jerseyNumber ? `n° ${match.jerseyNumber}` : null],
    ["Temps de jeu", stats?.secondsPlayed == null ? null : formatSecondsPlayed(stats.secondsPlayed)],
    ["Points", stats?.points],
    ["Paniers à 3 points", stats?.threePointsMade],
    ["À 2 points, intérieur", stats?.twoPointsInteriorMade],
    ["À 2 points, extérieur", stats?.twoPointsExteriorMade],
    ["Lancers francs", stats?.freeThrowsMade],
    ["Fautes", stats?.foulsCommitted],
    ["Capitaine", match.isCaptain ? "Oui" : "Non"],
    ["Cinq de départ", match.isStarter === null ? null : match.isStarter ? "Oui" : "Non"],
  ] as const;
  return (
    <li>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-4 py-4 [&::-webkit-details-marker]:hidden">
          <span className="w-16 shrink-0 text-sm text-muted">{shortDay(match.matchDatetime)}</span>
          <span className="text-reflow min-w-0 flex-1">
            <span className="block text-base font-semibold tracking-[-0.02em] text-foreground first-letter:uppercase">{title}</span>
            <span className="block text-sm text-muted">{played ? summary || "Feuille pas encore lue" : (MATCH_STATUS_LABELS[match.status] ?? match.status)}</span>
          </span>
          <ChevronDown aria-hidden className="size-[18px] shrink-0 text-subtle transition-transform group-open:rotate-180" />
        </summary>
        <div className="flex flex-col gap-4 pb-5">
          <dl className="grid grid-cols-2 gap-x-6 sm:grid-cols-5 sm:gap-y-4">
            {figures.map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-3 border-t border-border py-2.5 sm:flex-col sm:justify-start sm:gap-0.5 sm:border-0 sm:py-0">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="type-numeric text-base font-semibold text-foreground">{value ?? "–"}</dd>
              </div>
            ))}
          </dl>
          <ButtonLink href={href} className="self-start" aria-label={`Ouvrir le match ${title}`}>
            Ouvrir le match
          </ButtonLink>
        </div>
      </details>
    </li>
  );
}
