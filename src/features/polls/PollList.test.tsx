// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { PollDto } from "@/lib/api/polls";
import { PollList } from "./PollList";

const poll = (over: Partial<PollDto> = {}): PollDto => ({
  id: "p1", scope: "club", title: null, question: "Quel jour pour le repas ?", details: null, answerType: "single", options: [], audience: { type: "all", categories: [], teamIds: [], groups: [] },
  status: "sent", resultsVisibility: "staff", autoRemind: true, open: true, closesAt: "2026-12-20T17:00:00.000Z", sentAt: "2026-12-10T10:00:00.000Z", closedAt: null, createdAt: "2026-12-09T10:00:00.000Z", targeted: 40, reachable: 38, ...over,
});

afterEach(cleanup);

const show = (polls: PollDto[], scope: "club" | "team" | null = null) => render(<PollList polls={polls} scope={scope} clubSlug="demo" timezone="Europe/Paris" />);
const text = (el: HTMLElement) => (el.textContent ?? "").replace(/\s+/g, " ");

describe("PollList", () => {
  it("ligne : titre, question, destinataires, clôture au fuseau du club, taux répondu / attendus, lien", () => {
    show([poll({ title: "Repas", answered: 12, noResponse: 26 })]);
    const link = screen.getByRole("link", { name: /Quel jour pour le repas/ });
    expect(link.getAttribute("href")).toBe("/c/demo/sondages/p1");
    expect(text(link)).toBe("RepasClubQuel jour pour le repas ?Jusqu'au 20 déc., 18:0012 / 38 attendus · 32 %");
  });

  it("titre d'abord, question en dessous ; sans titre, la question seule sans répétition", () => {
    show([poll({ id: "a", title: "Repas de Noël", question: "Quel jour ?" }), poll({ id: "b", title: null, question: "Sans titre Q" })]);
    expect(screen.getByText("Repas de Noël")).toBeTruthy();
    expect(screen.getByText("Quel jour ?")).toBeTruthy();
    expect(screen.getAllByText("Sans titre Q")).toHaveLength(1);
  });

  it("rangés par état : fin la plus proche d'abord, brouillons sans taux, terminés repliés (le plus récent d'abord)", () => {
    show([
      poll({ id: "d", title: "Brouillon D", status: "draft", open: false, reachable: null, targeted: null }),
      poll({ id: "loin", title: "Loin", closesAt: "2027-01-20T17:00:00.000Z" }),
      poll({ id: "vieux", title: "Vieux", open: false, closesAt: "2026-12-01T17:00:00.000Z" }),
      poll({ id: "proche", title: "Proche", scope: "team", teams: [{ id: "t", name: "U13 (F)" }, { id: "u", name: "U15 (M)" }] }),
      poll({ id: "clos", title: "Clos avant", open: false, status: "closed", closedAt: "2026-12-11T17:00:00.000Z", closesAt: "2027-02-01T17:00:00.000Z" }),
    ]);
    const open = screen.getByRole("region", { name: "En cours 2" });
    expect(within(open).getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/c/demo/sondages/proche", "/c/demo/sondages/loin"]);
    expect(text(open)).toContain("U13 (F), U15 (M)");
    const drafts = screen.getByRole("region", { name: "Brouillons 1" });
    expect(text(drafts)).toContain("Fin prévue le 20 déc., 18:00");
    expect(text(drafts)).not.toContain("attendus");
    expect(screen.queryByText("Vieux")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Terminés 2" }));
    const closed = screen.getByRole("region", { name: "Terminés" });
    expect(within(closed).getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/c/demo/sondages/clos", "/c/demo/sondages/vieux"]);
    expect(text(closed)).toContain("Terminé le 11 déc., 18:00");
  });

  it("seulement des terminés : déjà ouverts", () => {
    show([poll({ open: false })]);
    expect(screen.getByRole("link", { name: /Quel jour/ })).toBeTruthy();
  });

  it("vide : une seule action pour Tous et Club ; aucune pour Équipes", () => {
    for (const scope of [null, "club"] as const) {
      show([], scope);
      expect(screen.getByRole("link", { name: "Créer un sondage" }).getAttribute("href")).toBe("/c/demo/sondages/nouveau");
      cleanup();
    }
    show([], "team");
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText(/coachs créent les sondages d'équipe depuis l'app/)).toBeTruthy();
  });
});
