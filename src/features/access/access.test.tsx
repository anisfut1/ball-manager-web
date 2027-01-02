// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import type { PublicAccessEntryDto } from "@/lib/api/tables";
import { LicencieAccess } from "@/features/licencies/LicencieAccess";
import { AccessBoard, type AdminAccess } from "./AccessBoard";

const api = vi.hoisted(() => ({ invite: vi.fn(), inviteAll: vi.fn(), resetPublicAccess: vi.fn(), refresh: vi.fn(), remove: vi.fn(), removeAccount: vi.fn(), decideClaimRequest: vi.fn(), decide: vi.fn() }));
vi.mock("next/navigation", async () => (await import("@/lib/ui/navigation.fixture")).navigationMock("/acces", { refresh: api.refresh }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { tables: api, accountLinks: api } }));

const entry = (firstName: string, over: Partial<PublicAccessEntryDto> = {}): PublicAccessEntryDto => ({ licencie: { id: `l-${firstName}`, firstName, lastName: "Exemple" }, claimed: false, email: null, claimedAt: null, accounts: [], inviteEmail: `${firstName.toLowerCase()}@exemple.test`, invitedAt: null, legacyLink: false, ...over });
const row = (name: string) => within(screen.getByText(`${name} Exemple`).closest("li")!);
const LINK = { id: "k1", licencieId: "l-Alix", firstName: "Alix", lastName: "Exemple", email: "a@exemple.test", status: "active", source: "invite", createdAt: "2026-12-01T10:00:00Z" } as const;
const CLAIM = { id: "c1", licencie: { id: "l-Zoé", firstName: "Zoé", lastName: "Essai" }, requestedEmail: "z@exemple.test", licencieHasEmail: true, createdAt: "2026-12-09T10:00:00Z", expiresAt: "2026-12-16T10:00:00Z" };
const show = (admin: Partial<AdminAccess> | undefined, queue: Parameters<typeof AccessBoard>[0]["queue"] = []) => render(<AccessBoard clubId="c" clubSlug="demo" queue={queue} admin={admin && { claims: [], access: { entries: [], linksEndOn: null }, links: [], ...admin }} />);
const list = (entries: PublicAccessEntryDto[], linksEndOn: string | null = "2027-01-31", view = "inviter") => {
  window.history.replaceState(null, "", `/acces?vue=${view}`);
  return show({ access: { entries, linksEndOn }, links: [LINK] });
};
const onAddEmail = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState(null, "", "/acces");
});
afterEach(cleanup);

describe("à inviter, avec un compte", () => {
  it("à inviter d'abord (anciens liens en tête), la date vient de l'API", () => {
    list([entry("Alix", { accounts: ["a@exemple.test", "b@exemple.test"] }), entry("Noah", { inviteEmail: null }), entry("Lina", { legacyLink: true })]);
    expect(screen.getAllByText(/^\w+ Exemple$/).map((el) => el.textContent!.split(" ")[0])).toEqual(["Lina", "Noah"]);
    expect(screen.getByText("Les anciens liens personnels s'arrêtent le 31 janvier")).toBeTruthy();
    expect(row("Lina").getByText("Ancien lien")).toBeTruthy();
    expect(row("Noah").getByRole("link", { name: "Ajouter l'email de Noah Exemple" }).getAttribute("href")).toBe("/c/demo/joueurs/l-Noah?ouvrir=coordonnees");
    cleanup();
    list([entry("Lina", { legacyLink: true })], null);
    expect(screen.queryByText(/s'arrêtent le/)).toBeNull();
  });

  it("inviter une personne : adresse annoncée ; déjà invitée aujourd'hui : plus de bouton ; erreur de l'API affichée", async () => {
    api.invite.mockResolvedValueOnce({ invitedAt: "x" });
    list([entry("Lina"), entry("Noah", { invitedAt: new Date().toISOString() })]);
    expect(row("Noah").getByRole<HTMLButtonElement>("button", { name: "Déjà invité·e" }).disabled).toBeTruthy();
    fireEvent.click(row("Lina").getByRole("button", { name: "Inviter Lina Exemple" }));
    expect(await screen.findByText("Invitation envoyée à lina@exemple.test.")).toBeTruthy();
    expect(api.invite).toHaveBeenCalledWith("c", "l-Lina");
    expect(api.refresh).toHaveBeenCalled();
    api.invite.mockRejectedValueOnce(new ApiError(409, "RECENTLY_INVITED", "Cette personne a déjà été invitée aujourd'hui."));
    fireEvent.click(row("Lina").getByRole("button"));
    expect(await screen.findByText("Cette personne a déjà été invitée aujourd'hui.")).toBeTruthy();
  });

  it("tout le monde : rien ne part sans confirmation, qui compte les emails (un par famille)", async () => {
    api.inviteAll.mockResolvedValue({ sent: 3, recent: 0, failed: 0 });
    list([entry("Lina", { inviteEmail: "Famille@exemple.test" }), entry("Noah", { inviteEmail: "famille@exemple.test" }), entry("Sacha"), entry("Zoé", { inviteEmail: null }), entry("Alix", { accounts: ["a@exemple.test"] })]);
    fireEvent.click(screen.getByRole("button", { name: "Inviter tout le monde" }));
    const dialog = within(await screen.findByRole("alertdialog"));
    expect(dialog.getByText("Envoyer 2 emails ?")).toBeTruthy();
    expect(dialog.getByText(/3 personnes sans compte recevront/)).toBeTruthy();
    expect(api.inviteAll).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: "Envoyer les invitations" }));
    expect(await screen.findByText("3 personnes invitées.")).toBeTruthy();
  });
});

describe("LicencieAccess", () => {
  const card = (over: Partial<PublicAccessEntryDto>) => render(<LicencieAccess clubId="c" clubSlug="demo" name="Lina Exemple" entry={entry("Lina", over)} linksEndOn="2027-01-31" onAddEmail={onAddEmail} onConfirming={vi.fn()} />);

  it("les quatre situations", () => {
    card({ accounts: ["a@exemple.test"] });
    expect(screen.getByText("a@exemple.test")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Inviter/ })).toBeNull();
    cleanup();
    card({ legacyLink: true });
    expect(document.body.textContent).toContain("qui s'arrêtera le 31 janvier.");
    expect(screen.getByRole("button", { name: "Inviter à créer son compte" })).toBeTruthy();
    cleanup();
    card({});
    expect(screen.queryByRole("button", { name: "Couper l'ancien lien" })).toBeNull();
    cleanup();
    card({ inviteEmail: null });
    fireEvent.click(screen.getByRole("button", { name: "Ajouter son email" }));
    expect(onAddEmail).toHaveBeenCalled();
  });

  it("couper l'ancien lien demande confirmation", async () => {
    api.resetPublicAccess.mockResolvedValue(undefined);
    card({ legacyLink: true });
    fireEvent.click(screen.getByRole("button", { name: "Couper l'ancien lien" }));
    const dialog = within(await screen.findByRole("alertdialog"));
    expect(api.resetPublicAccess).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: "Couper le lien" }));
    await waitFor(() => expect(api.resetPublicAccess).toHaveBeenCalledWith("c", "l-Lina"));
  });
});

describe("page Accès", () => {
  it("correspondant : les rattachements seulement, sans vue ni lien à distribuer", () => {
    show(undefined, []);
    expect(screen.getByText("Aucune demande")).toBeTruthy();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.queryByText("Lien d'inscription")).toBeNull();
  });

  it("trois vues gardées dans l'adresse ; une adresse recopiée par un correspondant ne montre rien de plus", () => {
    show({ claims: [CLAIM] });
    expect(screen.getByRole("heading", { name: "1 demande d'accès" })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Avec un compte" }));
    expect(window.location.search).toBe("?vue=comptes");
    cleanup();
    show(undefined, []);
    expect(screen.getByText("Aucune demande")).toBeTruthy();
  });

  it("accepter un rattachement : une question, puis un message une fois la ligne partie", async () => {
    api.decide.mockResolvedValue(undefined);
    show(undefined, [{ id: "q1", licencieId: "l-Zoé", firstName: "Zoé", lastName: "Essai", requesterEmail: "z@exemple.test", status: "pending", source: "request", isStaff: true, createdAt: "2026-12-09T10:00:00Z", canDecide: true }]);
    fireEvent.click(screen.getByRole("button", { name: "Accepter, Zoé Essai" }));
    const question = await screen.findByRole("alertdialog", { name: "Accepter le rattachement à Zoé Essai ?" });
    expect(question.textContent).toContain("z@exemple.test aura accès à cette fiche. Elle donne des droits de gestion dans le club.");
    expect(api.decide).not.toHaveBeenCalled();
    fireEvent.click(within(question).getByRole("button", { name: "Accepter" }));
    expect(await screen.findByText("Accès accepté pour Zoé Essai")).toBeTruthy();
    expect(api.decide).toHaveBeenCalledWith("c", "q1", "accept");
  });

  it("demande refusée par l'API (déjà traitée ailleurs) : message, et la liste est relue", async () => {
    api.decideClaimRequest.mockRejectedValue(new ApiError(409, "ALREADY_DECIDED", "Demande déjà traitée."));
    show({ claims: [CLAIM] });
    fireEvent.click(screen.getByRole("button", { name: "Accepter, Zoé Essai" }));
    fireEvent.click(await screen.findByRole("button", { name: "Accepter et inviter" }));
    expect(await screen.findByText("Demande déjà traitée.")).toBeTruthy();
    expect(api.refresh).toHaveBeenCalled();
  });

  it("une lecture en panne le dit, le reste marche", () => {
    show({ claims: null }, []);
    expect(screen.getByText("Une partie des demandes est indisponible")).toBeTruthy();
    expect(screen.queryByText("Aucune demande")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "À inviter" }));
    expect(screen.getByText("Personne dans le club")).toBeTruthy();
    cleanup();
    show({ access: null });
    expect(screen.getByText("Liste des accès indisponible")).toBeTruthy();
  });

  it("avec un compte : toutes les adresses ; retirer et supprimer demandent, et disent ce qui s'est passé", async () => {
    api.remove.mockResolvedValue(undefined);
    api.removeAccount.mockResolvedValue({ accountDeleted: false });
    list([entry("Alix", { accounts: ["a@exemple.test", "b@exemple.test"] }), entry("Lina")], null, "comptes");
    expect(screen.queryByText("Lina Exemple")).toBeNull();
    expect(row("Alix").getByText("2 comptes : a@exemple.test, b@exemple.test")).toBeTruthy();
    fireEvent.click(row("Alix").getByRole("button", { name: "Retirer de Alix", hidden: true }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Retirer" }));
    expect(await screen.findByText("a@exemple.test n'a plus accès à l'espace de Alix.")).toBeTruthy();
    expect(api.remove).toHaveBeenCalledWith("c", "k1");
    fireEvent.click(row("Alix").getByRole("button", { name: "Supprimer le compte", hidden: true }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Supprimer le compte" }));
    expect(await screen.findByText(/ne suit plus personne dans le club. Il n'a pas été supprimé/)).toBeTruthy();
  });

  it("chercher parmi les comptes, par nom sans accent ou par email", () => {
    list(Array.from({ length: 9 }, (_, i) => entry(i ? `Élo${i}` : "Zoé", { accounts: [`p${i}@exemple.test`] })), null, "comptes");
    const find = (value: string) => fireEvent.change(screen.getByRole("searchbox", { name: "Chercher un compte" }), { target: { value } });
    find("zoe");
    expect(within(screen.getByRole("list", { name: "Avec un compte" })).getAllByRole("link")).toHaveLength(1);
    find("p3@");
    expect(screen.getByText("Élo3 Exemple")).toBeTruthy();
    find("inconnu");
    expect(screen.getByText("Aucun compte avec ce nom ou cet email.")).toBeTruthy();
  });

  it("lien d'inscription : copié, ou écrit en entier si la copie est refusée", async () => {
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValue(new Error("refusé"));
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    show({});
    fireEvent.click(screen.getByRole("button", { name: "Copier" }));
    expect(await screen.findByText("Copié")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copié" }));
    expect((await screen.findByRole("alert")).textContent).toContain(`${window.location.origin}/public/demo/connexion`);
  });
});
