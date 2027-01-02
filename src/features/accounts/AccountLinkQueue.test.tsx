// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import type { AccountLinkQueueItemDto } from "@/lib/api/accounts";

const refresh = vi.fn();
const decide = vi.fn();
const remove = vi.fn();
const onDone = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { accountLinks: { decide: (...a: unknown[]) => decide(...a), remove: (...a: unknown[]) => remove(...a) } } }));

const { AccountLinkQueue } = await import("./AccountLinkQueue");

const item = (over: Partial<AccountLinkQueueItemDto>): AccountLinkQueueItemDto => ({
  id: "l1",
  licencieId: "f1",
  firstName: "Lina",
  lastName: "MARTIN",
  requesterEmail: "pere@exemple.test",
  status: "pending",
  source: "request",
  isStaff: false,
  createdAt: "2026-12-09T10:00:00Z",
  canDecide: true,
  ...over,
});

beforeEach(() => {
  refresh.mockReset();
  decide.mockReset().mockResolvedValue(undefined);
  remove.mockReset().mockResolvedValue(undefined);
});
afterEach(cleanup);

const row = (name: RegExp) => screen.getByRole("listitem", { name });

describe("AccountLinkQueue — affichage", () => {
  it("pending, active sans preuve et fiche staff : bons badges, boutons et avertissement", () => {
    render(
      <AccountLinkQueue
        clubId="club-1"
        clubSlug="demo"
        onDone={onDone}
        items={[item({}), item({ id: "l2", licencieId: "f2", firstName: "Hugo", lastName: "DURAND", status: "active", requesterEmail: "mere@exemple.test" }), item({ id: "l3", licencieId: "f3", firstName: "Marc", lastName: "ROUX", isStaff: true })]}
      />,
    );
    const lina = within(row(/Lina MARTIN/));
    expect(lina.getByText("Demandé par pere@exemple.test, le 9 décembre")).toBeTruthy();
    expect(lina.getByText(/pere@exemple\.test/)).toBeTruthy();
    expect(lina.getByRole("button", { name: "Accepter, Lina MARTIN" })).toBeTruthy();
    expect(lina.getByRole("button", { name: "Refuser, Lina MARTIN" })).toBeTruthy();
    expect(lina.queryByText(/droits de gestion/)).toBeNull();

    const hugo = within(row(/Hugo DURAND/));
    expect(hugo.getByText("Sans preuve : à vérifier")).toBeTruthy();
    expect(hugo.getByRole("button", { name: "Accepter, Hugo DURAND" })).toBeTruthy();
    expect(hugo.getByRole("button", { name: "Retirer, Hugo DURAND" })).toBeTruthy();

    const marc = within(row(/Marc ROUX/));
    expect(marc.getByText(/droits de gestion/)).toBeTruthy();
    expect(marc.getByText("Cette fiche donne des droits de gestion : seul un administrateur peut accepter")).toBeTruthy();
  });

  it("canDecide faux : aucun bouton d'action", () => {
    render(<AccountLinkQueue clubId="club-1" clubSlug="demo" onDone={onDone} items={[item({ canDecide: false })]} />);
    expect(within(row(/Lina MARTIN/)).queryAllByRole("button")).toHaveLength(0);
  });

  it("rien à vérifier : aucun bloc", () => {
    const { container } = render(<AccountLinkQueue clubId="club-1" clubSlug="demo" onDone={onDone} items={[]} />);
    expect(container.textContent).toBe("");
  });

  it("sentinelles : aucune date de naissance, aucun téléphone, aucun e-mail de fiche, même injectés dans les données", () => {
    const leaky = { ...item({}), birthDate: "2011-03-17", birth_date: "2011-03-17", phone: "0611223344", email: "fiche-lina@exemple.test", ficheEmail: "fiche-lina@exemple.test" } as AccountLinkQueueItemDto;
    const { container } = render(<AccountLinkQueue clubId="club-1" clubSlug="demo" onDone={onDone} items={[leaky]} />);
    const html = container.innerHTML + document.body.innerHTML;
    for (const secret of ["2011-03-17", "0611223344", "fiche-lina@exemple.test"]) expect(html).not.toContain(secret);
  });
});

describe("AccountLinkQueue — actions", () => {
  it("Valider : accept puis rafraîchissement", async () => {
    render(<AccountLinkQueue clubId="club-1" clubSlug="demo" onDone={onDone} items={[item({})]} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Accepter, Lina MARTIN" })));
    await act(async () => fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Accepter" })));
    expect(decide).toHaveBeenCalledWith("club-1", "l1", "accept");
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("Confirmer : accept sur un lien sans preuve", async () => {
    render(<AccountLinkQueue clubId="club-1" clubSlug="demo" onDone={onDone} items={[item({ status: "active" })]} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Accepter, Lina MARTIN" })));
    await act(async () => fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Accepter" })));
    expect(decide).toHaveBeenCalledWith("club-1", "l1", "accept");
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("Refuser : confirmation puis refuse puis rafraîchissement", async () => {
    render(<AccountLinkQueue clubId="club-1" clubSlug="demo" onDone={onDone} items={[item({})]} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Refuser, Lina MARTIN" })));
    expect(decide).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Refuser" })));
    expect(decide).toHaveBeenCalledWith("club-1", "l1", "refuse");
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("Retirer : confirmation puis suppression puis rafraîchissement", async () => {
    render(<AccountLinkQueue clubId="club-1" clubSlug="demo" onDone={onDone} items={[item({ status: "active" })]} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Retirer, Lina MARTIN" })));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Retirer" })));
    expect(remove).toHaveBeenCalledWith("club-1", "l1");
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it.each([
    [new ApiError(403, "STAFF_LINK_REQUIRES_ADMIN", "brut"), "Seul un administrateur peut accepter pour cette fiche.", false],
    [new ApiError(403, "SELF_DECISION", "brut"), "Vous ne pouvez pas accepter votre propre demande.", false],
    [new ApiError(409, "LINK_NOT_PENDING", "brut"), "Cette demande a déjà été traitée.", true],
  ])("erreur %#: message validé", async (error, message, refreshes) => {
    decide.mockRejectedValue(error);
    render(<AccountLinkQueue clubId="club-1" clubSlug="demo" onDone={onDone} items={[item({})]} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Accepter, Lina MARTIN" })));
    await act(async () => fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Accepter" })));
    expect((await screen.findByRole("alert")).textContent).toBe(message);
    if (refreshes) expect(refresh).toHaveBeenCalled();
    else expect(refresh).not.toHaveBeenCalled();
  });
});

it("ceux qui attendent une réponse d'abord, chaque nom ouvre la fiche", () => {
  render(<AccountLinkQueue clubId="club-1" clubSlug="demo" onDone={onDone} items={[item({ id: "l2", licencieId: "f2", firstName: "Hugo", status: "active" }), item({})]} />);
  expect(screen.getByRole("heading", { name: "2 rattachements" })).toBeTruthy();
  expect(screen.getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/c/demo/joueurs/f1", "/c/demo/joueurs/f2"]);
});
