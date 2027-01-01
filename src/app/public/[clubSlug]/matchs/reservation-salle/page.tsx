import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VenueBookingAccess } from "@/features/matches/VenueBookingAccess";
import { VenueBookingView } from "@/features/matches/VenueBookingView";
import { ApiError } from "@/lib/api/client";
import { listPublicMatches, listPublicTeams } from "@/lib/api/publicMatches";
import { loadPublicClub } from "@/lib/api/publicPages";

export const metadata: Metadata = { title: "Réservation de salle", robots: { index: false, follow: false } };

/** Le planning du mois pour un coordinateur, sans compte administrateur (plan 39) : les matchs publics, rangés pour la mairie. */
export default async function PublicVenueBookingPage({ params, searchParams }: { params: Promise<{ clubSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { clubSlug } = await params;
  let club;
  try {
    club = await loadPublicClub(clubSlug);
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) notFound();
    throw error;
  }
  return (
    <VenueBookingAccess clubSlug={clubSlug}>
      <VenueBookingView
        base={`/public/${clubSlug}/matchs`}
        query={await searchParams}
        club={{ name: club.name, logoUrl: club.logoUrl }}
        timeZone={club.timezone || "Europe/Paris"}
        load={{ teams: () => listPublicTeams(clubSlug), matches: (range) => listPublicMatches(clubSlug, range) }}
      />
    </VenueBookingAccess>
  );
}
