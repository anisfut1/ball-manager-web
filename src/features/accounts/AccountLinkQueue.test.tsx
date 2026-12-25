// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import type { AccountLinkQueueItemDto } from "@/lib/api/accounts";

const refresh = vi.fn();
const decide = vi.fn();
const remove = vi.fn();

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
const openBlock = () => fireEvent.click(screen.getByRole("button", { name: /Demandes de rattachement/ }));
const openNoProof = () => fireEvent.click(screen.getByRole("button", { name: /Sans preuve \(/ }));

describe("AccountLinkQueue — affichage", () => {
  it("pending, active sans preuve et fiche staff : bons badges, boutons et avertissement", () => {
    render(
      <AccountLinkQueue
        clubId="club-1"
        items={[item({}), item({ id: "l2", licencieId: "f2", firstName: "Hugo", lastName: "DURAND", status: "active", requesterEmail: "mere@exemple.test" }), item({ id: "l3", licencieId: "f3", firstName: "Marc", lastName: "ROUX", isStaff: true })]}
      />,
    );
    openBlock();
    openNoProof();
    const lina = within(row(/Lina MARTIN/));
    expect(lina.getByText("En attente")).toBeTruthy();
    expect(lina.getByText(/pere@exemple\.test/)).toBeTruthy();
    expect(lina.getByRole("button", { name: "Valider la demande pour Lina MARTIN" })).toBeTruthy();
    expect(lina.getByRole("button", { name: "Refuser la demande pour Lina MARTIN" })).toBeTruthy();
    expect(lina.queryByText("Droits de gestion")).toBeNull();

    const hugo = within(row(/Hugo DURAND/));
    expect(hugo.getByText("Sans preuve")).toBeTruthy();
    expect(hugo.getByRole("button", { name: "Confirmer le rattachement de Hugo DURAND" })).toBeTruthy();
    expect(hugo.getByRole("button", { name: "Retirer le rattachement de Hugo DURAND" })).toBeTruthy();

    const marc = within(row(/Marc ROUX/));
    expect(marc.getByText("Droits de gestion")).toBeTruthy();
    expect(marc.getByText("Cette fiche donne des droits de gestion : seul un administrateur peut valider.")).toBeTruthy();
  });

  it("canDecide faux : aucun bouton d'action", () => {
    render(<AccountLinkQueue clubId="club-1" items={[item({ canDecide: false })]} />);
    openBlock();
    expect(within(row(/Lina MARTIN/)).queryAllByRole("button")).toHaveLength(0);
  });

  it("chargement en échec (items null) : message d'erreur, ni liste ni « Aucune demande »", () => {
    render(<AccountLinkQueue clubId="club-1" items={null} />);
    expect(screen.getByRole("alert").textContent).toBe("Impossible de charger les demandes de rattachement. Réessayez dans un instant.");
    expect(screen.getByText("Demandes de rattachement")).toBeTruthy();
    expect(screen.queryByText(/Aucune demande/)).toBeNull();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("liste vide : « Aucune demande », sans compteur et sans repli", () => {
    render(<AccountLinkQueue clubId="club-1" items={[]} />);
    expect(screen.getByText("Aucune demande")).toBeTruthy();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryByText(/en attente/)).toBeNull();
    expect(screen.queryByText(/sans preuve/)).toBeNull();
  });

  it("sentinelles : aucune date de naissance, aucun téléphone, aucun e-mail de fiche, même injectés dans les données", () => {
    const leaky = { ...item({}), birthDate: "2011-03-17", birth_date: "2011-03-17", phone: "0611223344", email: "fiche-lina@exemple.test", ficheEmail: "fiche-lina@exemple.test" } as AccountLinkQueueItemDto;
    const { container } = render(<AccountLinkQueue clubId="club-1" items={[leaky]} />);
    openBlock();
    const html = container.innerHTML + document.body.innerHTML;
    for (const secret of ["2011-03-17", "0611223344", "fiche-lina@exemple.test"]) expect(html).not.toContain(secret);
  });
});

describe("AccountLinkQueue — actions", () => {
  it("Valider : accept puis rafraîchissement", async () => {
    render(<AccountLinkQueue clubId="club-1" items={[item({})]} />);
    openBlock();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Valider la demande pour Lina MARTIN" })));
    expect(decide).toHaveBeenCalledWith("club-1", "l1", "accept");
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("Confirmer : accept sur un lien sans preuve", async () => {
    render(<AccountLinkQueue clubId="club-1" items={[item({ status: "active" })]} />);
    openBlock();
    openNoProof();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Confirmer le rattachement de Lina MARTIN" })));
    expect(decide).toHaveBeenCalledWith("club-1", "l1", "accept");
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("Refuser : confirmation puis refuse puis rafraîchissement", async () => {
    render(<AccountLinkQueue clubId="club-1" items={[item({})]} />);
    openBlock();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Refuser la demande pour Lina MARTIN" })));
    expect(decide).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Refuser" })));
    expect(decide).toHaveBeenCalledWith("club-1", "l1", "refuse");
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("Retirer : confirmation puis suppression puis rafraîchissement", async () => {
    render(<AccountLinkQueue clubId="club-1" items={[item({ status: "active" })]} />);
    openBlock();
    openNoProof();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Retirer le rattachement de Lina MARTIN" })));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Retirer" })));
    expect(remove).toHaveBeenCalledWith("club-1", "l1");
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it.each([
    [new ApiError(403, "STAFF_LINK_REQUIRES_ADMIN", "brut"), "Seul un administrateur peut valider cette fiche.", false],
    [new ApiError(403, "SELF_DECISION", "brut"), "Vous ne pouvez pas valider votre propre demande.", false],
    [new ApiError(409, "LINK_NOT_PENDING", "brut"), "Cette demande a déjà été traitée.", true],
  ])("erreur %#: message validé", async (error, message, refreshes) => {
    decide.mockRejectedValue(error);
    render(<AccountLinkQueue clubId="club-1" items={[item({})]} />);
    openBlock();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Valider la demande pour Lina MARTIN" })));
    expect((await screen.findByRole("alert")).textContent).toBe(message);
    if (refreshes) expect(refresh).toHaveBeenCalled();
    else expect(refresh).not.toHaveBeenCalled();
  });
});

describe("AccountLinkQueue — repli et compteurs", () => {
  const mixed = [item({}), item({ id: "l2", licencieId: "f2", firstName: "Hugo", lastName: "DURAND", status: "active" }), item({ id: "l3", licencieId: "f3", firstName: "Eva", lastName: "ROY", status: "active" })];

  it("replié par défaut : compteurs visibles, liste non rendue", () => {
    render(<AccountLinkQueue clubId="club-1" items={mixed} />);
    const toggle = screen.getByRole("button", { name: /Demandes de rattachement/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(within(toggle).getByText("1 en attente")).toBeTruthy();
    expect(within(toggle).getByText("2 sans preuve")).toBeTruthy();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("déplier : « En attente » ouvert, « Sans preuve » replié ; clic pour ouvrir puis refermer", () => {
    render(<AccountLinkQueue clubId="club-1" items={mixed} />);
    openBlock();
    expect(screen.getByRole("button", { name: /En attente \(1\)/ }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("button", { name: /Sans preuve \(2\)/ }).getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByRole("listitem", { name: /Lina MARTIN/ })).toBeTruthy();
    expect(screen.queryByRole("listitem", { name: /Hugo DURAND/ })).toBeNull();
    openNoProof();
    expect(screen.getByRole("listitem", { name: /Hugo DURAND/ })).toBeTruthy();
    openBlock();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("compteurs absents à 0", () => {
    render(<AccountLinkQueue clubId="club-1" items={[item({})]} />);
    expect(screen.getByText("1 en attente")).toBeTruthy();
    expect(screen.queryByText(/sans preuve/)).toBeNull();
    cleanup();
    render(<AccountLinkQueue clubId="club-1" items={[item({ status: "active" })]} />);
    expect(screen.queryByText(/en attente/)).toBeNull();
    expect(screen.getByText("1 sans preuve")).toBeTruthy();
  });

  it("erreur de chargement : message dans l'en-tête, aucun compteur ni bouton", () => {
    render(<AccountLinkQueue clubId="club-1" items={null} />);
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.queryByText(/en attente|sans preuve/)).toBeNull();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("après une action, l'état déplié choisi est conservé quand les données se rafraîchissent", async () => {
    const { rerender } = render(<AccountLinkQueue clubId="club-1" items={mixed} />);
    openBlock();
    openNoProof();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Confirmer le rattachement de Hugo DURAND" })));
    rerender(<AccountLinkQueue clubId="club-1" items={mixed.filter((i) => i.id !== "l2")} />);
    expect(screen.getByRole("button", { name: /Demandes de rattachement/ }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("button", { name: /Sans preuve \(1\)/ }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("listitem", { name: /Eva ROY/ })).toBeTruthy();
  });
});
