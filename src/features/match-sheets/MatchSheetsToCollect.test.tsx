// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, ApiUnreachableError } from "@/lib/api/client";
import type { MatchSheetToCollectDto } from "@/lib/api/matchSheets";

const { deposit, refresh } = vi.hoisted(() => ({ deposit: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { matchSheets: { deposit } } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

import { MatchSheetsToCollect } from "./MatchSheetsToCollect";
import { FBI_SEARCH_URL } from "./match-sheets";

const match = (n: number, over: Partial<MatchSheetToCollectDto> = {}): MatchSheetToCollectDto => ({
  matchId: `m${n}`, season: "2026-2027", division: "Départementale U15", divisionCode: "DMU15", matchDatetime: "2026-12-19T19:00:00.000Z", homeTeam: `Équipe ${n}`, awayTeam: "Visiteurs", opponent: "Visiteurs", numero: String(1000 + n), ...over,
});
const show = (matches: MatchSheetToCollectDto[]) => render(<MatchSheetsToCollect clubId="club-1" clubSlug="club-a" matches={matches} />);
const row = (n: number) => screen.getByRole("listitem", { name: `Équipe ${n} – Visiteurs` });
const missingRow = (n: number) => screen.queryByRole("listitem", { name: `Équipe ${n} – Visiteurs` });
const receivedList = () => within(screen.getByRole("list", { name: "Feuilles reçues" }));
const sheet = (name = "feuille.pdf") => new File(["%PDF"], name);
const drop = (n: number, ...files: File[]) => fireEvent.drop(row(n), { dataTransfer: { files } });
const alreadyReceived = () => new ApiError(409, "MATCH_SHEET_ALREADY_RECEIVED", "Une feuille est déjà rattachée à ce match.");

const writeText = vi.fn();
const fetchSpy = vi.fn();
const openSpy = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
  deposit.mockResolvedValue({});
  vi.stubGlobal("fetch", fetchSpy);
  vi.stubGlobal("open", openSpy);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("US-01 — liste des feuilles à récupérer", () => {
  it("CA-04 : saison, division, date, équipes et numéro de rencontre sur la ligne", () => {
    show([match(1)]);
    const text = row(1).textContent;
    for (const value of ["Équipe 1 – Visiteurs", "2026-2027", "DMU15, Départementale U15", "Samedi 19 décembre", "20:00", "1001"]) expect(text).toContain(value);
  });

  it("CA-05 : les 15 matchs du week-end sont affichés", () => {
    show(Array.from({ length: 15 }, (_, i) => match(i + 1)));
    expect(within(screen.getByRole("list", { name: /^Feuilles à récupérer/ })).getAllByRole("listitem")).toHaveLength(15);
  });

  it("dit ce qui manque plutôt que d'afficher un vide, et n'offre rien à copier sans numéro", () => {
    show([match(1, { season: null, division: null, divisionCode: null, matchDatetime: null, numero: null })]);
    expect(row(1).textContent).toContain("Date inconnue");
    expect(screen.queryByRole("button", { name: /^Copier/ })).toBeNull();
  });

  it("aucun match : le dit", () => {
    show([]);
    expect(screen.getByText("Aucune feuille à récupérer")).toBeTruthy();
  });
});

describe("US-02 — copier le numéro de rencontre", () => {
  it("CA-08, CA-09 : copie exactement le numéro de la ligne cliquée et le confirme", async () => {
    show([match(1), match(2)]);
    fireEvent.click(screen.getByRole("button", { name: "Copier le numéro 1002" }));
    expect(await screen.findByText("Numéro 1002 copié")).toBeTruthy();
    expect(writeText.mock.calls).toEqual([["1002"]]);
  });

  it("presse-papiers refusé : le dit au lieu d'annoncer une copie", async () => {
    writeText.mockRejectedValue(new Error("refusé"));
    show([match(1)]);
    fireEvent.click(screen.getByRole("button", { name: "Copier le numéro 1001" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Copie impossible");
  });
});

describe("US-03 — ouvrir FBI", () => {
  it("bouton par match : copie son numéro et ouvre FBI, sans critère dans l'adresse ; absent sans numéro", async () => {
    show([match(1), match(2, { numero: null })]);
    const link = screen.getByRole("link", { name: /^Copier le n°/ });
    expect(link.getAttribute("href")).toBe(FBI_SEARCH_URL);
    expect(link.getAttribute("target")).toBe("_blank");
    fireEvent.click(link);
    expect(await screen.findByText("Numéro 1001 copié")).toBeTruthy();
    expect(writeText.mock.calls).toEqual([["1001"]]);
  });

  it("dates de la semaine : chacune se copie au format de FBI", async () => {
    show([match(1), match(2, { matchDatetime: "2026-12-20T14:00:00.000Z" })]);
    fireEvent.click(screen.getByRole("button", { name: "Copier la date de début, 19/12/2026" }));
    expect(await screen.findByText("Date 19/12/2026 copiée")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copier la date de fin, 20/12/2026" }));
    await waitFor(() => expect(writeText.mock.calls).toEqual([["19/12/2026"], ["20/12/2026"]]));
  });

  it("CA-10 : un lien normal vers l'écran de recherche, dans un nouvel onglet", () => {
    show([match(1)]);
    const link = screen.getByRole("link", { name: /^Ouvrir FBI/ });
    expect(link.getAttribute("href")).toBe("https://extranet.ffbb.com/fbi/rechercherRencontreSaisieResultat.fbi");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("CA-11 : le lien ne porte aucun critère ni action, et Ball Manager ne garde aucune prise sur l'onglet", () => {
    show([match(1)]);
    const url = new URL(FBI_SEARCH_URL);
    expect([url.search, url.hash]).toEqual(["", ""]);
    fireEvent.click(screen.getByRole("link", { name: /^Ouvrir FBI/ }));
    expect(openSpy).not.toHaveBeenCalled();
  });

  it("CA-12, CA-19 : ni l'écran, ni le lien, ni un dépôt n'envoient de requête ou ne chargent quoi que ce soit de FBI", async () => {
    show([match(1)]);
    fireEvent.click(screen.getByRole("link", { name: /^Ouvrir FBI/ }));
    drop(1, sheet());
    await screen.findByRole("list", { name: "Feuilles reçues" });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(document.querySelectorAll("iframe, form, img[src*='ffbb'], link[href*='ffbb']")).toHaveLength(0);
  });
});

describe("US-04 — déposer une feuille", () => {
  it("CA-13 : le fichier part pour le match de la ligne, qui passe à « Feuille reçue » et sort de la liste", async () => {
    show([match(1), match(2)]);
    const file = sheet();
    drop(2, file);
    expect((await screen.findByRole("list", { name: "Feuilles reçues" })).textContent).toContain("Feuille reçue");
    expect(deposit.mock.calls).toEqual([["club-1", "m2", file]]);
    expect(missingRow(2)).toBeNull();
    expect(missingRow(1)).toBeTruthy();
    expect(receivedList().getByRole("link", { name: "Ouvrir le match Équipe 2 – Visiteurs" }).getAttribute("href")).toBe("/c/club-a/matchs/m2?tab=emarque");
    expect(refresh).toHaveBeenCalled();
  });

  it("CA-13 : même dépôt avec le sélecteur de fichier", async () => {
    show([match(1)]);
    const file = sheet();
    fireEvent.change(screen.getByLabelText("Fichier de la feuille du match Équipe 1 – Visiteurs"), { target: { files: [file] } });
    await screen.findByRole("list", { name: "Feuilles reçues" });
    expect(deposit).toHaveBeenCalledWith("club-1", "m1", file);
  });

  it("CA-15 : connexion perdue, l'échec est affiché, le match reste et le même fichier peut être renvoyé", async () => {
    deposit.mockRejectedValueOnce(new ApiUnreachableError(new Error("réseau")));
    show([match(1)]);
    const file = sheet();
    drop(1, file);
    expect((await screen.findByRole("alert")).textContent).toContain("L'envoi a échoué");
    expect(screen.queryByText("Feuille reçue")).toBeNull();
    await waitFor(() => expect(within(row(1)).getByRole("button", { name: /^Déposer/ }).hasAttribute("disabled")).toBe(false));

    drop(1, file);
    await screen.findByRole("list", { name: "Feuilles reçues" });
    expect(deposit).toHaveBeenCalledTimes(2);
  });

  it("CA-24 : le motif du refus d'un mauvais fichier est affiché, et le match reste dans la liste", async () => {
    deposit.mockRejectedValue(new ApiError(400, "NOT_A_MATCH_SHEET", "Ce fichier n'est pas une feuille e-Marque."));
    show([match(1)]);
    drop(1, sheet());
    expect((await screen.findByRole("alert")).textContent).toBe("Ce fichier n'est pas une feuille e-Marque.");
    expect(missingRow(1)).toBeTruthy();
  });

  it("CA-16 : une feuille existe déjà, rien n'est remplacé si la personne annule", async () => {
    deposit.mockRejectedValueOnce(alreadyReceived());
    show([match(1)]);
    drop(1, sheet());
    const dialog = await screen.findByRole("alertdialog");
    expect(deposit).toHaveBeenCalledTimes(1);
    fireEvent.click(within(dialog).getAllByRole("button", { name: "Annuler" }).at(-1)!);
    expect((await screen.findByRole("alert")).textContent).toContain("la feuille déjà reçue est gardée");
    expect(deposit).toHaveBeenCalledTimes(1);
  });

  it("CA-17 : remplacement confirmé, le même fichier repart avec l'accord explicite", async () => {
    deposit.mockRejectedValueOnce(alreadyReceived());
    show([match(1)]);
    const file = sheet();
    drop(1, file);
    fireEvent.click(await screen.findByRole("button", { name: "Remplacer la feuille" }));
    await screen.findByRole("list", { name: "Feuilles reçues" });
    expect(deposit.mock.calls[1]).toEqual(["club-1", "m1", file, { replace: true }]);
  });

  it("CA-18 : 15 dépôts l'un après l'autre vident la liste", async () => {
    show(Array.from({ length: 15 }, (_, i) => match(i + 1)));
    for (let n = 1; n <= 15; n += 1) {
      drop(n, sheet(`${n}.pdf`));
      await waitFor(() => expect(receivedList().getAllByRole("listitem")).toHaveLength(n));
    }
    expect(screen.getByText("Aucune feuille à récupérer")).toBeTruthy();
    expect(deposit.mock.calls.map((call) => call[1])).toEqual(Array.from({ length: 15 }, (_, i) => `m${i + 1}`));
  });

  it("plusieurs fichiers sur une ligne : aucun n'est envoyé", async () => {
    show([match(1)]);
    drop(1, sheet("a.pdf"), sheet("b.pdf"));
    expect((await screen.findByRole("alert")).textContent).toContain("une seule feuille");
    expect(deposit).not.toHaveBeenCalled();
  });

  it("un fichier lâché à côté d'une ligne ne remplace pas la page", () => {
    show([match(1)]);
    expect(fireEvent.drop(document.body, { dataTransfer: { files: [sheet()] } })).toBe(false);
    expect(deposit).not.toHaveBeenCalled();
  });
});

describe("dépôt de plusieurs feuilles", () => {
  const zone = () => screen.getByRole("region", { name: "Déposer plusieurs feuilles" });
  const dropAll = (...files: File[]) => fireEvent.drop(zone(), { dataTransfer: { files } });
  const report = async () => {
    await within(zone()).findByText(/feuilles? reçues?$|^Aucune nouvelle/);
    return within(zone()).getByRole("status").textContent;
  };

  it("chaque ZIP part vers son match d'après son nom ; une feuille déjà reçue ou inconnue n'est pas envoyée", async () => {
    show([match(1), match(2), match(3)]);
    const [first, second, old] = [sheet("0034_DMU15_A_1001_CLUB_VISITEURS-1.zip"), sheet("0034_DMU15_A_1002_CLUB_VISITEURS-1 (1).zip"), sheet("0034_DMU15_A_900_CLUB_VISITEURS-1.zip")];
    dropAll(second, old, first, sheet("photo.jpg"));
    expect(await report()).toContain("2 feuilles reçues");
    expect(deposit.mock.calls).toEqual([["club-1", "m2", second], ["club-1", "m1", first]]);
    expect(within(zone()).getByRole("list", { name: "Fichiers ignorés", hidden: true }).textContent).toBe("0034_DMU15_A_900_CLUB_VISITEURS-1.zip");
    expect(within(zone()).getByRole("list", { name: "Fichiers à déposer à la main" }).textContent).toBe("photo.jpg");
    expect(missingRow(1)).toBeNull();
    expect(missingRow(3)).toBeTruthy();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("un échec n'arrête pas les suivants, et rien n'est jamais remplacé", async () => {
    deposit.mockRejectedValueOnce(new ApiUnreachableError(new Error("réseau"))).mockRejectedValueOnce(alreadyReceived());
    show([match(1), match(2), match(3)]);
    dropAll(...[1001, 1002, 1003].map((n) => sheet(`0034_DMU15_A_${n}_CLUB_VISITEURS-1.zip`)));
    expect(await report()).toContain("1 feuille reçue");
    expect(within(zone()).getByRole("list", { name: "Envois échoués" }).textContent).toContain("0034_DMU15_A_1001_CLUB_VISITEURS-1.zip : Connexion");
    expect(deposit.mock.calls.every((call) => call.length === 3)).toBe(true);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("le même fichier deux fois n'est envoyé qu'une fois", async () => {
    show([match(1), match(2)]);
    dropAll(sheet("0034_DMU15_A_1001_CLUB_VISITEURS-1.zip"), sheet("0034_DMU15_A_1001_CLUB_VISITEURS-1 (1).zip"));
    await report();
    expect(deposit).toHaveBeenCalledTimes(1);
  });
});
