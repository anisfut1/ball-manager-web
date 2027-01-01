import type { Metadata } from "next";
import { getPlatformClubs } from "@/lib/auth/platform";
import { ListHeader } from "@/components/ui/ListHeader";
import { PageContainer } from "@/components/ui/PageHeader";
import { PlatformBoard } from "@/features/platform/PlatformBoard";

export const metadata: Metadata = { title: "Clubs" };

/**
 * Clubs de la plateforme : ce qui est connecté chez chacun, en ajouter un sans toucher au code, et la maintenance
 * (`GET /v1/platform/clubs`). Réservé au platform_admin (voir /platform/layout.tsx).
 */
export default async function PlatformClubsPage() {
  const clubs = await getPlatformClubs();
  const active = clubs.filter((c) => c.status === "active").length;

  return (
    <PageContainer className="gap-6">
      <ListHeader title="Clubs" description={clubs.length ? `${clubs.length} club${clubs.length > 1 ? "s" : ""}, ${active || "aucun"} actif${active > 1 ? "s" : ""}` : "Ceux qui utilisent Ball Manager"} />
      <PlatformBoard clubs={clubs} />
    </PageContainer>
  );
}
