// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicIdentity, PublicIdentityState } from "@/features/public/PublicIdentityProvider";
import { PageViewer } from "@/features/public/PageViewer";
import { PublicSessionSync } from "@/features/public/PublicSessionSync";
import { resetRefreshOnce } from "@/features/public/refresh-once";
import { VISITOR, type PublicViewer } from "@/lib/api/publicViewerState";
import { PublicAccountChip } from "./PublicAccountChip";

const ctx = vi.hoisted(() => ({ path: "/public/demo/tables/classement", identity: null as PublicIdentityState, account: null as { email: string; people: { status: string }[] } | null | undefined, viewer: null as PublicViewer | null, signOuts: 0, forget: vi.fn(async () => undefined), signOut: vi.fn(async () => undefined), signedOutElsewhere: vi.fn(), openClub: vi.fn<(slug: string) => Promise<void>>(async () => undefined), renew: vi.fn(async () => "jwt"), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => ctx.path, useRouter: () => ({ refresh: ctx.refresh }) }));
vi.mock("@/features/public/PublicIdentityProvider", () => ({ usePublicIdentity: () => ({ ...ctx, clubSlug: "demo" }) }));
vi.mock("@/lib/account/client", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/account/client")>()), getAccountAccessToken: ctx.renew }));
vi.mock("@/server/actions/auth", () => ({ signOutAction: vi.fn(), closeClubSessionAction: vi.fn(), openClubSpaceAction: ctx.openClub }));

const who = (over: Partial<PublicIdentity> = {}): PublicIdentity => ({ token: "as:l1", licencie: { id: "l1", firstName: "Camille", lastName: "Exemple" }, isClubAdmin: false, derogationRequests: { canCreate: false, canManage: false }, tables: { canManage: false }, ...over });
const ADMIN: PublicViewer = { isMember: true, account: { name: "Camille Exemple", email: "camille@exemple.test" }, isPending: false, clubAccess: true, isClubAdmin: true, clubSession: true };

beforeEach(() => {
  Object.assign(ctx, { path: "/public/demo/tables/classement", identity: null, account: null, viewer: VISITOR, signOuts: 0 });
  resetRefreshOnce();
  vi.clearAllMocks();
});
afterEach(cleanup);
const open = () => fireEvent.click(screen.getByRole("button", { name: /Connecté·e en tant que/ }));
const items = () => screen.getAllByRole("menuitem").map((i) => [i.textContent, i.getAttribute("href")]);

describe("état de connexion dans l'en-tête public (plan 34)", () => {
  it("visiteur : « Se connecter », partout sauf sur la page de connexion", () => {
    const { rerender } = render(<PublicAccountChip known={false} />);
    expect(screen.getByRole("link", { name: "Se connecter" }).getAttribute("href")).toBe("/public/demo/connexion");
    ctx.path = "/public/demo/connexion";
    rerender(<PublicAccountChip known={false} />);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("connecté à l'espace club seulement : son nom, son rôle et l'espace club ; jamais « Se connecter »", () => {
    ctx.viewer = ADMIN;
    render(<PublicAccountChip known={false} />);
    expect(screen.queryByText("Se connecter")).toBeNull();
    open();
    expect(screen.getByText("camille@exemple.test")).toBeTruthy();
    expect(screen.getByText("Administrateur du club")).toBeTruthy();
    expect(items()).toEqual([["Espace club", "/c/demo/dashboard"], ["Se déconnecter", null]]);
  });

  it("licencié : sa fiche d'abord, « Mon compte », et l'espace club seulement s'il y a droit", () => {
    Object.assign(ctx, { identity: who(), account: { email: "c@exemple.test", people: [] }, viewer: { ...ADMIN, clubAccess: false, isClubAdmin: false } });
    render(<PublicAccountChip known />);
    open();
    expect(items()).toEqual([["Mon compte", "/public/demo/compte"], ["Se déconnecter", null]]);
  });

  it("licencié qui a aussi l'espace club : il s'ouvre sans se reconnecter", async () => {
    Object.assign(ctx, { identity: who(), account: { email: "c@exemple.test", people: [] }, viewer: { ...ADMIN, clubSession: false } });
    render(<PublicAccountChip known />);
    open();
    const item = screen.getByRole("menuitem", { name: "Espace club" });
    expect(item.getAttribute("href")).toBeNull();
    fireEvent.click(item);
    await waitFor(() => expect(ctx.openClub.mock.calls[0]?.[0]).toBe("demo"));
  });

  it("ancien lien personnel : « Créer mon compte » et « Oublier ce navigateur »", () => {
    Object.assign(ctx, { identity: who({ token: "jeton-personnel-01" }), viewer: { ...VISITOR, isMember: true } });
    render(<PublicAccountChip known />);
    open();
    expect(items().map(([label]) => label)).toEqual(["Créer mon compte", "Oublier ce navigateur"]);
  });

  it("compte sans fiche ici : connecté quand même, en attente ou non rattaché", () => {
    const account = { name: null, email: "nouveau@exemple.test" };
    ctx.viewer = { ...VISITOR, account, isPending: true };
    render(<PublicAccountChip known={false} />);
    open();
    expect(screen.getByText("Compte en attente de validation par le club")).toBeTruthy();
    cleanup();
    ctx.viewer = { ...VISITOR, account };
    render(<PublicAccountChip known={false} />);
    open();
    expect(screen.getByText("Compte non rattaché à ce club")).toBeTruthy();
  });

  it("compte que seul le navigateur connaît encore (il vient de se connecter) : jamais « Se connecter »", () => {
    ctx.account = { email: "nouveau@exemple.test", people: [{ status: "pending" }] };
    render(<PublicAccountChip known={false} />);
    expect(screen.queryByText("Se connecter")).toBeNull();
    open();
    expect(screen.getByText("Compte en attente de validation par le club")).toBeTruthy();
  });

  it("vérification en cours ou API en panne : n'affirme rien", () => {
    ctx.identity = undefined;
    const { container, rerender } = render(<PublicAccountChip known />);
    expect(container.textContent).toBe("");
    Object.assign(ctx, { identity: null, viewer: null });
    rerender(<PublicAccountChip known={false} />);
    expect(container.textContent).toBe("");
  });

  it("« Se déconnecter » ferme tout le site ; « Oublier ce navigateur » seulement le lien personnel", () => {
    ctx.viewer = ADMIN;
    render(<PublicAccountChip known={false} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Se déconnecter" }));
    expect([ctx.signOut.mock.calls.length, ctx.forget.mock.calls.length]).toEqual([1, 0]);
    cleanup();
    Object.assign(ctx, { identity: who({ token: "jeton-personnel-01" }) });
    render(<PublicAccountChip known />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Oublier ce navigateur" }));
    expect([ctx.signOut.mock.calls.length, ctx.forget.mock.calls.length]).toEqual([1, 1]);
  });
});

describe("la page suit l'en-tête", () => {
  const MEMBER: PublicViewer = { ...VISITOR, isMember: true, account: { name: null, email: "c@exemple.test" } };

  it("personne ou compte reconnu après le rendu : page redemandée, une seule fois même si rien ne change", () => {
    Object.assign(ctx, { identity: undefined, account: undefined });
    const { rerender } = render(<PublicSessionSync />);
    expect(ctx.refresh).not.toHaveBeenCalled();
    Object.assign(ctx, { identity: null, account: { email: "c@exemple.test", people: [] } });
    rerender(<PublicSessionSync />);
    ctx.identity = who();
    rerender(<PublicSessionSync />);
    rerender(<PublicSessionSync />);
    expect(ctx.refresh).toHaveBeenCalledTimes(1);
  });

  it("déconnexion : redemandée quand les sessions sont vraiment fermées, jamais avant", () => {
    Object.assign(ctx, { identity: who(), account: { email: "c@exemple.test", people: [] }, viewer: MEMBER });
    const { rerender } = render(<PublicSessionSync />);
    Object.assign(ctx, { identity: null, account: undefined });
    rerender(<PublicSessionSync />);
    expect(ctx.refresh).not.toHaveBeenCalled();
    ctx.signOuts = 1;
    rerender(<PublicSessionSync />);
    expect(ctx.refresh).toHaveBeenCalledTimes(1);
  });

  it("visiteur, ou page déjà rendue pour cette personne : aucun rechargement", () => {
    render(<PublicSessionSync />);
    render(<PageViewer viewer={VISITOR} />);
    cleanup();
    Object.assign(ctx, { identity: who(), account: { email: "c@exemple.test", people: [] }, viewer: MEMBER });
    render(<PublicSessionSync />);
    render(<PageViewer viewer={MEMBER} />);
    expect(ctx.refresh).not.toHaveBeenCalled();
  });

  it("connexion ou déconnexion dans un autre onglet, puis changement de page : l'en-tête gardé par Next est corrigé", async () => {
    render(<PageViewer viewer={ADMIN} />);
    await waitFor(() => expect(ctx.refresh).toHaveBeenCalledTimes(1));
    cleanup();
    resetRefreshOnce();
    ctx.viewer = ADMIN;
    render(<PageViewer viewer={VISITOR} />);
    await waitFor(() => expect(ctx.refresh).toHaveBeenCalledTimes(2));
  });

  it("jeton d'une heure expiré : renouvelé d'abord, puis page redemandée ; pas de mention « visiteurs » entre-temps", async () => {
    Object.assign(ctx, { identity: who(), account: { email: "c@exemple.test", people: [] }, viewer: MEMBER });
    render(<PageViewer viewer={VISITOR} />);
    expect(screen.queryByText(/Noms abrégés/)).toBeNull();
    await waitFor(() => expect(ctx.refresh).toHaveBeenCalledTimes(1));
    expect(ctx.renew).toHaveBeenCalledWith("demo");
  });
});
