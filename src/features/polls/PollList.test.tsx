// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { PollDto } from "@/lib/api/polls";
import { PollList } from "./PollList";

const poll = (over: Partial<PollDto> = {}): PollDto => ({
  id: "p1", scope: "club", title: null, question: "Quel jour pour le repas ?", details: null, answerType: "single", options: [], audience: { type: "all", categories: [], teamIds: [], groups: [] },
  status: "sent", resultsVisibility: "staff", autoRemind: true, open: true, closesAt: "2026-12-20T17:00:00.000Z", sentAt: "2026-12-10T10:00:00.000Z", closedAt: null, createdAt: "2026-12-09T10:00:00.000Z", targeted: 40, reachable: 38, ...over,
});

afterEach(cleanup);

describe("PollList", () => {
  it("ligne : question, statut, clôture au fuseau du club et taux répondu / attendus", () => {
    render(<PollList polls={[poll({ answered: 12, noResponse: 26 })]} scope="club" clubSlug="demo" timezone="Europe/Paris" />);
    expect(screen.getByRole("link", { name: /Quel jour pour le repas/ }).getAttribute("href")).toBe("/c/demo/sondages/p1");
    expect(screen.getByText("Ouvert")).toBeTruthy();
    expect(screen.getByText(/Clôture le 20 déc\., 18:00/)).toBeTruthy();
    expect(screen.getByText(/12 \/ 38 attendus · 32 %/)).toBeTruthy();
  });

  it("titre d'abord, question en dessous ; sans titre, la question seule sans répétition", () => {
    render(<PollList polls={[poll({ id: "a", title: "Repas de Noël", question: "Quel jour ?" }), poll({ id: "b", title: null, question: "Sans titre Q" })]} scope="club" clubSlug="demo" timezone="Europe/Paris" />);
    expect(screen.getByText("Repas de Noël")).toBeTruthy();
    expect(screen.getByText("Quel jour ?")).toBeTruthy();
    expect(screen.getAllByText("Sans titre Q")).toHaveLength(1);
  });

  it("sans `answered` (back pas encore déployé) : seulement « R joignables »", () => {
    render(<PollList polls={[poll()]} scope="club" clubSlug="demo" timezone="Europe/Paris" />);
    expect(screen.getByText(/38 joignables/)).toBeTruthy();
    expect(screen.queryByText(/\//)).toBeNull();
  });

  it("brouillon : badge « Brouillon », pas de taux ; échu : « Clos »", () => {
    render(<PollList polls={[poll({ id: "d", status: "draft", open: false, reachable: null, targeted: null, question: "Brouillon Q" }), poll({ id: "c", open: false, question: "Échu Q" })]} scope="club" clubSlug="demo" timezone="Europe/Paris" />);
    expect(screen.getByText("Brouillon")).toBeTruthy();
    expect(screen.getByText("Clos")).toBeTruthy();
  });

  it("vide : une seule action pour Club ; aucune pour Équipes", () => {
    const { rerender } = render(<PollList polls={[]} scope="club" clubSlug="demo" timezone="Europe/Paris" />);
    expect(screen.getByRole("link", { name: "Créer un sondage" }).getAttribute("href")).toBe("/c/demo/sondages/nouveau");
    rerender(<PollList polls={[]} scope="team" clubSlug="demo" timezone="Europe/Paris" />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText(/coachs créent les sondages d'équipe depuis l'app/)).toBeTruthy();
  });
});
