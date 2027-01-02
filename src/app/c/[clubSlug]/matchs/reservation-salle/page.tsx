import type { Metadata } from "next";
import { VenueBookingView } from "@/features/matches/VenueBookingView";
import { api } from "@/lib/api/server";
import { VENUE_BOOKING_ROLES } from "@/lib/permissions/roles";
import { requireAnyClubRoleContext } from "@/lib/tenancy/club-context";

export const metadata: Metadata = { title: "Réservation de salle" };

/** Administrateurs et coordinateurs du club (plan 39). */
export default async function VenueBookingPage({ params, searchParams }: { params: Promise<{ clubSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { clubSlug } = await params;
  const club = await requireAnyClubRoleContext(clubSlug, VENUE_BOOKING_ROLES);
  return (
    <VenueBookingView
      base={`/c/${clubSlug}/matchs`}
      query={await searchParams}
      club={{ name: club.shortName ?? club.name, logoUrl: club.logoUrl }}
      timeZone={club.timezone || "Europe/Paris"}
      load={{ teams: () => api.clubs.teams(club.id), matches: (range) => api.matches.list(club.id, range) }}
    />
  );
}
