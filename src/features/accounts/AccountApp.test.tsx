// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";

const ctx = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
const api = vi.hoisted(() => ({ closeEverySession: vi.fn(), createInvite: vi.fn(), deleteAccount: vi.fn(), unlinkLicencie: vi.fn() }));
const nav = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("@/lib/api/accounts", () => api);
vi.mock("@/server/actions/auth", () => ({ openClubSpaceAction: vi.fn() }));
vi.mock("@/features/public/PublicIdentityProvider", () => ({ usePublicIdentity: () => ctx.value }));
vi.mock("@/lib/account/client", () => ({ accountToken: (id: string) => `as:${id}`, getAccountAccessToken: async () => "jwt" }));
vi.mock("@/features/licensed-access/LicensedSearchCard", () => ({ LicensedSearchCard: () => <p>Recherche d&apos;un licencié</p> }));
vi.mock("./AdoptLinksNotice", () => ({ AdoptLinksNotice: () => <p>Fiche à ajouter</p> }));
vi.mock("./AccountAuthForm", () => ({ AccountAuthForm: () => <p>Formulaire de compte</p> }));
const { AccountApp } = await import("./AccountApp");

const person = (licencieId: string, firstName: string, status: "active" | "pending" | "refused" = "active") => ({ licencieId, firstName, lastName: "Exemple", teamId: null, status });
const refresh = vi.fn();
const signOut = vi.fn(async () => undefined);
const switchTo = vi.fn();

beforeEach(() => {
  for (const mock of [...Object.values(api), ...Object.values(nav), refresh, switchTo]) mock.mockReset();
  signOut.mockClear();
  ctx.value = {
    account: { id: "u", email: "camille@exemple.test", people: [person("l1", "Camille"), person("l2", "Lina"), person("l3", "Adam", "pending")] },
    accountUnreachable: false,
    club: { name: "Club Démo", logoUrl: null },
    identity: { token: "as:l1", licencie: { id: "l1", firstName: "Camille", lastName: "Exemple" }, isClubAdmin: false, derogationRequests: { canCreate: true, canManage: false }, tables: { canManage: true } },
    viewer: { isMember: true, account: { name: "Camille Exemple", email: "camille@exemple.test" }, isPending: false, clubAccess: true, isClubAdmin: true, clubSession: true },
    refresh,
    signOut,
    switchTo,
  };
});
afterEach(cleanup);

const row = (name: string) => within(screen.getByRole("region", { name: "Licenciés suivis" })).getByText((_, el) => el?.tagName === "P" && (el.textContent ?? "").startsWith(name)).closest("li")!;
const click = (name: string | RegExp, scope: HTMLElement = document.body) => fireEvent.click(within(scope).getByRole("button", { name }));
const accept = async (label: string) => fireEvent.click(within(await screen.findByRole("alertdialog")).getAllByRole("button", { name: label }).at(-1)!);

describe("Mon compte : rien ne disparaît", () => {
  it("nom, adresse, rôles, personnes et leur état, ancien lien à ajouter", () => {
    render(<AccountApp clubSlug="demo" />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Camille Exemple");
    for (const part of ["camille@exemple.test", "Fiche à ajouter"]) expect(screen.getByText(part)).toBeTruthy();
    // Les rôles sont ceux de la fiche affichée, sur sa ligne.
    expect(row("Camille Exemple").textContent).toContain("Coach, Tables de marque");
    expect(row("Camille Exemple").textContent).toContain("Affiché");
    expect(row("Adam Exemple").textContent).toContain("En attente du club");
    // Une demande en attente se retire, mais n'invite personne.
    expect(within(row("Adam Exemple")).getAllByRole("button").map((b) => b.textContent)).toEqual(["Ne plus suivre"]);
  });

  it("administrateur : l'API lui ouvre tout, on ne le dit pas « coach » ; pendant le chargement, ni « Affiché » ni « Afficher »", () => {
    ctx.value = { ...ctx.value, identity: { ...(ctx.value.identity as object), isClubAdmin: true, derogationRequests: { canCreate: true, canManage: true } } };
    const { rerender } = render(<AccountApp clubSlug="demo" />);
    expect(row("Camille Exemple").textContent).toContain("Administration du club");
    expect(screen.queryByText(/Coach/)).toBeNull();
    ctx.value = { ...ctx.value, identity: undefined };
    rerender(<AccountApp clubSlug="demo" />);
    expect(screen.queryByText("Affiché")).toBeNull();
    expect(screen.queryByText("Afficher")).toBeNull();
  });

  it("« Afficher » change la personne ouverte partout", () => {
    render(<AccountApp clubSlug="demo" />);
    click("Afficher l'espace de Lina");
    expect(switchTo).toHaveBeenCalledWith("as:l2");
  });

  it("espace du club : seulement pour qui y a droit", () => {
    render(<AccountApp clubSlug="demo" />);
    expect(screen.getByRole("link", { name: /Espace club/ }).getAttribute("href")).toBe("/c/demo/dashboard");
    cleanup();
    ctx.value = { ...ctx.value, viewer: { ...(ctx.value.viewer as object), clubAccess: false } };
    render(<AccountApp clubSlug="demo" />);
    expect(screen.queryByText("Espace club")).toBeNull();
  });

  it("inviter : le lien, sa durée", async () => {
    api.createInvite.mockResolvedValue({ url: "https://exemple.test/invitation#code", expiresAt: "2027-01-07T00:00:00Z" });
    render(<AccountApp clubSlug="demo" />);
    click("Inviter un proche", row("Lina Exemple"));
    expect(await screen.findByText("https://exemple.test/invitation#code")).toBeTruthy();
    expect(screen.getByText("Valable 7 jours, pour une seule personne")).toBeTruthy();
    expect(api.createInvite).toHaveBeenCalledWith("demo", "jwt", "l2");
  });

  it("sans compte : le formulaire ; site injoignable : « Réessayer », jamais « Se connecter »", () => {
    ctx.value = { ...ctx.value, account: null };
    render(<AccountApp clubSlug="demo" />);
    expect(screen.getByText("Formulaire de compte")).toBeTruthy();
    cleanup();
    ctx.value = { ...ctx.value, accountUnreachable: true };
    render(<AccountApp clubSlug="demo" />);
    expect(screen.queryByText("Formulaire de compte")).toBeNull();
    click("Réessayer");
    expect(refresh).toHaveBeenCalled();
  });
});

describe("Mon compte : confirmer avant de perdre un accès", () => {
  it("ne plus suivre : demandé avec le nom ; annuler ne fait rien ; confirmé, on le dit", async () => {
    api.unlinkLicencie.mockResolvedValue(undefined);
    render(<AccountApp clubSlug="demo" />);
    click("Ne plus suivre", row("Lina Exemple"));
    await accept("Annuler");
    expect(api.unlinkLicencie).not.toHaveBeenCalled();
    click("Ne plus suivre", row("Lina Exemple"));
    await accept("Ne plus suivre Lina");
    await waitFor(() => expect(api.unlinkLicencie).toHaveBeenCalledWith("demo", "jwt", "l2"));
    expect(await screen.findByText("Tu ne suis plus Lina")).toBeTruthy();
    expect(refresh).toHaveBeenCalled();
  });

  it("refus du serveur : écrit dans le bloc, pas de faux « c'est fait »", async () => {
    api.unlinkLicencie.mockRejectedValue(new ApiError(403, "NOT_LINKED", "Tu ne suis pas ce licencié."));
    render(<AccountApp clubSlug="demo" />);
    click("Ne plus suivre", row("Lina Exemple"));
    await accept("Ne plus suivre Lina");
    const people = screen.getByRole("region", { name: "Licenciés suivis" });
    expect(await within(people).findByText("Tu ne suis pas ce licencié.")).toBeTruthy();
    expect(screen.queryByText("Tu ne suis plus Lina")).toBeNull();
  });

  it("partout, puis supprimer : rien sans confirmation ; déconnecté seulement si le serveur a dit oui", async () => {
    api.closeEverySession.mockRejectedValueOnce(new Error("réseau")).mockResolvedValue(undefined);
    api.deleteAccount.mockResolvedValue(undefined);
    render(<AccountApp clubSlug="demo" />);
    click("Me déconnecter partout");
    expect((await screen.findByRole("alertdialog")).textContent).toContain("Appareil volé ? Change aussi ton mot de passe");
    await accept("Me déconnecter partout");
    await waitFor(() => expect(api.closeEverySession).toHaveBeenCalledTimes(1));
    expect(signOut).not.toHaveBeenCalled();
    click("Me déconnecter partout");
    await accept("Me déconnecter partout");
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/public/demo/connexion"));
    click("Supprimer");
    expect(api.deleteAccount).not.toHaveBeenCalled();
    await accept("Supprimer mon compte");
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/public/demo/accueil"));
    expect(api.deleteAccount).toHaveBeenCalledWith("demo", "jwt");
  });
});
