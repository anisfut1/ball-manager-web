// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MatchTeamLifeDto } from "@/lib/api/teamLife";
import { ConvocationEditor } from "./ConvocationEditor";
import { HomeMatchConflicts, TeamMatchConflicts } from "./MatchConflicts";
import { openConflicts, type MatchConflict, type PersonMatchConflict } from "./match-conflicts";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(cleanup);
const TZ = "Europe/Paris";
const home = (over: Partial<PersonMatchConflict> = {}): PersonMatchConflict => ({
  licencieId: "l",
  firstName: "Lina",
  matches: [
    { id: "m1", teamName: "U15 (F)", startsAt: "2027-01-02T14:00:00Z", isHome: true, opponent: "LUNEL", relation: "PLAYER" },
    { id: "m2", teamName: "U18 (F)", startsAt: "2027-01-02T15:00:00Z", isHome: false, opponent: "AGDE", relation: "PLAYER" },
  ],
  ...over,
});
const team = (over: Partial<MatchConflict> = {}): MatchConflict => ({ licencieId: "l", firstName: "Lina", lastName: "Exemple", relation: "PLAYER", involved: true, other: { matchId: "m2", teamName: "U18 (F)", startsAt: "2027-01-02T15:00:00Z", relation: "PLAYER", convoked: false }, ...over });
const text = () => (document.body.textContent ?? "").replace(/\s+/g, " ");

describe("accueil", () => {
  it("les deux matchs avec leur lien ; conseil au joueur, prénom si l'appareil suit plusieurs personnes", () => {
    const { rerender } = render(<HomeMatchConflicts conflicts={[home()]} timezone={TZ} base="/public/demo" named={false} />);
    expect(text()).toContain("Deux matchs en même temps, samedi 2 janv.");
    expect(screen.getByRole("link", { name: "15:00 · U15 (F) contre Lunel" }).getAttribute("href")).toBe("/public/demo/matchs/m1");
    expect(screen.getByRole("link", { name: "16:00 · U18 (F) à Agde" })).toBeTruthy();
    expect(text()).toContain("Préviens tes coachs");
    rerender(<HomeMatchConflicts conflicts={[home()]} timezone={TZ} base="/public/demo" named />);
    expect(text()).toContain("Lina : deux matchs en même temps");
  });

  it("coach : dit lequel il coache, et conseille un remplaçant", () => {
    render(<HomeMatchConflicts conflicts={[home({ matches: [{ ...home().matches[0]!, relation: "COACH" }, home().matches[1]!] })]} timezone={TZ} base="/public/demo" named={false} />);
    expect(text()).toContain("contre Lunel (coach)");
    expect(text()).toContain("Organise-toi avec un autre coach");
  });

  it("réponse donnée à l'instant : l'alerte part dès qu'un des deux matchs est refusé", () => {
    const action = { type: "MATCH_AVAILABILITY", licencieId: "l", match: { id: "m2" }, currentResponse: null } as unknown as Parameters<typeof openConflicts>[1][number];
    const left = (value: string | null, licencieId = "l") => openConflicts([home({ licencieId })], [action], () => value).length;
    expect(left(null)).toBe(1);
    expect(left("AVAILABLE")).toBe(1);
    expect(left("UNAVAILABLE")).toBe(0);
    expect(left("DECLINED")).toBe(0);
    expect(left("UNAVAILABLE", "autre")).toBe(1);
  });
});

describe("écran du coach", () => {
  it("une ligne par personne, joueurs et coachs ; rien pour quelqu'un déjà hors de ce match", () => {
    const alix = { licencieId: "a", firstName: "Alix", lastName: "Testeur", relation: "COACH" as const };
    render(<TeamMatchConflicts timezone={TZ} conflicts={[team(), team({ ...alix, other: { ...team().other, teamName: "U11", relation: "COACH" } }), team({ licencieId: "n", firstName: "Noa", involved: false })]} />);
    expect(text()).toContain("2 personnes ont un autre match à la même heure");
    expect(text()).toContain("Lina Exemple : Joue avec U18 (F) à 16:00");
    expect(text()).toContain("Alix Testeur (coach) : Coache U11 à 16:00");
    expect(text()).not.toContain("Noa");
    cleanup();
    const { container } = render(<TeamMatchConflicts timezone={TZ} conflicts={[team({ involved: false })]} />);
    expect(container.innerHTML).toBe("");
  });

  it("choix des convoqués : l'autre match sous le nom, la personne reste sélectionnable", async () => {
    const reminders = { used: 0, max: 3, nextAllowedAt: null, history: [] };
    const data = {
      match: { id: "m1", team: { id: "t", name: "U15 (F)" }, startsAt: "2027-01-02T14:00:00Z", isHome: true, opponent: "LUNEL", venueName: "Gymnase", venueAddress: null, status: "scheduled" },
      canManage: true,
      matchClosed: false,
      availability: { openedAt: null, remindedAt: null, reminders, counts: { available: 0, unavailable: 0, uncertain: 0, noResponse: 1, total: 1 }, roster: [{ licencie: { id: "l", firstName: "Lina", lastName: "Exemple", photoUrl: null }, response: null, respondedAt: null }] },
      laundry: { assignee: null },
      conflicts: [team({ other: { ...team().other, convoked: true } })],
      convocation: null,
    } as unknown as MatchTeamLifeDto;
    const client = { saveDraft: vi.fn().mockResolvedValue({ ...data, convocation: { draft: { licencieIds: [], meetingAt: null, meetingPoint: null, meetingVenueId: null, coachMessage: null } } }), preview: vi.fn().mockResolvedValue({ recipientsCount: 0, samples: [], unavailableSelected: [], blockers: [] }) } as unknown as Parameters<typeof ConvocationEditor>[0]["client"];
    render(<ConvocationEditor client={client} data={data} timezone={TZ} matchHref="/m" />);
    await waitFor(() => expect(screen.getByText("Convoqué·e en U18 (F) à 16:00")).toBeTruthy());
    expect(screen.getByRole<HTMLInputElement>("checkbox").disabled).toBe(false);
  });
});
