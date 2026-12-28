// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicIdentity, PublicIdentityState } from "@/features/public/PublicIdentityProvider";
import { PublicSessionSync } from "@/features/public/PublicSessionSync";
import { VISITOR, type PublicViewer } from "@/lib/api/publicViewerState";
import { PublicAccountChip } from "./PublicAccountChip";

const ctx = vi.hoisted(() => ({ path: "/public/demo/tables/classement", identity: null as PublicIdentityState, account: null as { email: string } | null, viewer: null as PublicViewer | null, forget: vi.fn(async () => undefined), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => ctx.path, useRouter: () => ({ refresh: ctx.refresh }) }));
vi.mock("@/features/public/PublicIdentityProvider", () => ({ usePublicIdentity: () => ({ ...ctx, clubSlug: "demo" }) }));
vi.mock("@/server/actions/auth", () => ({ signOutAction: vi.fn(), closeClubSessionAction: vi.fn() }));

const who = (over: Partial<PublicIdentity> = {}): PublicIdentity => ({ token: "as:l1", licencie: { id: "l1", firstName: "Camille", lastName: "Exemple" }, isClubAdmin: false, derogationRequests: { canCreate: false, canManage: false }, tables: { canManage: false }, ...over });
const ADMIN: PublicViewer = { isMember: true, account: { name: "Camille Exemple", email: "camille@exemple.test" }, clubAccess: true, isClubAdmin: true };

beforeEach(() => {
  Object.assign(ctx, { path: "/public/demo/tables/classement", identity: null, account: null, viewer: VISITOR });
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
    Object.assign(ctx, { identity: who(), account: { email: "c@exemple.test" }, viewer: { ...ADMIN, clubAccess: false, isClubAdmin: false } });
    render(<PublicAccountChip known />);
    open();
    expect(items()).toEqual([["Mon compte", "/public/demo/compte"], ["Se déconnecter", null]]);
  });

  it("ancien lien personnel : « Créer mon compte » et « Oublier ce navigateur »", () => {
    Object.assign(ctx, { identity: who({ token: "jeton-personnel-01" }), viewer: { ...VISITOR, isMember: true } });
    render(<PublicAccountChip known />);
    open();
    expect(items().map(([label]) => label)).toEqual(["Créer mon compte", "Oublier ce navigateur"]);
  });

  it("compte pas encore validé : connecté, et on le dit", () => {
    ctx.viewer = { ...VISITOR, account: { name: null, email: "nouveau@exemple.test" } };
    render(<PublicAccountChip known={false} />);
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

  it("« Se déconnecter » ferme tout puis redemande la page", async () => {
    ctx.viewer = ADMIN;
    render(<PublicAccountChip known={false} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Se déconnecter" }));
    await waitFor(() => expect(ctx.refresh).toHaveBeenCalledTimes(1));
    expect(ctx.forget).toHaveBeenCalledTimes(1);
  });
});

describe("la page suit l'en-tête", () => {
  it("rendue pour un visiteur, puis personne reconnue : redemandée une fois ; déconnexion : redemandée", () => {
    ctx.identity = undefined;
    const { rerender } = render(<PublicSessionSync />);
    expect(ctx.refresh).not.toHaveBeenCalled();
    ctx.identity = who();
    rerender(<PublicSessionSync />);
    expect(ctx.refresh).toHaveBeenCalledTimes(1);
    ctx.viewer = { ...VISITOR, isMember: true };
    rerender(<PublicSessionSync />);
    expect(ctx.refresh).toHaveBeenCalledTimes(1);
    ctx.identity = null;
    rerender(<PublicSessionSync />);
    expect(ctx.refresh).toHaveBeenCalledTimes(2);
  });

  it("visiteur, ou page déjà rendue pour un membre : aucun rechargement", () => {
    render(<PublicSessionSync />);
    cleanup();
    Object.assign(ctx, { identity: who(), viewer: { ...VISITOR, isMember: true } });
    render(<PublicSessionSync />);
    expect(ctx.refresh).not.toHaveBeenCalled();
  });
});
