import type { Metadata } from "next";
import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { part } from "@/lib/api/part";
import type { LicencieDto } from "@/lib/api/licencies";
import { todayInTimezone } from "@/lib/timezone";
import { PageContainer } from "@/components/ui/PageHeader";
import { AdminSection } from "@/features/admin/AdminSection";
import { ClubBoard, type ClubPanel } from "@/features/admin/ClubBoard";
import { settingsTabCounts } from "@/features/admin/suivi-tab-counts";

export const metadata: Metadata = { title: "Réglages du club" };

const PANELS: readonly string[] = ["nom", "logo", "pause"] satisfies ClubPanel[];
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/** « 3 administrateurs, 1 coordinateur, 11 coachs » : seulement ceux qui existent. */
function rolesText(people: readonly LicencieDto[]): string {
  const active = people.filter((person) => person.active);
  const counts: [number, string][] = [
    [active.filter((p) => p.publicAdmin).length, "administrateur"],
    [active.filter((p) => p.publicCoordinator).length, "coordinateur"],
    [active.filter((p) => p.publicCoach).length, "coach"],
  ];
  return counts.filter(([n]) => n > 0).map(([n, word]) => plural(n, word)).join(", ") || "Aucun rôle donné";
}

/** Réglages du club : nom, logo, couleur, pause des rappels, et où se règlent les personnes (`PATCH /v1/clubs/:clubId`). */
export default async function ClubSettingsPage({ params, searchParams }: { params: Promise<{ clubSlug: string }>; searchParams: Promise<{ ouvrir?: string | string[] }> }) {
  const [{ clubSlug }, { ouvrir }] = await Promise.all([params, searchParams]);
  const club = await requireClubAdminContext(clubSlug);
  const [pause, people, access] = await Promise.all([part(api.reminderPause.get(club.id).then((value) => ({ value }))), part(api.licencies.list(club.id)), part(api.tables.listPublicAccess(club.id))]);
  const connected = access?.entries.filter((entry) => entry.accounts.length > 0).length ?? 0;

  return (
    <PageContainer className="gap-6">
      <AdminSection clubSlug={clubSlug} section="reglages" active="settings" counts={settingsTabCounts(club.id)} description="Ce qui identifie le club, et ses rappels" />
      <ClubBoard
        clubId={club.id}
        clubSlug={clubSlug}
        club={{ name: club.name, shortName: club.shortName, timezone: club.timezone, logoUrl: club.logoUrl, accentColor: club.accentColor }}
        pause={pause}
        today={todayInTimezone(club.timezone)}
        roles={people?.length ? rolesText(people) : null}
        access={access?.entries.length ? `${plural(connected, "personne")} sur ${access.entries.length} ${connected > 1 ? "ont leur" : "a son"} espace` : null}
        open={typeof ouvrir === "string" && PANELS.includes(ouvrir) ? (ouvrir as ClubPanel) : null}
      />
    </PageContainer>
  );
}
