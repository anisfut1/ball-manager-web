import { CalendarCheck, ChevronDown, ChevronLeft, KeyRound, Trophy } from "lucide-react";
import { requireAnyClubRoleContext } from "@/lib/tenancy/club-context";
import { isClubAdmin } from "@/lib/permissions/roles";
import { api } from "@/lib/api/server";
import { addDaysToDateString, currentOrNextWeekendSaturday, saturdayOfWeek, weeksRangeFromSaturday } from "@/lib/timezone";
import { MAX_WEEKS, WEEKS_SHOWN } from "@/features/tables/table-weeks";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { TablesBoard } from "@/features/tables/TablesBoard";

/**
 * Tables de marque : une ligne par semaine (lundi → dimanche) puis par match
 * à domicile, à partir de la semaine en cours (plan 29). Un match extérieur ne
 * sert qu'à calculer l'indisponibilité, jamais affiché ici. Accessible à
 * club_admin et responsable_tables, même porte que ball-manager-back.
 */
export default async function TablesPage({
  params,
  searchParams,
}: {
  params: Promise<{ clubSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { clubSlug } = await params;
  const club = await requireAnyClubRoleContext(clubSlug, ["club_admin", "responsable_tables"]);

  const resolvedSearchParams = await searchParams;
  const currentSaturday = currentOrNextWeekendSaturday(club.timezone);
  const { weekend, semaines } = resolvedSearchParams;
  // Toute date convient : on ouvre sa semaine (anciens liens `?weekend=`).
  const saturday = typeof weekend === "string" && /^\d{4}-\d{2}-\d{2}$/.test(weekend) && !Number.isNaN(Date.parse(weekend)) ? saturdayOfWeek(`${weekend}T12:00:00Z`, club.timezone) : currentSaturday;
  const weeks = typeof semaines === "string" && /^\d{1,2}$/.test(semaines) ? Math.min(Math.max(Number(semaines), WEEKS_SHOWN), MAX_WEEKS) : WEEKS_SHOWN;

  const matches = await api.tables.list(club.id, { ...weeksRangeFromSaturday(saturday, weeks, club.timezone), calledOff: true });

  const base = `/c/${clubSlug}/tables`;
  const current = saturday === currentSaturday;

  return (
    <PageContainer width="wide">
      <PageHeader
        title="Tables de marque"
        description="Matchs à domicile : qui tient la table, et ce qui manque"
        actions={
          <>
            <ButtonLink href={`${base}/classement`} variant="secondary" icon={<Trophy />}>
              Classement
            </ButtonLink>
            {isClubAdmin(club.roles) ? (
              <ButtonLink href={`${base}/public-access`} variant="secondary" icon={<KeyRound />}>
                Accès publics
              </ButtonLink>
            ) : null}
          </>
        }
      />

      {/* Une autre période repart de zéro ; « Voir plus loin » garde ce qui est ouvert. */}
      <TablesBoard key={saturday} clubId={club.id} matches={matches} timezone={club.timezone} currentSaturday={currentSaturday} />

      <nav aria-label="Autres semaines" className="flex flex-wrap justify-between gap-2">
        <ButtonLink href={`${base}?weekend=${addDaysToDateString(saturday, -7 * WEEKS_SHOWN)}`} variant="ghost" icon={<ChevronLeft />}>
          Semaines passées
        </ButtonLink>
        {current ? (
          weeks < MAX_WEEKS ? (
            <ButtonLink href={`${base}?semaines=${weeks + WEEKS_SHOWN}`} scroll={false} variant="ghost" icon={<ChevronDown />}>
              Voir plus loin
            </ButtonLink>
          ) : null
        ) : (
          <ButtonLink href={base} variant="secondary" icon={<CalendarCheck />}>
            Revenir à cette semaine
          </ButtonLink>
        )}
      </nav>
    </PageContainer>
  );
}
