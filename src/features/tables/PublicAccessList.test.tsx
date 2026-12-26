// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import type { PublicAccessEntryDto } from "@/lib/api/tables";
import { LicencieAccessCard } from "@/features/licencies/LicencieAccessCard";
import { PublicAccessList } from "./PublicAccessList";

const api = vi.hoisted(() => ({ invite: vi.fn(), inviteAll: vi.fn(), resetPublicAccess: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: api.refresh }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { tables: api } }));

const entry = (firstName: string, over: Partial<PublicAccessEntryDto> = {}): PublicAccessEntryDto => ({ licencie: { id: `l-${firstName}`, firstName, lastName: "Exemple" }, claimed: false, email: null, claimedAt: null, accounts: [], inviteEmail: `${firstName.toLowerCase()}@exemple.test`, invitedAt: null, legacyLink: false, ...over });
const row = (name: string) => within(screen.getByText(`${name} Exemple`).closest("li")!);
const list = (entries: PublicAccessEntryDto[], linksEndOn: string | null = "2027-01-31") => render(<PublicAccessList clubId="c" clubSlug="demo" entries={entries} linksEndOn={linksEndOn} />);

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe("PublicAccessList", () => {
  it("à inviter d'abord (anciens liens en tête), puis les comptes ; la date vient de l'API", () => {
    list([entry("Alix", { accounts: ["a@exemple.test", "b@exemple.test"] }), entry("Noah", { inviteEmail: null }), entry("Lina", { legacyLink: true })]);
    expect(screen.getAllByText(/^\w+ Exemple$/).map((el) => el.textContent!.split(" ")[0])).toEqual(["Lina", "Noah", "Alix"]);
    expect(screen.getByText("Les anciens liens personnels s'arrêtent le 31 janvier")).toBeTruthy();
    expect(row("Alix").getByText("2 comptes : a@exemple.test, b@exemple.test")).toBeTruthy();
    expect(row("Noah").getByRole("link", { name: "Ajouter l'email de Noah Exemple" }).getAttribute("href")).toBe("/c/demo/joueurs/l-Noah");
    cleanup();
    list([entry("Lina", { legacyLink: true })], null);
    expect(screen.queryByText(/s'arrêtent le/)).toBeNull();
  });

  it("inviter une personne : adresse annoncée ; déjà invitée aujourd'hui : plus de bouton ; erreur de l'API affichée", async () => {
    api.invite.mockResolvedValueOnce({ invitedAt: "x" });
    list([entry("Lina"), entry("Noah", { invitedAt: new Date().toISOString() })]);
    expect(row("Noah").queryByRole("button")).toBeNull();
    expect(row("Noah").getByText("Invité")).toBeTruthy();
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

describe("LicencieAccessCard", () => {
  const card = (over: Partial<PublicAccessEntryDto>) => render(<LicencieAccessCard clubId="c" clubSlug="demo" name="Lina Exemple" entry={entry("Lina", over)} linksEndOn="2027-01-31" profileId="profil" />);

  it("les quatre situations", () => {
    card({ accounts: ["a@exemple.test"] });
    expect(screen.getByText("Compte créé")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Inviter/ })).toBeNull();
    cleanup();
    card({ legacyLink: true });
    expect(screen.getByText("Ancien lien")).toBeTruthy();
    expect(document.body.textContent).toContain("qui s'arrêtera le 31 janvier.");
    expect(screen.getByRole("button", { name: "Inviter à créer son compte" })).toBeTruthy();
    cleanup();
    card({});
    expect(screen.queryByRole("button", { name: "Couper l'ancien lien" })).toBeNull();
    cleanup();
    card({ inviteEmail: null });
    expect(screen.getByRole("link", { name: "Ajouter son email" }).getAttribute("href")).toBe("#profil");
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
