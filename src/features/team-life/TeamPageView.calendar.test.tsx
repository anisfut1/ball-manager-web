// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeamOverviewDto } from "@/lib/api/teamLife";
import { TeamPageView } from "./TeamPageView";

afterEach(cleanup);

const overview: TeamOverviewDto = { team: { id: "t1", name: "U15 2 M" }, canManage: false, nextMatch: null, nextTraining: null, roster: [] };

function renderPage(calendar?: { clubSlug: string; clubName: string }) {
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

  it("espace club (sans calendar) : aucun bouton", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "U15 2 M" });
    expect(screen.queryByRole("button", { name: "Ajouter à mon agenda" })).toBeNull();
  });
});
