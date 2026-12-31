// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamOverviewDto } from "@/lib/api/teamLife";
import { TeamPageView } from "./TeamPageView";

/** Relevé de la page Équipe (design-plans/26-equipes.md) : un test par ligne, passé d'abord sur l'écran d'avant. */
vi.mock("./AddToCalendarMenu", () => ({ AddToCalendarMenu: () => <p>Ajouter à mon agenda</p> }));
vi.mock("./PlanningView", () => ({ PlanningView: () => <p>Planning de l&apos;équipe</p> }));
vi.mock("@/lib/api/publicMatches", () => ({ listPublicMatches: () => Promise.resolve([]), listPublicStandings: () => Promise.resolve([]) }));

const lic = (id: string, firstName: string) => ({ id, firstName, lastName: "Exemple", photoUrl: null });
const member = (id: string, firstName: string, over: object = {}) => ({ licencie: lic(id, firstName), isCoach: false, hasPersonalLink: true, reachable: true, attendance: { sessions: 6, absent: 0, late: 0 }, ...over });
const TEAM = {
  team: { id: "t1", name: "U13 (F)" },
  canManage: true,
  nextMatch: { id: "m1", opponent: "Agde", isHome: false, startsAt: "2026-12-12T14:00:00Z", venueName: "Gymnase Démo", venueAddress: null, convocation: { sent: true, convoked: 10, confirmed: 7, declined: 1, pending: 2 }, availability: null },
  nextTraining: { id: "s1", seriesId: null, team: { id: "t1", name: "U13 (F)" }, startsAt: "2026-12-09T17:00:00Z", endsAt: "2026-12-09T18:30:00Z", location: { clubVenueId: null, label: "Salle B", address: null }, status: "scheduled", cancelReason: null, isModified: false, canManage: true, attendance: null, counts: { present: 8, absent: 2, uncertain: 1, noResponse: 3 } },
  roster: [member("c1", "Alix", { isCoach: true }), member("p1", "Lina", { attendance: { sessions: 6, absent: 2, late: 1 } }), member("p2", "Charlie", { hasPersonalLink: false, reachable: false })],
} as unknown as TeamOverviewDto;
const FAMILY = {
  ...TEAM,
  canManage: false,
  nextMatch: { ...TEAM.nextMatch, convocation: null },
  nextTraining: { ...TEAM.nextTraining, counts: null },
  roster: TEAM.roster.map((r) => ({ ...r, hasPersonalLink: null, reachable: null, attendance: null })),
} as TeamOverviewDto;

async function show(tab: "apercu" | "planning" | "effectif" = "apercu", team = TEAM) {
  render(
    <TeamPageView
      tab={tab}
      basePath="/public/demo/equipes/t1"
      timezone="Europe/Paris"
      loadOverview={() => Promise.resolve(team)}
      loadPlanning={vi.fn()}
      matchHref={(id) => `/public/demo/matchs/${id}`}
      manageTrainingsHref="/public/demo/entrainements?equipe=t1"
      calendar={{ clubSlug: "demo", clubName: "Club Démo" }}
      pollsSection={<p>Sondages de l&apos;équipe</p>}
    />,
  );
  await screen.findByRole("heading", { name: "U13 (F)" });
}
const href = (name: RegExp) => screen.getByRole("link", { name }).getAttribute("href");

beforeEach(() => void vi.useFakeTimers({ now: new Date("2026-12-08T10:00:00Z"), toFake: ["Date"] }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Page Équipe : rien ne disparaît", () => {
  it("nom, nombre de joueurs et de coachs, agenda, trois onglets", async () => {
    await show();
    expect(screen.getByText("2 joueurs, 1 coach")).toBeTruthy();
    expect(screen.getByText("Ajouter à mon agenda")).toBeTruthy();
    expect([href(/^Vue d'ensemble/), href(/^Planning/), href(/^Effectif/)]).toEqual(["/public/demo/equipes/t1", "/public/demo/equipes/t1?vue=planning", "/public/demo/equipes/t1?vue=effectif"]);
  });

  it("prochain match : adversaire, date, côté, lieu, convocation, gestion", async () => {
    await show();
    expect(screen.getByText("À Agde")).toBeTruthy();
    expect(screen.getByText(/12 déc/)).toBeTruthy();
    expect(screen.getByText("Extérieur")).toBeTruthy();
    expect(screen.getByText("Gymnase Démo")).toBeTruthy();
    expect(screen.getByText(/Convocation envoyée : 10 convoqués/)).toBeTruthy();
    expect(href(/Gérer le match/)).toBe("/public/demo/matchs/m1#vie-equipe");
  });

  it("prochain entraînement : horaires, lieu, réponses, gestion", async () => {
    await show();
    expect(document.body.textContent).toContain("18:00 à 19:30");
    expect(screen.getByText("Salle B")).toBeTruthy();
    expect(document.body.textContent).toContain("8 présents · 2 absents · 1 incertain · 3 sans réponse");
    expect(href(/Gérer les entraînements/)).toBe("/public/demo/entrainements?equipe=t1");
  });

  it("encadrement, « Voir l'effectif », sondages (coach)", async () => {
    await show();
    expect(screen.getByText("Alix Exemple")).toBeTruthy();
    expect(href(/Voir l'effectif/)).toBe("/public/demo/equipes/t1?vue=effectif");
    expect(screen.getByText("Sondages de l'équipe")).toBeTruthy();
  });

  it("onglet Planning", async () => {
    await show("planning");
    expect(screen.getByText("Planning de l'équipe")).toBeTruthy();
  });

  it("effectif du coach : noms, badge Coach, assiduité", async () => {
    await show("effectif");
    for (const name of ["Alix Exemple", "Lina Exemple", "Charlie Exemple"]) expect(screen.getByText(name)).toBeTruthy();
    expect(screen.getByText("Coach")).toBeTruthy();
    // Encadrement d'abord, puis les joueurs.
    expect(within(screen.getByRole("region", { name: "Encadrement" })).getAllByRole("listitem")).toHaveLength(1);
    expect(within(screen.getByRole("region", { name: "Joueurs" })).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Assiduité sur les 6 dernières séances relevées.")).toBeTruthy();
    expect(screen.getByText("2 absences · 1 retard")).toBeTruthy();
  });

  it("famille : ni gestion, ni sondages, ni état des accès", async () => {
    await show("apercu", FAMILY);
    expect(href(/Voir le match/)).toBe("/public/demo/matchs/m1");
    expect(screen.queryByText("Sondages de l'équipe")).toBeNull();
    expect(screen.queryByText(/Gérer/)).toBeNull();
    cleanup();
    await show("effectif", FAMILY);
    expect(screen.queryByText(/Lien actif|Sans lien|Joignable|connecté|Assiduité/)).toBeNull();
  });
});

describe("Page Équipe : ajouts du plan 26", () => {
  const props = { basePath: "/public/demo/equipes/t1", timezone: "Europe/Paris", loadPlanning: vi.fn(), matchHref: (id: string) => `/public/demo/matchs/${id}` };
  const links = { playerHref: (id: string) => `/public/demo/joueurs/${id}?equipe=t1`, trainingHref: (t: { id: string }) => `/public/demo/entrainements?equipe=t1&seance=${t.id}` };

  it("effectif du coach : qui est joignable, d'après l'accès ouvert et non le lien créé", async () => {
    const roster = [member("p1", "Lina", { hasPersonalLink: false, reachable: true }), member("p2", "Charlie", { hasPersonalLink: true, reachable: false })];
    render(<TeamPageView {...props} {...links} tab="effectif" loadOverview={() => Promise.resolve({ ...TEAM, roster } as TeamOverviewDto)} />);
    expect((await screen.findByRole("link", { name: /Lina Exemple/ })).textContent).toContain("Joignable");
    expect(screen.getByRole("link", { name: /Charlie Exemple/ }).textContent).toContain("Pas connecté");
    expect(screen.getByText("1 joueur pas encore connecté")).toBeTruthy();
    expect(href(/Charlie Exemple/)).toBe("/public/demo/joueurs/p2?equipe=t1");
  });

  it("API pas encore à jour (`reachable` absent) : aucun faux « Pas connecté »", async () => {
    const roster = [{ ...member("p1", "Lina"), reachable: undefined }];
    render(<TeamPageView {...props} tab="effectif" loadOverview={() => Promise.resolve({ ...TEAM, roster } as unknown as TeamOverviewDto)} />);
    await screen.findByText("Lina Exemple");
    expect(screen.queryByText(/Pas connecté|pas encore connecté|Joignable/)).toBeNull();
  });

  it("séance ouvrable par qui gère l'équipe seulement ; noms sans capitales ; encadrement cliquable", async () => {
    const shouting = (team: TeamOverviewDto) => ({ ...team, nextMatch: { ...team.nextMatch, opponent: "AGDE BASKET", venueName: "GYMNASE DEMO" } }) as TeamOverviewDto;
    render(<TeamPageView {...props} {...links} tab="apercu" loadOverview={() => Promise.resolve(shouting(TEAM))} />);
    expect(await screen.findByText("À Agde Basket")).toBeTruthy();
    expect(screen.getByText("Gymnase Demo")).toBeTruthy();
    expect(href(/Voir la séance/)).toBe("/public/demo/entrainements?equipe=t1&seance=s1");
    expect(href(/Alix Exemple/)).toBe("/public/demo/joueurs/c1?equipe=t1");
    cleanup();
    render(<TeamPageView {...props} {...links} tab="apercu" loadOverview={() => Promise.resolve(FAMILY)} />);
    await screen.findByText("À Agde");
    expect(screen.queryByText(/Voir la séance/)).toBeNull();
  });
});
