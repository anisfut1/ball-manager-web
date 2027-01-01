// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PollDto } from "@/lib/api/polls";

vi.mock("next/navigation", async () => (await import("@/lib/ui/navigation.fixture")).navigationMock("/sondages", { refresh: vi.fn() }));
import { ClubPolls } from "./ClubPolls";

const poll = (over: Partial<PollDto> = {}): PollDto => ({
  id: "p1", scope: "club", title: null, question: "Quel jour pour le repas ?", details: null, answerType: "single", options: [], audience: { type: "all", categories: [], teamIds: [], groups: [] },
  status: "sent", resultsVisibility: "staff", autoRemind: true, open: true, closesAt: "2026-12-20T17:00:00.000Z", sentAt: "2026-12-10T10:00:00.000Z", closedAt: null, createdAt: "2026-12-09T10:00:00.000Z", targeted: 40, reachable: 38, ...over,
});

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-14T10:00:00Z"), toFake: ["Date"] });
  window.history.replaceState(null, "", "/sondages");
  window.matchMedia = vi.fn().mockReturnValue({ matches: true });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const show = (polls: PollDto[], incomplete = false) => render(<ClubPolls polls={polls} incomplete={incomplete} clubSlug="demo" timezone="Europe/Paris" />);
const text = (el: HTMLElement) => (el.textContent ?? "").replace(/\s+/g, " ");
const links = () => screen.queryAllByRole("link", { name: /Titre/ }).map((l) => l.getAttribute("href")!.split("/").at(-1));
const view = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));

describe("Sondages du club", () => {
  it("une carte : titre, état, question, pour qui, avancement, fin au fuseau du club", () => {
    show([poll({ title: "Titre", answered: 12, noResponse: 26 })]);
    const link = screen.getByRole("link", { name: /Quel jour pour le repas/ });
    expect(link.getAttribute("href")).toBe("/c/demo/sondages/p1");
    expect(text(link)).toBe("TitreOuvertQuel jour pour le repas ?Tout le club12 réponses sur 38Jusqu'à dimanche, 18:00");
  });

  it("trois vues : la fin la plus proche d'abord ; brouillons sans avancement ; terminés, le plus récent d'abord", () => {
    show([
      poll({ id: "d", title: "Titre D", status: "draft", open: false, reachable: null, targeted: null }),
      poll({ id: "loin", title: "Titre loin", closesAt: "2027-01-20T17:00:00.000Z" }),
      poll({ id: "vieux", title: "Titre vieux", open: false, closesAt: "2026-12-01T17:00:00.000Z" }),
      poll({ id: "proche", title: "Titre proche", scope: "team", teams: [{ id: "t", name: "U13 (F)" }, { id: "u", name: "U15 (M)" }] }),
      poll({ id: "clos", title: "Titre clos", open: false, status: "closed", closedAt: "2026-12-11T17:00:00.000Z", closesAt: "2027-02-01T17:00:00.000Z" }),
    ]);
    expect(links()).toEqual(["proche", "loin"]);
    expect(text(document.body)).toContain("U13 (F), U15 (M)");
    view("Brouillons");
    expect(links()).toEqual(["d"]);
    expect(text(document.body)).toContain("Pas encore envoyéFin prévue le 20 déc., 18:00");
    view("Terminés");
    expect(links()).toEqual(["clos", "vieux"]);
    expect(window.location.search).toBe("?vue=termines");
  });

  it("filtre : du club ou des équipes, gardé dans l'adresse ; « Brouillons » seulement s'il y en a", () => {
    show([poll({ id: "a", title: "Titre A" }), poll({ id: "b", title: "Titre B", scope: "team" })]);
    expect(screen.queryByRole("radio", { name: "Brouillons" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Filtrer : Tous les sondages" }));
    fireEvent.click(screen.getByRole("radio", { name: /^Des équipes/ }), { detail: 1 });
    expect(links()).toEqual(["b"]);
    expect(window.location.search).toBe("?scope=team");
  });

  it("vide : dit quoi faire ; une liste illisible le dit, sans cacher l'autre", () => {
    show([]);
    expect(screen.getByText("Aucun sondage en cours")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Nouveau sondage" }).getAttribute("href")).toBe("/c/demo/sondages/nouveau");
    cleanup();
    show([poll({ title: "Titre" })], true);
    expect(screen.getByText("Une partie des sondages est indisponible")).toBeTruthy();
    expect(links()).toEqual(["p1"]);
  });
});
