// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PollRecipientDto, PollResultsDto } from "@/lib/api/polls";
import { RecipientsPanel, type RecipientsClient } from "./RecipientsPanel";

vi.mock("next/navigation", async () => (await import("@/lib/ui/navigation.fixture")).navigationMock("/sondages/p1", { refresh: vi.fn() }));
beforeEach(() => {
  window.history.replaceState(null, "", "/sondages/p1");
});
afterEach(cleanup);

const OUI = "00000000-0000-4000-8000-000000000001";
const person = (n: number, over: Partial<PollRecipientDto> = {}): PollRecipientDto => ({ licencieId: `l${n}`, firstName: `Prénom${n}`, lastName: `Nom${n}`, category: "U11", team: { id: "t", name: "U11 A" }, reachable: true, response: null, answeredAt: null, ...over });
const results = {
  answerType: "single", totals: { targeted: 10, reachable: 8, unreachable: 2, answered: 3, noResponse: 5, unreachableNoResponse: 2 }, options: [{ id: OUI, label: "Oui", count: 3 }],
  reminders: { used: 0, max: 3, nextAllowedAt: null, history: [] },
} as unknown as PollResultsDto;

function setup(pages: { recipients: PollRecipientDto[]; nextCursor: string | null }[]) {
  const recipients = vi.fn();
  pages.forEach((p) => recipients.mockResolvedValueOnce({ ...p, total: 30 }));
  const client: RecipientsClient = { recipients, remind: vi.fn() };
  render(<RecipientsPanel client={client} pollId="p1" results={results} timezone="Europe/Paris" open />);
  return client;
}

const address = (query: string) => window.history.replaceState(null, "", `/sondages/p1?${query}`);

describe("qui a répondu quoi", () => {
  it("un filtre avec les nombres : sans réponse d'abord, chaque choix, sans compte ; gardé dans l'adresse", async () => {
    const client = setup([{ recipients: [], nextCursor: null }, { recipients: [], nextCursor: null }]);
    const filter = screen.getByLabelText<HTMLSelectElement>("Filtrer les personnes");
    expect([...filter.options].map((o) => o.textContent)).toEqual(["Sans réponse (5)", "Réponses (3)", "Oui (3)", "Sans compte (2)"]);
    await screen.findByText("Tout le monde a répondu.");
    fireEvent.change(filter, { target: { value: `option:${OUI}` } });
    expect(await screen.findByText("Personne n'a choisi cette réponse.")).toBeTruthy();
    expect(window.location.search).toBe(`?status=${encodeURIComponent(`option:${OUI}`)}`);
    expect(client.recipients).toHaveBeenLastCalledWith("p1", expect.objectContaining({ status: `option:${OUI}` }));
  });

  it("charge avec le statut et les catégories de l'adresse ; « Voir plus » suit le curseur", async () => {
    address("status=unreachable&categories=U11,_none");
    const client = setup([{ recipients: [person(1)], nextCursor: "c2" }, { recipients: [person(2)], nextCursor: null }]);
    await screen.findByText("Prénom1 Nom1");
    expect(client.recipients).toHaveBeenCalledWith("p1", { status: "unreachable", categories: ["U11", null], q: "", limit: 25 });
    fireEvent.click(screen.getByRole("button", { name: "Voir plus" }));
    await screen.findByText("Prénom2 Nom2");
    expect(client.recipients).toHaveBeenLastCalledWith("p1", expect.objectContaining({ cursor: "c2" }));
    expect(screen.queryByRole("button", { name: "Voir plus" })).toBeNull();
  });

  it("catégorie, équipe, réponse et date ; la recherche relance la requête", async () => {
    address("status=answered");
    const client = setup([{ recipients: [person(1, { response: { optionIds: [OUI], optionLabels: ["Oui"], text: null }, answeredAt: "2027-01-08T17:02:00.000Z" })], nextCursor: null }, { recipients: [], nextCursor: null }]);
    expect((await screen.findByRole("listitem")).textContent).toContain("Prénom1 Nom1U11, U11 AOui8 janv., 18:02");
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.change(screen.getByLabelText("Rechercher une personne"), { target: { value: "dup" } });
    await waitFor(() => expect(client.recipients).toHaveBeenLastCalledWith("p1", expect.objectContaining({ q: "dup" })));
    expect(await screen.findByText("Personne à ce nom dans cette liste.")).toBeTruthy();
  });

  it("sans réponse : on coche, et la relance ne part qu'à ceux-là", async () => {
    setup([{ recipients: [person(1), person(2), person(3)], nextCursor: null }]);
    await screen.findByText("Prénom1 Nom1");
    expect(screen.queryByRole("button", { name: /^Relancer/ })).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Choisir Prénom1 Nom1" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Choisir Prénom2 Nom2" }));
    expect(screen.getByRole("button", { name: "Relancer 2 personnes" })).toBeTruthy();
  });

  it("panne : dite, et on réessaie", async () => {
    const client: RecipientsClient = { recipients: vi.fn().mockRejectedValueOnce(new Error("réseau")).mockResolvedValue({ recipients: [person(1)], nextCursor: null, total: 1 }), remind: vi.fn() };
    render(<RecipientsPanel client={client} pollId="p1" results={results} timezone="Europe/Paris" open />);
    fireEvent.click(await screen.findByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("Prénom1 Nom1")).toBeTruthy();
  });
});
