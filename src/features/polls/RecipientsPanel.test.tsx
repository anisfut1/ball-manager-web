// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PollRecipientDto, PollResultsDto } from "@/lib/api/polls";
import { RecipientsPanel, type RecipientsClient } from "./RecipientsPanel";

let search = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/c/demo/sondages/p1",
  useSearchParams: () => new URLSearchParams(search),
}));
beforeEach(() => {
  search = "";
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

describe("liste des destinataires", () => {
  it("onglets avec compteurs : Sans réponse, une entrée par option, Non joignables", async () => {
    setup([{ recipients: [], nextCursor: null }]);
    const tabs = within(screen.getByRole("navigation", { name: "Statut de réponse" }));
    expect(tabs.getByRole("link", { name: /Sans réponse\s*5/ }).getAttribute("href")).toBe("/c/demo/sondages/p1?status=no_response");
    expect(tabs.getByRole("link", { name: /Oui\s*3/ }).getAttribute("href")).toBe(`/c/demo/sondages/p1?status=option%3A${OUI}`);
    expect(tabs.getByRole("link", { name: /Non joignables\s*2/ })).toBeTruthy();
    await screen.findByText("Aucun licencié dans cette liste.");
  });

  it("charge avec le statut et les catégories de l'URL ; « Afficher plus » suit le curseur", async () => {
    search = "status=unreachable&categories=U11,_none";
    const client = setup([{ recipients: [person(1)], nextCursor: "c2" }, { recipients: [person(2)], nextCursor: null }]);
    await screen.findByText("Prénom1 Nom1");
    expect(client.recipients).toHaveBeenCalledWith("p1", { status: "unreachable", categories: ["U11", null], q: "", limit: 25 });
    fireEvent.click(screen.getByRole("button", { name: "Afficher plus" }));
    await screen.findByText("Prénom2 Nom2");
    expect(client.recipients).toHaveBeenLastCalledWith("p1", expect.objectContaining({ cursor: "c2" }));
    expect(screen.queryByRole("button", { name: "Afficher plus" })).toBeNull();
  });

  it("réponse et date affichées ; la recherche relance la requête avec q", async () => {
    const client = setup([
      { recipients: [person(1, { response: { optionIds: [OUI], optionLabels: ["Oui"], text: null }, answeredAt: "2027-01-08T17:02:00.000Z" })], nextCursor: null },
      { recipients: [], nextCursor: null },
    ]);
    await screen.findByText("Oui");
    expect(screen.getByText("8 janv., 18:02")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Rechercher un licencié"), { target: { value: "dup" } });
    await waitFor(() => expect(client.recipients).toHaveBeenLastCalledWith("p1", expect.objectContaining({ q: "dup" })));
  });

  it("onglet Sans réponse : cases à cocher et « Relancer la sélection (n) »", async () => {
    setup([{ recipients: [person(1), person(2)], nextCursor: null }]);
    await screen.findByText("Prénom1 Nom1");
    expect(screen.queryByRole("button", { name: /Relancer la sélection/ })).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Sélectionner Prénom1 Nom1" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Sélectionner Prénom2 Nom2" }));
    expect(screen.getByRole("button", { name: "Relancer la sélection (2)" })).toBeTruthy();
  });

  it("ailleurs que Sans réponse : pas de cases à cocher", async () => {
    search = "status=unreachable";
    setup([{ recipients: [person(1, { reachable: false })], nextCursor: null }]);
    await screen.findByText("Prénom1 Nom1");
    expect(screen.queryByRole("checkbox")).toBeNull();
  });
});
