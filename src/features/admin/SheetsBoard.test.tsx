// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { EmarqueTrackingMatchDto } from "@/lib/api/emarqueTracking";
import type { IssueDto } from "@/lib/api/issues";

const { resolve, relaunch, refresh } = vi.hoisted(() => ({ resolve: vi.fn(), relaunch: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", async () => (await import("@/lib/ui/navigation.fixture")).navigationMock("/feuilles", { refresh }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { issues: { resolve }, emarqueTracking: { relaunch }, matchSheets: { deposit: vi.fn() } } }));

import { SheetsBoard } from "./SheetsBoard";
import { sheetsToCheck } from "./stats-groups";

const match = (matchId: string, state: EmarqueTrackingMatchDto["state"], over: Partial<EmarqueTrackingMatchDto> = {}): EmarqueTrackingMatchDto => ({
  matchId, numero: "1480", matchDatetime: "2026-12-20T15:00:00Z", teamName: "U15 F", opponentName: `Adversaire ${matchId}`, isHome: true, scoreHome: 62, scoreAway: 55, state, sheetReceived: false,
  nextCheckAt: null, lastCheckAt: null, lastCheckResult: null, importedAt: null, problems: [], clubPlayersLinked: 0, clubPlayersTotal: 0, ...over,
});
const warning = (severity: "info" | "error", message: string) => ({ code: message, severity, message }) as IssueDto["qualityWarnings"][number];
const sheet = (matchId: string, type: IssueDto["type"], over: Partial<IssueDto> = {}): IssueDto => ({
  key: matchId, matchId, numero: "1480", opponentName: "Mauguio", matchDatetime: "2026-12-20T15:00:00Z", integration: "emarque", type, severity: "error", status: "open", title: "U15 F, Mauguio", context: "Dimanche 20 décembre", message: "", technicalCode: "X",
  qualityWarnings: [], relatedMatches: [{ matchId, numero: "1480", teamName: "U15 F", opponentName: "Mauguio", matchDatetime: "2026-12-20T15:00:00Z", venueLabel: null, isHome: true, coaches: [{ name: "Sacha", phone: "06 00 00 00 02" }] }], createdAt: null, resolvedAt: null, ...over,
});
const show = (matches: EmarqueTrackingMatchDto[], issues: IssueDto[] = [], view = "toutes") => {
  window.history.replaceState(null, "", `/feuilles?vue=${view}`);
  return render(<SheetsBoard clubId="club-1" clubSlug="club-a" toCollect={[]} toCheck={sheetsToCheck(matches, issues)} tracking={matches} />);
};
const region = (name: string) => within(screen.getByRole("region", { name }));
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const filter = (name: RegExp) => {
  fireEvent.click(button(/^Filtrer/));
  fireEvent.click(screen.getByRole("radio", { name }), { detail: 1 });
};

beforeEach(() => {
  vi.resetAllMocks();
  window.matchMedia = ((query: string) => ({ matches: true, media: query })) as never;
  resolve.mockResolvedValue({});
  relaunch.mockResolvedValue({});
});
afterEach(cleanup);

it("trois vues gardées dans l'adresse ; « À récupérer » reste en place pendant qu'on regarde ailleurs", () => {
  show([match("r", "needs_review")], [], "");
  const collect = screen.getByText("Aucune feuille à récupérer");
  expect(collect.closest("[hidden]")).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "À vérifier" }));
  expect(window.location.search).toBe("?vue=verifier");
  expect(document.body.contains(collect) && collect.closest("[hidden]")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "U15 F contre Adversaire r" })).toBeTruthy();
});

it("à vérifier : ce qui bloque avant les remarques, le coach, et publier après une question", async () => {
  show([match("r", "needs_review", { problems: ["Repli"], importedAt: "2026-12-20T18:10:00Z" })], [sheet("r", "emarque_needs_review", { qualityWarnings: [warning("info", "Licence non lue"), warning("error", "Total 60 différent de 62")] })], "verifier");
  expect(screen.getAllByText(/Licence non lue|Total 60/).map((e) => e.textContent)).toEqual(["Total 60 différent de 62", "Licence non lue"]);
  expect(screen.getByRole("link", { name: /^Ouvrir et vérifier/ }).getAttribute("href")).toBe("/c/club-a/matchs/r?tab=emarque");
  expect(screen.getByRole("link", { name: /Appeler Sacha/ }).getAttribute("href")).toBe("tel:0600000002");
  expect(screen.getByText("Lue le dim. 20 déc., 19:10")).toBeTruthy();
  fireEvent.click(button("Publier quand même"));
  fireEvent.click((await screen.findAllByRole("button", { name: "Annuler" }))[0]!);
  expect(resolve).not.toHaveBeenCalled();
  fireEvent.click(button("Publier quand même"));
  fireEvent.click(await screen.findByRole("button", { name: "Publier la feuille" }));
  await waitFor(() => expect(resolve).toHaveBeenCalledExactlyOnceWith("club-1", "r"));
  await waitFor(() => expect(refresh).toHaveBeenCalled());
});

it("illisible : relancer, jamais publier ; un match connu des seules anomalies est là aussi, sans doublon", async () => {
  show([match("e", "error")], [sheet("e", "emarque_import_error"), sheet("x", "emarque_import_error")], "verifier");
  expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["U15 F contre Adversaire e", "U15 F, Mauguio"]);
  expect(screen.getAllByText("La feuille n'a pas pu être lue.")).toHaveLength(2);
  expect(screen.queryByRole("button", { name: /Publier/ })).toBeNull();
  fireEvent.click(button("Relancer, U15 F contre Adversaire e"));
  await waitFor(() => expect(relaunch).toHaveBeenCalledWith("club-1", "e"));
});

it("toutes : chaque match dans son groupe, un filtre par état présent", () => {
  show([match("p", "published"), match("n", "not_available"), match("w", "waiting"), match("l", "processing"), match("r", "needs_review")]);
  expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["À vérifier", "En attente", "Sans feuille", "Publiées"]);
  expect(region("En attente").getAllByText(/Lecture en cours|Essai au prochain passage/)).toHaveLength(2);
  filter(/^Sans feuille/);
  expect(window.location.search).toBe("?vue=toutes&etat=missing");
  expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Sans feuille"]);
  expect(screen.getByText("Comment ça marche")).toBeTruthy();
});

it("toutes : date, rencontre, score, dernier essai, lecture, joueurs rattachés, lien", () => {
  show([match("w", "waiting", { nextCheckAt: "2026-12-25T09:15:00Z", lastCheckAt: "2026-12-25T01:15:00Z", lastCheckResult: "Identifiants FBI refusés" }), match("p", "published", { importedAt: "2026-12-20T18:10:00Z", clubPlayersLinked: 8, clubPlayersTotal: 10 }), match("q", "published", { clubPlayersLinked: 10, clubPlayersTotal: 10 })]);
  for (const part of ["Prochain essai ven. 25 déc., 10:15", "Dernier essai ven. 25 déc., 02:15 : Identifiants FBI refusés", "Lue le dim. 20 déc., 19:10, joueurs du club rattachés : 8 sur 10", "2 joueurs non rattachés"]) expect(screen.getByText(part)).toBeTruthy();
  expect(screen.getAllByText("Dimanche 20 décembre, 16:00, rencontre 1480")).toHaveLength(3);
  expect(screen.getAllByText(/non rattaché/)).toHaveLength(1);
  expect(screen.getByRole("link", { name: "Ouvrir le match U15 F contre Adversaire p" }).getAttribute("href")).toBe("/c/club-a/matchs/p?tab=emarque");
});

it("une lecture en cours ne se relance pas, une feuille reçue si ; les plus récents d'abord", () => {
  show([match("vieux", "processing", { matchDatetime: "2026-12-01T15:00:00Z" }), match("recu", "waiting", { sheetReceived: true }), match("neuf", "waiting", { matchDatetime: "2026-12-21T15:00:00Z" })]);
  expect(screen.getAllByRole("link", { name: /^Ouvrir le match/ }).map((l) => l.getAttribute("href")!.match(/matchs\/(\w+)/)![1])).toEqual(["neuf", "recu", "vieux"]);
  expect(screen.getByText("Feuille reçue, statistiques pas encore lues")).toBeTruthy();
  expect(screen.getAllByRole("button", { name: /^Relancer/ }).map((b) => b.getAttribute("aria-label"))).toEqual(["Relancer, U15 F contre Adversaire neuf", "Relancer, U15 F contre Adversaire recu"]);
});

it("vides et pannes : chaque vue le dit, sans gêner les autres", () => {
  show([], [], "verifier");
  expect(screen.getByText("Aucune feuille à vérifier")).toBeTruthy();
  fireEvent.click(screen.getByRole("radio", { name: "Toutes" }));
  expect(screen.getByText("Aucun match joué cette saison")).toBeTruthy();
  cleanup();
  window.history.replaceState(null, "", "/feuilles");
  render(<SheetsBoard clubId="club-1" clubSlug="club-a" toCollect={null} toCheck={null} tracking={[match("p", "published")]} />);
  fireEvent.click(button("Réessayer"));
  expect(refresh).toHaveBeenCalled();
  fireEvent.click(screen.getByRole("radio", { name: "Toutes" }));
  expect(screen.getByRole("heading", { name: "Publiées" })).toBeTruthy();
});

it("relecture ratée après un dépôt : la dernière liste connue reste sous le message", () => {
  window.history.replaceState(null, "", "/feuilles");
  const sheet = { matchId: "m1", homeTeam: "Club A", awayTeam: "Club B", numero: "12" } as never;
  const board = (toCollect: [] | null) => <SheetsBoard clubId="c" clubSlug="a" toCollect={toCollect} toCheck={[]} tracking={[]} />;
  const { rerender } = render(board([sheet] as never));
  rerender(board(null));
  expect(screen.getByText("Feuilles à récupérer indisponibles")).toBeTruthy();
  expect(screen.getByRole("listitem", { name: "Club A – Club B" })).toBeTruthy();
});
