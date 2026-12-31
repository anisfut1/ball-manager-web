// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MatchDetailsDto } from "@/lib/api/matches";
import { parseMatchSection, parseMatchTab } from "./labels";
import { MatchDetailView } from "./MatchDetailView";
import { expectValidHtmlNesting, expectValidHtmlNestingWithMenus } from "@/features/directions/expect-valid-html-nesting";

afterEach(cleanup);

const match = (over: Partial<MatchDetailsDto>): MatchDetailsDto => ({
  id: "m1",
  numero: "123",
  journee: "5",
  matchDatetime: "2026-10-17T16:00:00.000Z",
  isHome: true,
  teamName: "U15",
  competitionName: "Départemental",
  categoryLabel: "U15",
  opponentName: "AGDE",
  opponentLogoUrl: null,
  venueLabel: "GYMNASE LIDO - SETE",
  venueAddress: "12 rue de la Paix, 34200 Sète",
  scoreHome: null,
  scoreAway: null,
  status: "scheduled",
  emarque: { status: "none", source: null, lastRetrievedAt: null, qualityWarningCount: null, parserVersion: null, discoveredAt: null, importedAt: null, qualityWarnings: [], lastError: null, sheetScore: null },
  participants: [],
  coaches: [],
  officials: [],
  tableOfficials: [],
  stats: [],
  ...over,
});

function view(m: MatchDetailsDto, mode: "club" | "public", over: Partial<Parameters<typeof MatchDetailView>[0]> = {}) {
  return render(
    <MatchDetailView
      match={m}
      derogation={null}
      tab="informations"
      basePath="/x"
      club={{ name: "Club", logoUrl: null }}
      derogationClubId="c"
      mode={mode}
      isAdmin={false}
      emarque={<p>Bloc e-Marque</p>}
      {...over}
    />,
  );
}

const pins = () => document.querySelectorAll("svg.lucide-map-pin");

describe("Fiche en trois vues (plan 38)", () => {
  it("Infos, Équipes, Stats ; Infos garde les officiels et la feuille e-Marque, après la convocation et les outils du coach", () => {
    view(match({}), "public", { personal: <p>Ma convocation</p>, staff: <p>Outils du coach</p> });
    expect(screen.getAllByRole("link").map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Infos", "/x/m1?tab=informations"],
      ["Équipes", "/x/m1?tab=composition"],
      ["Stats", "/x/m1?tab=statistiques"],
    ]);
    expect(document.body.textContent).toMatch(/Ma convocation.*Informations.*Outils du coach.*Officiels pas encore disponibles.*Bloc e-Marque/);
  });

  it.each(["emarque", "officiels"] as const)("ancienne adresse ?tab=%s : Infos, à la hauteur du bloc", (old) => {
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    expect(parseMatchTab(old)).toBe("informations");
    view(match({}), "public", { section: parseMatchSection(old) });
    expect((scroll.mock.contexts[0] as HTMLElement).id).toBe(old);
  });

  it("forfait avec score : le statut et l'issue ; côté inconnu : « Score final »", () => {
    view(match({ scoreHome: 20, scoreAway: 0, status: "forfeit" }), "public");
    const board = () => screen.getByRole("region", { name: "Tableau de marque" }).textContent;
    expect(board()).toMatch(/Forfait.*Victoire/);
    cleanup();
    view(match({ isHome: null, scoreHome: 58, scoreAway: 41, status: "played" }), "public");
    expect(board()).toContain("Score final");
  });

  it("score : le club qui reçoit à gauche, « Victoire » en toutes lettres", () => {
    view(match({ isHome: false, scoreHome: 41, scoreAway: 58, status: "played" }), "public");
    const board = screen.getByRole("region", { name: "Tableau de marque" });
    expect(board.textContent).toMatch(/AgdeDomicile.*Victoire.*U15Extérieur/);
    expect(screen.getByLabelText("41 à 58")).toBeTruthy();
  });
});

describe("Détail d'un match — lieu", () => {
  it.each(["club", "public"] as const)("avec adresse (%s) : le lieu est un bouton d'itinéraire (en-tête et Informations)", (mode) => {
    view(match({}), mode);
    const buttons = screen.getAllByRole("button", { name: /^Itinéraire vers / });
    expect(buttons).toHaveLength(2);
    for (const b of buttons) {
      expect(b.textContent).toBe("Gymnase Lido - Sete");
      expect(b.getAttribute("aria-label")).toBe("Itinéraire vers Gymnase Lido - Sete");
      expect(b.querySelectorAll("svg.lucide-map-pin")).toHaveLength(1);
    }
    expect(pins()).toHaveLength(2);
  });

  it.each(["club", "public"] as const)("HTML valide (%s) : en-tête et Informations, menus fermés puis ouverts", (mode) => {
    view(match({}), mode);
    expectValidHtmlNestingWithMenus(document.body, 2);
  });

  it("adresse sans libellé : l'adresse sert de texte", () => {
    view(match({ venueLabel: null }), "club");
    expect(screen.getAllByRole("button", { name: "Itinéraire vers 12 rue de la Paix, 34200 Sète" })).toHaveLength(2);
  });

  it.each(["club", "public"] as const)("sans adresse (%s) : texte identique, non cliquable", (mode) => {
    view(match({ venueAddress: null }), mode);
    expect(screen.queryByRole("button", { name: /Itinéraire/ })).toBeNull();
    expect(screen.getAllByText("Gymnase Lido - Sete")).toHaveLength(2);
    expect(pins()).toHaveLength(2);
  });

  it("sans adresse ni libellé : replis inchangés", () => {
    view(match({ venueAddress: null, venueLabel: null }), "club");
    expect(screen.getByText("Lieu à confirmer")).toBeTruthy();
    expect(screen.getByText("À confirmer")).toBeTruthy();
    // Une seule épingle : celle du repli de l'en-tête.
    expect(pins()).toHaveLength(1);
    expectValidHtmlNesting(document.body);
  });
});
