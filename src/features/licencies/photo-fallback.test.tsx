// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PersonAvatar } from "@/components/ui/Avatar";
import { PlayerStatCards } from "@/features/matches/detail/PlayerStatCards";
import { PublicPlayerProfile } from "@/features/public-players/PublicPlayerProfile";
import { TableLeaderboard } from "@/features/tables/TableLeaderboard";
import type { MatchDetailsDto } from "@/lib/api/matches";
import type { PublicPlayerProfileDto } from "@/lib/api/publicMatches";
import type { TableLeaderboardDto } from "@/lib/api/publicTables";

afterEach(cleanup);

const URL_PHOTO = "https://abcd1234.supabase.co/storage/v1/object/sign/licencie-photos/a.webp?token=a";

/** Fait échouer toutes les images affichées, puis vérifie qu'il n'en reste aucune. */
function failImages(container: HTMLElement) {
  const images = container.querySelectorAll("img");
  expect(images.length).toBeGreaterThan(0);
  images.forEach((img) => fireEvent.error(img));
  expect(container.querySelector("img")).toBeNull();
}

describe("photo de licencié illisible : initiales", () => {
  it("PersonAvatar", () => {
    const { container } = render(<PersonAvatar name="Lina Martin" src={URL_PHOTO} />);
    failImages(container);
    expect(container.textContent).toBe("LM");
  });

  it("PlayerStatCards : carte du top 3 et ligne de la liste", () => {
    const rows = [{ licencieId: "id-1", firstName: "Lina", lastName: "Martin", photoUrl: URL_PHOTO, points: 12, jerseyNumber: 7, secondsPlayed: 600 }] as unknown as MatchDetailsDto["stats"];
    const { container } = render(<PlayerStatCards rows={rows} accent={false} />);
    expect(container.querySelectorAll("img")).toHaveLength(2);
    failImages(container);
    expect(container.querySelector("article")!.textContent).toContain("LM");
  });

  it("TableLeaderboard : podium", () => {
    const leaderboard = { season: "2026-2027", totalDone: 3, entries: [{ rank: 1, licencie: { id: "id-1", firstName: "Lina", lastName: "Martin", photoUrl: URL_PHOTO }, done: 3, upcoming: 0, byRole: [] }] } as unknown as TableLeaderboardDto;
    const { container } = render(<TableLeaderboard leaderboard={leaderboard} />);
    failImages(container);
    expect(container.textContent).toContain("LM");
  });

  it("PublicPlayerProfile : portrait", () => {
    const profile = {
      player: { id: "id-1", firstName: "Lina", lastName: "Martin", photoUrl: URL_PHOTO },
      season: { matchesPlayed: 0, matchesWithStats: 0, pointsPerMatch: null, bestPoints: null, bestPointsMatchId: null },
      recentMatches: [],
      tables: { done: 0, upcoming: 0, byRole: [] },
      nextMatch: null,
      teams: [],
    } as unknown as PublicPlayerProfileDto;
    const { container } = render(<PublicPlayerProfile profile={profile} clubName="Club test" matchBasePath="/public/test/matchs" />);
    failImages(container);
    expect(container.textContent).toContain("LM");
  });
});
