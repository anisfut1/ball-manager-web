// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PersonAvatar } from "@/components/ui/Avatar";
import { PlayerStatCards } from "./PlayerStatCards";
import type { MatchDetailsDto } from "@/lib/api/matches";

afterEach(cleanup);

const row = (licencieId: string | null, firstName: string, lastName: string, points: number) =>
  ({ licencieId, firstName, lastName, photoUrl: null, points, jerseyNumber: 7, secondsPlayed: 600 }) as unknown as MatchDetailsDto["stats"][number];

describe("PlayerStatCards — joueurs réduits", () => {
  it("licencieId null : aucun lien, le nom reste affiché", () => {
    const { container } = render(<PlayerStatCards rows={[row(null, "Lina", "M.", 12), row("id-2", "Hugo", "B.", 8)]} accent={false} playerBasePath="/public/sete/joueurs" />);
    const hrefs = screen.queryAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs.every((h) => h === "/public/sete/joueurs/id-2")).toBe(true);
    expect(hrefs.length).toBeGreaterThan(0);
    expect(container.textContent).toContain("Lina M.");
    expect(container.textContent).not.toContain("M..");
  });
});

describe("PersonAvatar", () => {
  it("« Lina M. » sans photo : initiales « LM », jamais « M.. »", () => {
    const { container } = render(<PersonAvatar name="Lina M." src={null} />);
    expect(container.textContent).toBe("LM");
  });
});
