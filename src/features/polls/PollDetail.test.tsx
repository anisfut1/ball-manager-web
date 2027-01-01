// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PollResultsDto } from "@/lib/api/polls";
import { PollDetail } from "./PollDetail";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", async () => (await import("@/lib/ui/navigation.fixture")).navigationMock("/c/demo/sondages/p1", { push, refresh: vi.fn() }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { polls: { recipients: vi.fn().mockResolvedValue({ recipients: [], nextCursor: null, total: 0 }) } } }));

beforeEach(() => {
  push.mockClear();
  address("");
  window.matchMedia = vi.fn().mockReturnValue({ matches: true });
});
afterEach(cleanup);

const OUI = "00000000-0000-4000-8000-000000000001";
const NON = "00000000-0000-4000-8000-000000000002";
const reminders = { used: 1, max: 3, nextAllowedAt: null, history: [] };

/** Joignables 38 dont 20 ont répondu ; 3 non joignables sans réponse ; 2 non joignables ont répondu. */
function results(over: Partial<PollResultsDto> = {}): PollResultsDto {
  return {
    pollId: "p1", title: null, answerType: "single", status: "sent", open: true, closesAt: "2026-12-20T19:00:00.000Z",
    totals: { targeted: 43, reachable: 38, unreachable: 5, answered: 22, noResponse: 18, unreachableNoResponse: 3 },
    options: [{ id: OUI, label: "Oui", count: 15 }, { id: NON, label: "Non", count: 7 }],
    byCategory: [
      { category: "U11", label: "U11", targeted: 25, reachable: 20, answered: 14, noResponse: 6, unreachableNoResponse: 5, options: [{ id: OUI, label: "Oui", count: 12 }, { id: NON, label: "Non", count: 2 }] },
      { category: null, label: "Sans catégorie", targeted: 18, reachable: 18, answered: 8, noResponse: 12, unreachableNoResponse: 0, options: [{ id: OUI, label: "Oui", count: 3 }, { id: NON, label: "Non", count: 5 }] },
    ],
    reminders,
    resultsVisibility: "staff",
    nextAutoReminderAt: null,
    ...over,
  };
}
const categoryOptions = [{ category: "U11", label: "U11", count: 25 }, { category: null, label: "Sans catégorie", count: 18 }];
function address(query: string) {
  window.history.replaceState(null, "", `/c/demo/sondages/p1${query ? `?${query}` : ""}`);
}
const poll = { id: "p1", heading: "Repas", scope: "club" as const, closedAt: null, canReopen: false };
const view = (r: PollResultsDto) => render(<PollDetail clubId="c" clubSlug="demo" poll={poll} results={r} categories={categoryOptions} timezone="Europe/Paris" answeredInAll={22} canExport={false} />);
const counts = () => within(screen.getByRole("region", { name: "Réponses reçues" }));

describe("chiffres", () => {
  it("viennent de totals ; « Sans réponse » = noResponse, pas targeted − answered ; barres en part des répondants", () => {
    view(results());
    expect([...counts().getByText("réponses").closest("dl")!.children].map((c) => `${c.lastChild!.textContent} ${c.firstChild!.textContent}`)).toEqual(["22 réponses", "18 sans réponse", "3 sans compte"]);
    expect(screen.getByText("15 voix, 68 %")).toBeTruthy();
    expect(counts().getByRole("button", { name: "Relancer" })).toBeTruthy();
    expect(screen.getByText("1 sur 3 envoyée")).toBeTruthy();
  });

  it("relance : prochaine date, limite atteinte ; clos ou tous répondu : plus de bouton", () => {
    view(results({ reminders: { used: 1, max: 3, nextAllowedAt: "2999-01-08T17:02:00.000Z", history: [] } }));
    expect(counts().getByText("Prochaine relance le 8 janv., 18:02")).toBeTruthy();
    cleanup();
    view(results({ reminders: { used: 3, max: 3, nextAllowedAt: null, history: [] } }));
    expect(counts().getByText("Limite de 3 relances atteinte")).toBeTruthy();
    cleanup();
    view(results({ open: false }));
    expect(counts().queryByRole("button")).toBeNull();
  });
});

describe("taux de réponse", () => {
  it("14 joignables, 1 réponse d'un joignable et 1 d'un non joignable : 2 / 15, soit 13 %, jamais plus de 100 %", () => {
    const totals = { targeted: 20, reachable: 14, unreachable: 6, answered: 2, noResponse: 13, unreachableNoResponse: 5 };
    view(results({ totals, byCategory: [{ category: "U11", label: "U11", targeted: 20, reachable: 14, answered: 2, noResponse: 13, unreachableNoResponse: 5, options: [{ id: OUI, label: "Oui", count: 2 }, { id: NON, label: "Non", count: 0 }] }] }));
    const row = screen.getByRole("figure").querySelector('[data-row="U11"]') as HTMLElement;
    expect(within(row).getByText("13 %")).toBeTruthy();
    expect(within(row).getByText("2 sur 15")).toBeTruthy();
  });

  it("tous les joignables ont répondu et un non joignable aussi : 100 %, pas davantage", () => {
    const totals = { targeted: 10, reachable: 8, unreachable: 2, answered: 9, noResponse: 0, unreachableNoResponse: 1 };
    const options = [{ id: OUI, label: "Oui", count: 9 }, { id: NON, label: "Non", count: 0 }];
    view(results({ totals, options, byCategory: [{ ...results().byCategory[0]!, answered: 9, noResponse: 0, options }] }));
    expect(within(screen.getByRole("figure").querySelector('[data-row="U11"]') as HTMLElement).getByText("100 %")).toBeTruthy();
    expect(screen.queryByText(/1[1-9]\d %/)).toBeNull();
  });
});

describe("graphique — choix", () => {
  it("figure titrée, première ligne « Tout le club », puis une ligne par catégorie", () => {
    view(results());
    const figure = screen.getByRole("figure", { name: "Réponses par catégorie" });
    const rows = figure.querySelectorAll("[data-row]");
    expect([...rows].map((r) => r.getAttribute("data-row"))).toEqual(["all", "U11", "null"]);
    expect(within(rows[0] as HTMLElement).getByText("Tout le club")).toBeTruthy();
    expect(within(rows[1] as HTMLElement).getByText("70 %")).toBeTruthy(); // 14 / 20
    expect(within(rows[1] as HTMLElement).getByText("14 sur 20")).toBeTruthy();
  });

  it("largeurs proportionnelles ; valeur écrite seulement à partir de 10 %", () => {
    view(results());
    const row = screen.getByRole("figure").querySelector('[data-row="U11"]') as HTMLElement;
    // Oui 12, Non 2, Sans réponse 6 : total 20.
    const share = (key: string) => Number(row.querySelector(`[data-segment="${key}"]`)!.getAttribute("data-share"));
    expect(share(OUI)).toBeCloseTo(60, 1);
    expect(share(NON)).toBeCloseTo(10, 1);
    expect(share("none")).toBeCloseTo(30, 1);
    expect((row.querySelector(`[data-segment="${OUI}"]`) as HTMLElement).style.width).toBe("60%");
    expect(row.querySelector(`[data-segment="${OUI}"]`)!.textContent).toBe("12");
    expect(row.querySelector('[data-segment="none"]')!.textContent).toBe("6");
    // En U11, Non pèse tout juste 10 % : sa valeur est écrite.
    expect(row.querySelector(`[data-segment="${NON}"]`)!.textContent).toBe("2");
  });

  it("en dessous de 10 %, le segment existe mais n'écrit rien", () => {
    const r = results();
    r.byCategory[0] = { ...r.byCategory[0]!, answered: 11, noResponse: 8, options: [{ id: OUI, label: "Oui", count: 10 }, { id: NON, label: "Non", count: 1 }] }; // Non : 1 / 19
    view(r);
    const segment = screen.getByRole("figure").querySelector(`[data-row="U11"] [data-segment="${NON}"]`)!;
    expect(Number(segment.getAttribute("data-share"))).toBeLessThan(10);
    expect(segment.textContent).toBe("");
  });

  it("survol d'un segment : ligne de détail « U11, Oui : 12 sur 20, 60 % »", () => {
    view(results());
    fireEvent.mouseEnter(screen.getByRole("figure").querySelector(`[data-row="U11"] [data-segment="${OUI}"]`)!);
    expect(screen.getByText("U11, Oui : 12 sur 20, 60 %")).toBeTruthy();
  });

  it("tableau équivalent replié « Voir les chiffres »", () => {
    view(results());
    expect(screen.getByText("Voir les chiffres")).toBeTruthy();
    const table = screen.getByRole("table", { hidden: true });
    expect(within(table).getAllByRole("row", { hidden: true })).toHaveLength(4);
  });
});

describe("graphique — cas particuliers", () => {
  it("plus de 3 options : pas d'empilement par catégorie, seulement le taux de réponse", () => {
    const ids = ["a", "b", "c", "d"].map((x, i) => `0000000${i}-0000-4000-8000-00000000000${i}`);
    const options = ids.map((id, i) => ({ id, label: `Choix ${i + 1}`, count: i + 1 }));
    view(results({ options, byCategory: [{ ...results().byCategory[0]!, options }] }));
    const figure = screen.getByRole("figure");
    expect(screen.getByRole("region", { name: "Résultats" }).querySelectorAll("li")).toHaveLength(4);
    expect(figure.querySelector(`[data-row="U11"] [data-segment="${ids[0]}"]`)).toBeNull();
    expect(figure.querySelector('[data-row="U11"] [data-segment="answered"]')).toBeTruthy();
    expect(figure.querySelector('[data-row="U11"] [data-segment="none"]')).toBeTruthy();
  });

  it("choix multiple : une barre simple par option, part des répondants, jamais plus de 100 %", () => {
    // 22 répondants ; 22 + 21 + 5 = 48 cases cochées : la somme des options dépasse largement `answered`.
    const options = [{ id: OUI, label: "Oui", count: 22 }, { id: NON, label: "Non", count: 21 }, { id: "00000000-0000-4000-8000-000000000003", label: "Peut-être", count: 5 }];
    view(results({ answerType: "multiple", options, byCategory: [{ ...results().byCategory[0]!, options }] }));
    const figure = screen.getByRole("figure");
    expect(figure.querySelector(`[data-row="U11"] [data-segment="${OUI}"]`)).toBeNull();
    expect(screen.getByText("22 voix, 100 %")).toBeTruthy();
    expect(screen.getByText("21 voix, 95 %")).toBeTruthy();
    // Le taux de réponse par catégorie reste affiché.
    expect(figure.querySelector('[data-row="U11"] [data-segment="answered"]')).toBeTruthy();
  });

  it("texte libre : taux de réponse seulement", () => {
    view(results({ answerType: "text", options: [], byCategory: [{ ...results().byCategory[0]!, options: [] }] }));
    const figure = screen.getByRole("figure");
    expect(screen.getByText(/Réponses libres/)).toBeTruthy();
    expect([...figure.querySelectorAll('[data-row="U11"] [data-segment]')].map((s) => s.getAttribute("data-segment"))).toEqual(["answered", "none"]);
  });
});

describe("filtre par catégories (URL)", () => {
  it("clic sur une catégorie du graphique : ?categories=U11", () => {
    view(results());
    fireEvent.click(within(screen.getByRole("figure")).getByRole("button", { name: "U11" }));
    expect(push).toHaveBeenCalledWith("/c/demo/sondages/p1?categories=U11", { scroll: false });
  });

  it("le filtre dit ce qui est choisi, l'enlève, et s'applique en une fois, en gardant le reste de l'adresse", () => {
    address("categories=U11,_none&status=answered");
    view(results());
    const button = screen.getByRole("button", { name: "Filtrer : U11, Sans catégorie" });
    expect(screen.getByRole("link", { name: "Enlever les filtres" }).getAttribute("href")).toBe("/c/demo/sondages/p1?status=answered");
    fireEvent.click(button);
    const panel = within(screen.getByRole("dialog", { name: "Filtrer" }));
    expect(panel.getByRole("button", { name: /^U11/, pressed: true })).toBeTruthy();
    fireEvent.click(panel.getByRole("button", { name: /^U11/ }));
    // Deux appuis rapprochés comptent tous les deux : rien ne se relit avant « Voir les réponses ».
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(panel.getByRole("button", { name: "Voir les réponses" }));
    expect(push).toHaveBeenLastCalledWith("/c/demo/sondages/p1?categories=_none&status=answered", { scroll: false });
  });

  it("avec un filtre, la première ligne s'appelle « Sélection »", () => {
    address("categories=U11");
    view(results());
    expect(within(screen.getByRole("figure").querySelector('[data-row="all"]') as HTMLElement).getByText("Sélection")).toBeTruthy();
  });
});
