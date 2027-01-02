// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { LicensedSearchCard } from "./LicensedSearchCard";
import { LicensedAccessGate } from "./LicensedAccessGate";

const search = vi.fn();
const routerRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: routerRefresh }) }));
vi.mock("@/lib/api/publicTables", () => ({
  searchPublicLicencies: (...args: unknown[]) => search(...args),
  sendAccessRequest: vi.fn(),
}));
let linkExpired = false;
let linksEnded = false;
let account: { id: string; email: string; people: unknown[] } | null = null;
let accountUnreachable = false;
const refresh = vi.fn();
vi.mock("@/features/public/PublicIdentityProvider", () => ({
  usePublicIdentity: () => ({ clubSlug: "club-demo", club: { name: "Club Démo", logoUrl: null }, linkExpired, linksEnded, account, accountUnreachable, refresh }),
}));
const signUp = vi.fn();
const verify = vi.fn();
const linkLicencie = vi.fn();
vi.mock("@/lib/api/accounts", () => ({
  signUp: (...args: unknown[]) => signUp(...args),
  verifySignUp: (...args: unknown[]) => verify(...args),
  signIn: vi.fn(),
  resendSignUpCode: vi.fn(),
  requestPasswordReset: vi.fn(),
  linkLicencie: (...args: unknown[]) => linkLicencie(...args),
}));
vi.mock("@/lib/account/client", () => ({
  storeAccountSession: vi.fn(async () => undefined),
  getAccountAccessToken: vi.fn(async () => "jwt-test"),
}));

const lea = { id: "11111111-1111-4111-8111-111111111111", firstName: "Léa", lastInitial: "M" };

function typeAndSearch(value: string) {
  fireEvent.change(screen.getByLabelText("Ton prénom et ton nom"), { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: /Rechercher/ }));
}

beforeEach(() => {
  linkExpired = false;
  linksEnded = false;
  account = null;
  accountUnreachable = false;
  refresh.mockReset();
  signUp.mockReset();
  verify.mockReset();
  linkLicencie.mockReset();
  search.mockReset();
});
afterEach(cleanup);

describe("LicensedSearchCard", () => {
  it("demande prénom ET nom avant d'interroger le serveur", () => {
    render(<LicensedSearchCard clubSlug="club-demo" clubName="Club Démo" returnTo="tables" />);
    typeAndSearch("Léa");
    expect(search).not.toHaveBeenCalled();
    expect(screen.getByText(/Tape ton prénom et ton nom/)).toBeTruthy();
  });

  it("trouve le licencié, crée le compte (code par email) puis le rattache", async () => {
    search.mockResolvedValue([lea]);
    signUp.mockResolvedValue({ sent: true });
    verify.mockResolvedValue({ accessToken: "jwt", refreshToken: "r", expiresAt: "2030-01-01T00:00:00Z", user: { id: "u1", email: "parent@example.test" } });
    linkLicencie.mockResolvedValue({ status: "active", account: { id: "u1", email: "parent@example.test", people: [] } });
    render(<LicensedSearchCard clubSlug="club-demo" clubName="Club Démo" returnTo="tables" />);
    typeAndSearch("martin léa");
    expect(search).toHaveBeenCalledWith("club-demo", "martin léa");
    fireEvent.click(await screen.findByRole("button", { name: /Léa M\..*C'est moi/ }));
    fireEvent.change(screen.getByLabelText(/Adresse email/), { target: { value: "parent@example.test" } });
    fireEvent.change(screen.getByLabelText(/Mot de passe/), { target: { value: "motdepasse1" } });
    fireEvent.click(screen.getByRole("button", { name: /Créer mon compte/ }));
    fireEvent.change(await screen.findByLabelText(/Code reçu par email/), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: /Valider le code/ }));
    await vi.waitFor(() => expect(linkLicencie).toHaveBeenCalledWith("club-demo", "jwt-test", { licencieId: lea.id }));
    expect(signUp).toHaveBeenCalledWith("parent@example.test", "motdepasse1", "club-demo");
    expect(verify).toHaveBeenCalledWith("parent@example.test", "123456", "motdepasse1");
    await vi.waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("compte déjà connecté, adresse inconnue du club : demande en attente de validation", async () => {
    account = { id: "u1", email: "pere@example.test", people: [] };
    search.mockResolvedValue([lea]);
    linkLicencie.mockResolvedValue({ status: "pending", account: { ...account, people: [] } });
    render(<LicensedSearchCard clubSlug="club-demo" clubName="Club Démo" returnTo="accueil" />);
    typeAndSearch("Léa Martin");
    fireEvent.click(await screen.findByRole("button", { name: /Léa M\./ }));
    fireEvent.click(screen.getByRole("button", { name: /Ajouter Léa à mon compte/ }));
    expect(await screen.findByText("Le club doit valider")).toBeTruthy();
  });

  it("aucun résultat : état dédié, sans message technique", async () => {
    search.mockResolvedValue([]);
    render(<LicensedSearchCard clubSlug="club-demo" clubName="Club Démo" returnTo="accueil" />);
    typeAndSearch("Personne Inconnue");
    expect(await screen.findByText("Aucun licencié à ce nom")).toBeTruthy();
  });

  it("panne serveur : message neutre et « Réessayer » relance la recherche", async () => {
    search.mockRejectedValueOnce(new ApiError(500, "INTERNAL", "stack trace interne")).mockResolvedValueOnce([lea]);
    render(<LicensedSearchCard clubSlug="club-demo" clubName="Club Démo" returnTo="accueil" />);
    typeAndSearch("Léa Martin");
    expect(await screen.findByText("Recherche indisponible pour le moment")).toBeTruthy();
    expect(screen.queryByText("stack trace interne")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Réessayer/ }));
    expect(await screen.findByRole("button", { name: /Léa M\./ })).toBeTruthy();
  });
});

describe("LicensedAccessGate", () => {
  it.each([
    ["tables", "Tables de marque"],
    ["team", "Mon équipe"],
    ["derogations", "Dérogations"],
  ] as const)("module %s : accès réservé, club et titre du module", (module, title) => {
    render(<LicensedAccessGate module={module} />);
    expect(screen.getByText(/^Réservé aux|^Coachs, coordinateur/)).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: title })).toBeTruthy();
    expect(screen.getAllByText("Club Démo").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Ton prénom et ton nom")).toBeTruthy();
  });
});

describe("LicensedAccessGate — lien expiré", () => {
  it("affiche « Ton lien a expiré » (alerte) quand le lien a expiré", () => {
    linkExpired = true;
    render(<LicensedAccessGate module="home" />);
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Ton lien a expiré");
    expect(screen.getByLabelText("Ton prénom et ton nom")).toBeTruthy();
  });

  it("liens arrêtés : explique qu'on entre avec un compte, la recherche reste en dessous", () => {
    linkExpired = true;
    linksEnded = true;
    render(<LicensedAccessGate module="home" />);
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Les liens personnels ne servent plus");
    expect(alert.textContent).not.toContain("a expiré");
    expect(screen.getByLabelText("Ton prénom et ton nom")).toBeTruthy();
  });

  it("aucune alerte pour un visiteur sans lien", () => {
    render(<LicensedAccessGate module="home" />);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("LicensedAccessGate : jamais de seconde connexion (plan 34)", () => {
  const signInButton = () => screen.queryByRole("button", { name: "Se connecter" });

  it("visiteur : il peut se connecter", () => {
    render(<LicensedAccessGate module="home" />);
    expect(signInButton()).not.toBeNull();
  });

  it("connecté sans fiche : on cherche la fiche, rien ne parle de créer un compte ni de se connecter", () => {
    account = { id: "u1", email: "camille@exemple.test", people: [] };
    render(<LicensedAccessGate module="home" />);
    expect(screen.getByText("Il ne manque que ta fiche")).toBeTruthy();
    expect(screen.getByLabelText("Ton prénom et ton nom")).toBeTruthy();
    expect(signInButton()).toBeNull();
    expect(screen.queryByText(/Crée ton compte/)).toBeNull();
  });

  it("connecté par ce bouton, mais sans fiche ici : le titre revient à la page, pas « Connecte-toi »", () => {
    const { rerender } = render(<LicensedAccessGate module="home" />);
    fireEvent.click(signInButton()!);
    expect(screen.getByRole("heading", { level: 1, name: "Connecte-toi" })).toBeTruthy();
    account = { id: "u1", email: "camille@exemple.test", people: [] };
    rerender(<LicensedAccessGate module="home" />);
    expect(screen.getByRole("heading", { level: 1, name: "Ton espace licencié" })).toBeTruthy();
  });

  it("connecté, API en panne : « Réessayer », pas « Se connecter »", () => {
    accountUnreachable = true;
    render(<LicensedAccessGate module="home" />);
    expect(signInButton()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(routerRefresh).toHaveBeenCalledTimes(1);
  });

  it("compte illisible juste après « Se connecter » : le titre ne demande pas de se connecter", () => {
    const { rerender } = render(<LicensedAccessGate module="home" />);
    fireEvent.click(signInButton()!);
    accountUnreachable = true;
    rerender(<LicensedAccessGate module="home" />);
    expect(screen.queryByRole("heading", { name: "Connecte-toi" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    accountUnreachable = false;
    rerender(<LicensedAccessGate module="home" />);
    expect(screen.getByLabelText("Ton prénom et ton nom")).toBeTruthy();
  });
});

describe("LicensedAccessGate : un titre par étape (plan 38, lot 3)", () => {
  const h1 = () => screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent);
  const step = () => document.querySelector('[aria-current="step"]')?.textContent ?? "";

  it("nom, compte, code : le titre et l'étape suivent, « Changer » ramène à la recherche", async () => {
    search.mockResolvedValue([lea]);
    signUp.mockResolvedValue({ sent: true });
    render(<LicensedAccessGate module="home" />);
    expect(h1()).toEqual(["Ton espace licencié"]);
    expect(step()).toContain("Retrouve ta fiche");
    typeAndSearch("Léa Martin");
    fireEvent.click(await screen.findByRole("button", { name: /Léa M\./ }));
    expect(h1()).toEqual(["Crée ton compte"]);
    expect(screen.getByText("Pour suivre Léa. Parents : chacun peut avoir son propre compte")).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Adresse email/), { target: { value: "parent@example.test" } });
    fireEvent.change(screen.getByLabelText(/Mot de passe/), { target: { value: "motdepasse1" } });
    fireEvent.click(screen.getByRole("button", { name: "Créer mon compte" }));
    await screen.findByLabelText(/Code reçu par email/);
    expect(h1()).toEqual(["Regarde tes emails"]);
    expect(screen.getByText("On a envoyé un code à 6 chiffres à parent@example.test")).toBeTruthy();
    expect(step()).toContain("Confirme avec le code");
    fireEvent.click(screen.getByRole("button", { name: "Changer de nom" }));
    expect(h1()).toEqual(["Ton espace licencié"]);
  });

  it("nom introuvable : prévenir le club, puis une issue (les matchs)", async () => {
    search.mockResolvedValue([]);
    render(<LicensedAccessGate module="home" />);
    typeAndSearch("Lina Exemple");
    fireEvent.click(await screen.findByRole("button", { name: "Prévenir le club" }));
    expect(h1()).toEqual(["Prévenir le club"]);
    fireEvent.change(screen.getByLabelText(/Ton adresse email/), { target: { value: "camille@exemple.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer la demande" }));
    await screen.findByText("Demande envoyée");
    expect(h1()).toEqual(["Demande envoyée"]);
    expect(screen.getByRole("link", { name: "Voir les matchs du club" }).getAttribute("href")).toBe("/public/club-demo/matchs");
    fireEvent.click(screen.getByRole("button", { name: "Revenir à la recherche" }));
    expect(h1()).toEqual(["Ton espace licencié"]);
  });

  it("mot de passe oublié : lien envoyé sans dire si le compte existe, retour à la connexion", async () => {
    render(<LicensedAccessGate module="home" />);
    fireEvent.click(screen.getByRole("button", { name: "Se connecter" }));
    fireEvent.click(screen.getByRole("button", { name: "Mot de passe oublié ?" }));
    fireEvent.change(screen.getByLabelText(/Adresse email/), { target: { value: "camille@exemple.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer le lien" }));
    expect(await screen.findByText(/^Si un compte existe pour camille@exemple.test/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Revenir à la connexion" }));
    expect(h1()).toEqual(["Connecte-toi"]);
  });
});
