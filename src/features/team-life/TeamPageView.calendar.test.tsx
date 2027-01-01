// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeamOverviewDto } from "@/lib/api/teamLife";
import { ClubTeamPageApp } from "./ClubTeamPageApp";
import { TeamPageView } from "./TeamPageView";

afterEach(cleanup);

vi.mock("@/lib/api/browserClient", () => ({
  browserApi: { teamLife: { teamOverview: () => Promise.resolve(overview), planning: vi.fn() } },
}));

const overview: TeamOverviewDto = { team: { id: "t1", name: "U15 2 M" }, canManage: false, nextMatch: null, nextTraining: null, roster: [] };

function renderPage(calendar: { clubSlug: string; clubName: string }) {
  render(
    <TeamPageView
      tab="apercu"
      basePath="/public/sete/equipes/t1"
      timezone="Europe/Paris"
      loadOverview={() => Promise.resolve(overview)}
      loadPlanning={vi.fn()}
      matchHref={(id) => `/public/sete/matchs/${id}`}
      calendar={calendar}
    />,
  );
}

describe("Page Équipe — Ajouter à mon agenda", () => {
  it("espace public (calendar fourni) : le bouton est affiché", async () => {
    renderPage({ clubSlug: "sete", clubName: "SC Sète Basket" });
    expect(await screen.findByRole("button", { name: "Ajouter à mon agenda" })).toBeTruthy();
  });

  it("espace club (ClubTeamPageApp) : le bouton est affiché", async () => {
    render(<ClubTeamPageApp clubId="c1" clubSlug="sete" clubName="SC Sète Basket" teamId="t1" timezone="Europe/Paris" tab="apercu" canManageTrainings={false} />);
    expect(await screen.findByRole("button", { name: "Ajouter à mon agenda" })).toBeTruthy();
  });

  it("« Modifier l'équipe » : administrateur du club seulement", async () => {
    const page = (isAdmin: boolean) => <ClubTeamPageApp clubId="c1" clubSlug="sete" clubName="SC Sète Basket" teamId="t1" timezone="Europe/Paris" tab="apercu" canManageTrainings isAdmin={isAdmin} />;
    const { unmount } = render(page(true));
    expect((await screen.findByRole("link", { name: "Modifier l'équipe" })).getAttribute("href")).toBe("/c/sete/admin/teams?equipe=t1");
    unmount();
    render(page(false));
    await screen.findByRole("button", { name: "Ajouter à mon agenda" });
    expect(screen.queryByRole("link", { name: "Modifier l'équipe" })).toBeNull();
  });
});
