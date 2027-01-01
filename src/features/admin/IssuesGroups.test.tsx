// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { IssueDto } from "@/lib/api/issues";

const { dismiss, restore, refresh } = vi.hoisted(() => ({ dismiss: vi.fn(), restore: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", async () => (await import("@/lib/ui/navigation.fixture")).navigationMock("/suivi", { refresh }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { issues: { dismiss, restore } } }));

import { IssuesGroups } from "./IssuesGroups";

const related = (over: Partial<IssueDto["relatedMatches"][number]> = {}) => ({ matchId: "m1", numero: "1510", teamName: "U13 M", opponentName: "Sète", matchDatetime: "2027-01-16T13:00:00Z", venueLabel: "Clavel", isHome: true, coaches: [{ name: "Sacha", phone: "06 00 00 00 02" }], ...over });
const issue = (over: Partial<IssueDto> = {}): IssueDto => ({
  key: "k1", matchId: "m1", numero: "1510", opponentName: "Sète", matchDatetime: "2027-01-16T13:00:00Z", integration: "scheduling", type: "venue_time_conflict", severity: "error", status: "open",
  title: "Clavel, 2 matchs en même temps", context: "Samedi 16 janvier", message: "", technicalCode: "X", qualityWarnings: [], relatedMatches: [related(), related({ matchId: "m2", numero: "1522", teamName: "SM1", isHome: false, coaches: [] })], createdAt: null, resolvedAt: null, ...over,
});
const show = (issues: IssueDto[], dismissed: IssueDto[] = [], sheets: number | null = 0) => render(<IssuesGroups issues={issues} dismissed={dismissed} sheetsToCheck={sheets} clubId="club-1" clubSlug="club-a" timeZone="Europe/Paris" />);
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const hrefs = (name: RegExp) => screen.getAllByRole("link", { name }).map((link) => link.getAttribute("href"));

beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState(null, "", "/suivi");
  for (const mock of [dismiss, restore]) mock.mockResolvedValue({});
});
afterEach(cleanup);

describe("IssuesGroups", () => {
  it("planning : une ligne par match, avec l'heure, le numéro, le coach à appeler et le lien ; le gymnase n'est pas répété", () => {
    show([issue()]);
    const [first, second] = screen.getAllByRole("link", { name: /Ouvrir le match/ }).map((link) => link.closest("li")!);
    expect(first!.textContent).toContain("14:00U13 M contre SèteRencontre 1510Appeler Sacha");
    expect(second!.textContent).toContain("SM1 à SèteRencontre 1522Pas de coach renseigné");
    expect(hrefs(/Ouvrir le match/)).toEqual(["/c/club-a/matchs/m1", "/c/club-a/matchs/m2"]);
    expect(hrefs(/Appeler Sacha/)).toEqual(["tel:0600000002"]);
    expect(screen.queryByText(/Rencontre 1510, Clavel/)).toBeNull();
  });

  it("équipe qui joue deux fois : le lieu de chaque match ; fermeture de plusieurs jours : le jour de chaque match", () => {
    show([issue({ type: "team_double_booking" }), issue({ key: "k2", type: "venue_closure_conflict", context: "Du 10 janvier au 20 janvier, toute la journée", relatedMatches: [related({ matchId: "m3" })] }), issue({ key: "k3", type: "venue_closure_conflict", context: "Samedi 16 janvier, toute la journée", relatedMatches: [related({ matchId: "m4" })] })]);
    expect(screen.getByText("Rencontre 1510, Clavel")).toBeTruthy();
    expect(screen.getAllByText(/^sam\. 16/)).toHaveLength(1);
  });

  it("retire, et montre le refus de l'API", async () => {
    show([issue()]);
    fireEvent.click(button(/^Retirer/));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(dismiss).toHaveBeenCalledExactlyOnceWith("club-1", "k1");
    dismiss.mockRejectedValue(new ApiError(500, "INTERNAL", "Retrait impossible."));
    fireEvent.click(button(/^Retirer/));
    expect(await screen.findByText("Retrait impossible.")).toBeTruthy();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("les feuilles à vérifier se traitent dans Feuilles : un lien, avec leur nombre", () => {
    show([issue()], [], 2);
    expect(hrefs(/2 feuilles de match à vérifier/)).toEqual(["/c/club-a/admin/feuilles?vue=verifier"]);
    cleanup();
    show([issue()]);
    expect(screen.queryByText(/feuille/)).toBeNull();
    cleanup();
    show([issue()], [], null);
    expect(screen.getByText("Feuilles à vérifier indisponibles")).toBeTruthy();
  });

  it("vue « Retirées », gardée dans l'adresse : on remet une anomalie ; vide, elle le dit", async () => {
    show([], [issue()]);
    expect(screen.getByText("Aucune anomalie")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Retirées" }));
    expect(window.location.search).toBe("?vue=retirees");
    fireEvent.click(button(/^Remettre/));
    await waitFor(() => expect(restore).toHaveBeenCalledExactlyOnceWith("club-1", "k1"));
    expect(refresh).toHaveBeenCalled();
    cleanup();
    show([issue()]);
    expect(screen.getByText("Aucune anomalie retirée")).toBeTruthy();
  });

  it("« À corriger » et « À vérifier », et l'explication de chaque groupe", () => {
    show([issue(), issue({ key: "k2", integration: "fbi_schedule", type: "fbi_schedule_mismatch", severity: "warning", relatedMatches: [] })]);
    for (const part of ["À corriger", "À vérifier", /Deux matchs qui se gênent/, /FBI fait foi/]) expect(screen.getByText(part)).toBeTruthy();
  });

  it("les mots de l'application : deux matchs dans la même salle, et ce qui diffère avec FBI", () => {
    show([issue({ context: "Samedi 16 janvier · moins de 120 min d'écart" }), issue({ key: "k2", integration: "fbi_schedule", type: "fbi_schedule_mismatch", title: "15:00 sur la FFBB, 16:00 sur FBI", context: "Samedi 9 janvier", relatedMatches: [] })]);
    expect(screen.getByRole("article", { name: "Deux matchs dans la même salle" }).textContent).toContain("Samedi 16 janvier, Clavel, moins de 120 min d'écart");
    expect(screen.getByRole("article", { name: "Horaire différent" }).textContent).toContain("15:00 sur la FFBB, 16:00 sur FBI. Samedi 9 janvier");
  });
});
