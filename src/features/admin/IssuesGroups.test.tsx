// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { IssueDto } from "@/lib/api/issues";

const { dismiss, restore, resolve, relaunch, refresh } = vi.hoisted(() => ({ dismiss: vi.fn(), restore: vi.fn(), resolve: vi.fn(), relaunch: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { issues: { dismiss, restore, resolve }, emarqueTracking: { relaunch } } }));

import { IssuesGroups, IssuesTotals } from "./IssuesGroups";

const related = (over: Partial<IssueDto["relatedMatches"][number]> = {}) => ({ matchId: "m1", numero: "1510", teamName: "U13 M", opponentName: "Sète", matchDatetime: "2027-01-16T13:00:00Z", venueLabel: "Clavel", isHome: true, coaches: [{ name: "Sacha", phone: "06 00 00 00 02" }], ...over });
const issue = (over: Partial<IssueDto> = {}): IssueDto => ({
  key: "k1", matchId: "m1", numero: "1510", opponentName: "Sète", matchDatetime: "2027-01-16T13:00:00Z", integration: "scheduling", type: "venue_time_conflict", severity: "error", status: "open",
  title: "Clavel, 2 matchs en même temps", context: "Samedi 16 janvier", message: "", technicalCode: "X", qualityWarnings: [], relatedMatches: [related(), related({ matchId: "m2", numero: "1522", teamName: "SM1", isHome: false, coaches: [] })], createdAt: null, resolvedAt: null, ...over,
});
const sheet = (type: IssueDto["type"], over: Partial<IssueDto> = {}) => issue({ integration: "emarque", type, title: "U15 F – Mauguio", relatedMatches: [related()], ...over });
const show = (issues: IssueDto[], dismissed: IssueDto[] = []) => render(<IssuesGroups issues={issues} dismissed={dismissed} clubId="club-1" clubSlug="club-a" timeZone="Europe/Paris" />);
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const hrefs = (name: RegExp) => screen.getAllByRole("link", { name }).map((link) => link.getAttribute("href"));

beforeEach(() => {
  vi.resetAllMocks();
  for (const mock of [dismiss, restore, resolve, relaunch]) mock.mockResolvedValue({});
});
afterEach(cleanup);

describe("IssuesGroups", () => {
  it("planning : une ligne par match, avec l'heure, le numéro, le coach à appeler et le lien ; le gymnase n'est pas répété", () => {
    show([issue()]);
    const [first, second] = screen.getAllByRole("link", { name: /Ouvrir le match/ }).map((link) => link.closest("li")!);
    expect(first!.textContent).toContain("14:00U13 M – Sèten°1510");
    expect(second!.textContent).toContain("Sète – SM1n°1522Pas de coach renseigné");
    expect(hrefs(/Ouvrir le match/)).toEqual(["/c/club-a/matchs/m1", "/c/club-a/matchs/m2"]);
    expect(hrefs(/06 00/)).toEqual(["tel:0600000002"]);
    expect(screen.queryByText(/n°1510 · Clavel/)).toBeNull();
  });

  it("équipe qui joue deux fois : le lieu de chaque match ; fermeture de plusieurs jours : le jour de chaque match", () => {
    show([issue({ type: "team_double_booking" }), issue({ key: "k2", type: "venue_closure_conflict", context: "Du 10 janvier au 20 janvier, toute la journée", relatedMatches: [related({ matchId: "m3" })] }), issue({ key: "k3", type: "venue_closure_conflict", context: "Samedi 16 janvier, toute la journée", relatedMatches: [related({ matchId: "m4" })] })]);
    expect(screen.getByText("n°1510 · Clavel")).toBeTruthy();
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

  it("feuille à vérifier : la raison qui bloque avant les remarques, publication après confirmation", async () => {
    show([sheet("emarque_needs_review", { qualityWarnings: [{ code: "a", severity: "info", message: "Licence non lue" }, { code: "b", severity: "error", message: "Total 60 différent de 62" }] })]);
    expect(screen.getAllByText(/Licence non lue|Total 60/).map((e) => e.textContent)).toEqual(["Total 60 différent de 62", "Licence non lue"]);
    expect(hrefs(/Ouvrir et vérifier/)).toEqual(["/c/club-a/matchs/m1?tab=emarque"]);
    expect(screen.queryByRole("button", { name: /Retirer|Relancer/ })).toBeNull();
    fireEvent.click(button("Publier quand même"));
    fireEvent.click((await screen.findAllByRole("button", { name: "Annuler" }))[0]!);
    expect(resolve).not.toHaveBeenCalled();
    fireEvent.click(button("Publier quand même"));
    fireEvent.click(await screen.findByRole("button", { name: "Publier" }));
    await waitFor(() => expect(resolve).toHaveBeenCalledExactlyOnceWith("club-1", "m1"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("feuille illisible : relancer, jamais publier", async () => {
    show([sheet("emarque_import_error")]);
    expect(screen.getByText("La feuille n'a pas pu être lue.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Publier/ })).toBeNull();
    fireEvent.click(button("Relancer"));
    await waitFor(() => expect(relaunch).toHaveBeenCalledWith("club-1", "m1"));
  });

  it("rien à traiter : le dit, et garde les anomalies retirées à portée", async () => {
    show([], [issue()]);
    expect(screen.getByText("Aucune anomalie, tout est en ordre")).toBeTruthy();
    fireEvent.click(button(/^Remettre/));
    await waitFor(() => expect(restore).toHaveBeenCalledExactlyOnceWith("club-1", "k1"));
    expect(refresh).toHaveBeenCalled();
  });

  it("badges « À corriger » et « À vérifier », leurs totaux, et l'explication de chaque groupe", () => {
    const list = [issue(), sheet("emarque_import_error", { key: "k2" }), sheet("emarque_needs_review", { key: "k3", severity: "warning" })];
    show(list);
    expect([screen.getAllByText("À corriger").length, screen.getAllByText("À vérifier").length]).toEqual([2, 1]);
    expect(screen.getByText(/Deux matchs qui se gênent/)).toBeTruthy();
    expect(screen.getByText(/avant de publier les statistiques/)).toBeTruthy();
    render(<IssuesTotals issues={list} />);
    expect(screen.getByText("2 à corriger")).toBeTruthy();
    expect(screen.getByText("1 à vérifier")).toBeTruthy();
  });
});
