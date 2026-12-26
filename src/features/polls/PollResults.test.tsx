// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PollResultsDto } from "@/lib/api/polls";
import { PollResults } from "./PollResults";

const push = vi.fn();
let search = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/c/demo/sondages/p1",
  useSearchParams: () => new URLSearchParams(search),
}));

beforeEach(() => {
  push.mockClear();
  search = "";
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
const view = (r: PollResultsDto) => render(<PollResults results={r} categoryOptions={categoryOptions} timezone="Europe/Paris" />);
const stat = (id: string) => within(screen.getByTestId(`stat-${id}`));

describe("bandeau de chiffres", () => {
  it("vient de totals ; « Sans réponse » = noResponse, pas targeted − answered", () => {
    view(results());
    expect(stat("answered").getByLabelText("22")).toBeTruthy();
    expect(stat("answered").getByText("sur 40 attendus, 55 %")).toBeTruthy();
    expect(stat("noResponse").getByLabelText("18")).toBeTruthy(); // 43 − 22 = 21 : jamais affiché
    expect(stat("noResponse").getByText("à relancer")).toBeTruthy();
    expect(stat("unreachable").getByLabelText("3")).toBeTruthy();
    expect(stat("unreachable").getByText("sans compte rattaché")).toBeTruthy();
    expect(stat("reminders").getByText("1 / 3")).toBeTruthy();
    expect(stat("reminders").getByText("maintenant")).toBeTruthy();
  });

  it("relances : prochaine date, ou limite atteinte", () => {
    view(results({ reminders: { used: 1, max: 3, nextAllowedAt: "2999-01-08T17:02:00.000Z", history: [] } }));
    expect(stat("reminders").getByText("prochaine possible le 8 janv., 18:02")).toBeTruthy();
    cleanup();
    view(results({ reminders: { used: 3, max: 3, nextAllowedAt: null, history: [] } }));
    expect(stat("reminders").getByText("limite atteinte")).toBeTruthy();
  });
});

describe("taux de réponse", () => {
  it("14 joignables, 1 réponse d'un joignable et 1 d'un non joignable : 2 / 15, soit 13 %, jamais plus de 100 %", () => {
    const totals = { targeted: 20, reachable: 14, unreachable: 6, answered: 2, noResponse: 13, unreachableNoResponse: 5 };
    view(results({ totals, byCategory: [{ category: "U11", label: "U11", targeted: 20, reachable: 14, answered: 2, noResponse: 13, unreachableNoResponse: 5, options: [{ id: OUI, label: "Oui", count: 2 }, { id: NON, label: "Non", count: 0 }] }] }));
    expect(stat("answered").getByText("sur 15 attendus, 13 %")).toBeTruthy();
    const row = screen.getByRole("figure").querySelector('[data-row="U11"]') as HTMLElement;
    expect(within(row).getByText("13 %")).toBeTruthy();
    expect(within(row).getByText("2 / 15")).toBeTruthy();
  });

  it("tous les joignables ont répondu et un non joignable aussi : 100 %, pas davantage", () => {
    const totals = { targeted: 10, reachable: 8, unreachable: 2, answered: 9, noResponse: 0, unreachableNoResponse: 1 };
    view(results({ totals, byCategory: [] }));
    expect(stat("answered").getByText("sur 9 attendus, 100 %")).toBeTruthy();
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
    expect(within(rows[1] as HTMLElement).getByText("14 / 20")).toBeTruthy();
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

  it("survol d'un segment : ligne de détail « U11 · Oui : 12 sur 20, 60 % »", () => {
    view(results());
    fireEvent.mouseEnter(screen.getByRole("figure").querySelector(`[data-row="U11"] [data-segment="${OUI}"]`)!);
    expect(screen.getByText("U11 · Oui : 12 sur 20, 60 %")).toBeTruthy();
  });

  it("tableau équivalent replié « Voir les chiffres »", () => {
    view(results());
    expect(screen.getByText("Voir les chiffres")).toBeTruthy();
    const table = screen.getByRole("table", { hidden: true });
    expect(within(table).getAllByRole("row", { hidden: true })).toHaveLength(4);
  });
});

describe("graphique — cas particuliers", () => {
  it("plus de 3 options : pas d'empilement, barres simples par option puis taux par catégorie", () => {
    const ids = ["a", "b", "c", "d"].map((x, i) => `0000000${i}-0000-4000-8000-00000000000${i}`);
    const options = ids.map((id, i) => ({ id, label: `Choix ${i + 1}`, count: i + 1 }));
    view(results({ options, byCategory: [{ ...results().byCategory[0]!, options }] }));
    const figure = screen.getByRole("figure");
    expect(figure.querySelectorAll("[data-option-bar]")).toHaveLength(4);
    expect(figure.querySelector(`[data-row="U11"] [data-segment="${ids[0]}"]`)).toBeNull();
    expect(figure.querySelector('[data-row="U11"] [data-segment="answered"]')).toBeTruthy();
    expect(figure.querySelector('[data-row="U11"] [data-segment="none"]')).toBeTruthy();
  });

  it("choix multiple : une barre simple par option, part des répondants, jamais plus de 100 %", () => {
    // 22 répondants ; 22 + 21 + 5 = 48 cases cochées : la somme des options dépasse largement `answered`.
    const options = [{ id: OUI, label: "Oui", count: 22 }, { id: NON, label: "Non", count: 21 }, { id: "00000000-0000-4000-8000-000000000003", label: "Peut-être", count: 5 }];
    view(results({ answerType: "multiple", options, byCategory: [{ ...results().byCategory[0]!, options }] }));
    const figure = screen.getByRole("figure");
    expect(figure.querySelectorAll("[data-option-bar]")).toHaveLength(3);
    expect(figure.querySelector(`[data-row="U11"] [data-segment="${OUI}"]`)).toBeNull();
    const shares = [...figure.querySelectorAll("[data-option-bar]")].map((b) => Number(b.getAttribute("data-share")));
    expect(shares[0]).toBeCloseTo(100, 1);
    expect(shares[1]).toBeCloseTo(95.45, 1);
    expect(Math.max(...shares)).toBeLessThanOrEqual(100);
    expect(within(figure).getByText("21 · 95 % des répondants")).toBeTruthy();
    // Le taux de réponse par catégorie reste affiché.
    expect(figure.querySelector('[data-row="U11"] [data-segment="answered"]')).toBeTruthy();
  });

  it("texte libre : taux de réponse seulement", () => {
    view(results({ answerType: "text", options: [], byCategory: [{ ...results().byCategory[0]!, options: [] }] }));
    const figure = screen.getByRole("figure");
    expect(figure.querySelectorAll("[data-option-bar]")).toHaveLength(0);
    expect([...figure.querySelectorAll('[data-row="U11"] [data-segment]')].map((s) => s.getAttribute("data-segment"))).toEqual(["answered", "none"]);
  });
});

describe("filtre par catégories (URL)", () => {
  it("clic sur une catégorie du graphique : ?categories=U11", () => {
    view(results());
    fireEvent.click(within(screen.getByRole("figure")).getByRole("button", { name: "U11" }));
    expect(push).toHaveBeenCalledWith("/c/demo/sondages/p1?categories=U11", { scroll: false });
  });

  it("sans filtre : bouton « Catégories : toutes », panneau fermé, aucun groupe Staff ou Coachs", () => {
    view(results());
    const button = screen.getByRole("button", { name: "Catégories : toutes" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("group", { name: "Filtrer par catégorie" })).toBeNull();
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    const panel = within(screen.getByRole("group", { name: "Filtrer par catégorie" }));
    expect(panel.getAllByRole("button", { pressed: false }).map((b) => b.textContent)).toEqual(["U11" + "25", "Sans catégorie" + "18"]);
    expect(panel.queryByRole("button", { name: /Staff|Coachs/ })).toBeNull();
  });

  it("filtre actif : pastille, étiquettes ; la croix retire la catégorie et recharge sans ouvrir le panneau", () => {
    search = "categories=U11,_none&status=no_response";
    view(results());
    const button = screen.getByRole("button", { name: /^Catégories/ });
    expect(button.textContent).toBe("Catégories2");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    const tags = within(screen.getByRole("list", { name: "Catégories filtrées" }));
    expect(tags.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["U11", "Sans catégorie"]);
    fireEvent.click(tags.getByRole("button", { name: "Retirer U11" }));
    expect(push).toHaveBeenLastCalledWith("/c/demo/sondages/p1?categories=_none&status=no_response", { scroll: false });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Tout effacer" }));
    expect(push).toHaveBeenLastCalledWith("/c/demo/sondages/p1?status=no_response", { scroll: false });
  });

  it("panneau : la sélection ne s'applique qu'avec « Appliquer », puis le focus revient au bouton", () => {
    search = "categories=U11&status=no_response";
    view(results());
    const button = screen.getByRole("button", { name: /^Catégories/ });
    fireEvent.click(button);
    const panel = within(screen.getByRole("group", { name: "Filtrer par catégorie" }));
    expect(panel.getByRole("button", { name: /^U11/, pressed: true })).toBeTruthy();
    fireEvent.click(panel.getByRole("button", { name: /^Sans catégorie/ }));
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(panel.getByRole("button", { name: "Appliquer" }));
    expect(push).toHaveBeenLastCalledWith("/c/demo/sondages/p1?categories=U11%2C_none&status=no_response", { scroll: false });
    expect(screen.queryByRole("group", { name: "Filtrer par catégorie" })).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it("panneau : « Tout effacer » vide la sélection en cours sans l'appliquer ; Appliquer envoie la liste vide", () => {
    search = "categories=U11";
    view(results());
    fireEvent.click(screen.getByRole("button", { name: /^Catégories/ }));
    const panel = within(screen.getByRole("group", { name: "Filtrer par catégorie" }));
    fireEvent.click(panel.getByRole("button", { name: "Tout effacer" }));
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(panel.getByRole("button", { name: "Appliquer" }));
    expect(push).toHaveBeenLastCalledWith("/c/demo/sondages/p1", { scroll: false });
  });

  it("Échap ferme sans appliquer et rend le focus au bouton ; le clic extérieur ferme aussi", () => {
    view(results());
    const button = screen.getByRole("button", { name: "Catégories : toutes" });
    fireEvent.click(button);
    fireEvent.click(within(screen.getByRole("group", { name: "Filtrer par catégorie" })).getByRole("button", { name: /^U11/ }));
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(screen.queryByRole("group", { name: "Filtrer par catégorie" })).toBeNull();
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button);
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(button);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("group", { name: "Filtrer par catégorie" })).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it("avec un filtre, la première ligne s'appelle « Sélection »", () => {
    search = "categories=U11";
    view(results());
    expect(within(screen.getByRole("figure").querySelector('[data-row="all"]') as HTMLElement).getByText("Sélection")).toBeTruthy();
  });
});
