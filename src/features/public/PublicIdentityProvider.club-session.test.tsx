// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { forgetCachedAccount, setIgnoreClubSession } from "@/lib/account/client";
import type { PublicViewer } from "@/lib/api/publicViewerState";
import { PublicIdentityProvider, usePublicIdentity } from "./PublicIdentityProvider";
import { PublicSessionSync } from "./PublicSessionSync";
import { resetRefreshOnce } from "./refresh-once";

const ctx = vi.hoisted(() => ({ me: vi.fn(), account: vi.fn(), links: [] as string[], drop: vi.fn(), club: null as string | null, refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: ctx.refresh }) }));
vi.mock("@/lib/api/auth.browser", () => ({ closeBrowserSession: async () => undefined }));
vi.mock("@/lib/api/publicTables", () => ({ getPublicMe: ctx.me }));
vi.mock("@/lib/api/accounts", () => ({ getAccount: ctx.account, closeAccountSession: async () => undefined, refreshAccount: vi.fn() }));
vi.mock("@/lib/public-session/client", () => ({
  fetchSessionTokens: async () => ctx.links,
  dropSessionTokens: async (...args: unknown[]) => {
    ctx.drop(...args);
    ctx.links = [];
  },
  saveSessionTokens: async () => true,
}));

const VIEWER = { isMember: true, isPending: false, clubAccess: true, isClubAdmin: true, clubSession: true, account: { name: null, email: "camille@exemple.test" } } as PublicViewer;
const ME = { licencie: { id: "l1", firstName: "Camille", lastName: "Exemple" }, isClubAdmin: false, derogationRequests: { canCreate: false, canManage: false }, tables: { canManage: false } };

function Probe() {
  const { identity, account, accountUnreachable, hasLinksToAdopt, forget, signOut, refresh } = usePublicIdentity();
  return (
    <>
      <p data-testid="state">
        {[identity === undefined ? "lecture" : identity ? "fiche" : "sans fiche", account ? "compte" : "sans compte", accountUnreachable ? "panne" : "ok", hasLinksToAdopt ? "lien" : "aucun lien"].join(", ")}
      </p>
      <button type="button" onClick={() => void forget()}>
        oublier
      </button>
      <button type="button" onClick={() => void signOut()}>
        quitter
      </button>
      <button type="button" onClick={refresh}>
        réessayer
      </button>
    </>
  );
}
const mount = (viewer: PublicViewer | null) =>
  render(
    <PublicIdentityProvider clubSlug="demo" club={{ name: "Démo", logoUrl: null }} viewer={viewer}>
      <PublicSessionSync />
      <Probe />
    </PublicIdentityProvider>,
  );
const state = (expected: string) => waitFor(() => expect(screen.getByTestId("state").textContent).toBe(expected));

beforeEach(() => {
  vi.clearAllMocks();
  forgetCachedAccount();
  setIgnoreClubSession(false);
  resetRefreshOnce();
  window.localStorage.clear();
  ctx.links = [];
  ctx.club = "jeton-club";
  ctx.account.mockResolvedValue({ id: "u1", email: "camille@exemple.test", people: [] });
  ctx.me.mockResolvedValue(ME);
  vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) =>
    init?.method ? Response.json({ refreshToken: null }) : ctx.club ? Response.json({ accessToken: ctx.club, expiresAt: "2099-01-01T00:00:00Z", source: "club" }) : Response.json({}, { status: 401 }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("session de l'espace club dans l'espace public", () => {
  it("ancien lien oublié : la session du club continue de servir, sans fausse panne", async () => {
    ctx.links = ["lien"];
    mount(VIEWER);
    await state("fiche, compte, ok, lien");
    fireEvent.click(screen.getByText("oublier"));
    await state("sans fiche, compte, ok, aucun lien");
  });

  it("session du club refusée alors que l'en-tête la montre : l'en-tête est relu, et « Réessayer » en sort", async () => {
    ctx.account.mockRejectedValueOnce(new ApiError(401, "UNAUTHORIZED", "x"));
    mount(VIEWER);
    await state("sans fiche, sans compte, panne, aucun lien");
    await waitFor(() => expect(ctx.refresh).toHaveBeenCalledTimes(1));
    setIgnoreClubSession(true);
    fireEvent.click(screen.getByText("réessayer"));
    await state("sans fiche, compte, ok, aucun lien");
  });

  it("se déconnecter : jamais « ne répond pas », même avant que l'en-tête soit relu", async () => {
    mount(VIEWER);
    await state("sans fiche, compte, ok, aucun lien");
    const seen: string[] = [];
    const watch = new MutationObserver(() => seen.push(screen.getByTestId("state").textContent ?? ""));
    watch.observe(document.body, { subtree: true, childList: true, characterData: true });
    ctx.club = null;
    fireEvent.click(screen.getByText("quitter"));
    await state("sans fiche, sans compte, ok, aucun lien");
    watch.disconnect();
    expect(seen.filter((s) => s.includes("panne"))).toEqual([]);
  });

  it("visiteur, ou en-tête relu sans compte : on peut se connecter", async () => {
    ctx.club = null;
    mount({ ...VIEWER, isMember: false, clubAccess: false, clubSession: false, account: null });
    await state("sans fiche, sans compte, ok, aucun lien");
  });

  it("API en panne : l'ancien lien est gardé ; vraiment refusé, il est oublié", async () => {
    ctx.club = null;
    ctx.links = ["lien"];
    ctx.me.mockRejectedValueOnce(new ApiError(503, "X", "panne"));
    mount(null);
    await state("sans fiche, sans compte, panne, aucun lien");
    expect(ctx.drop).not.toHaveBeenCalled();
    ctx.me.mockRejectedValueOnce(new ApiError(401, "INVALID_TOKEN", "x"));
    fireEvent.click(screen.getByText("réessayer"));
    await state("sans fiche, sans compte, ok, aucun lien");
    expect(ctx.drop).toHaveBeenCalledWith("demo", ["lien"]);
  });
});
