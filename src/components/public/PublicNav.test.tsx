// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PublicIdentity, PublicIdentityState } from "@/features/public/PublicIdentityProvider";
import { PublicMatchHeader } from "./PublicMatchHeader";
import { PublicBottomNav, PublicTopTabs } from "./PublicNav";

const page = vi.hoisted(() => ({ path: "/public/demo/matchs", identity: undefined as PublicIdentityState }));
vi.mock("next/navigation", () => ({ usePathname: () => page.path }));
vi.mock("@/features/public/PublicIdentityProvider", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/features/public/PublicIdentityProvider")>()), usePublicIdentity: () => ({ identity: page.identity }) }));
afterEach(cleanup);

const who = (rights: { admin?: boolean; create?: boolean; manage?: boolean; tables?: boolean } = {}): PublicIdentity => ({
  token: "as:l1",
  licencie: { id: "l1", firstName: "Alix", lastName: "Testeur" },
  isClubAdmin: rights.admin ?? false,
  derogationRequests: { canCreate: rights.create ?? false, canManage: rights.manage ?? false },
  tables: { canManage: rights.tables ?? false },
});
const FAMILY = who();
const COACH = who({ create: true, tables: true });

function menu(identity: PublicIdentityState, { known = false, path = "matchs" } = {}) {
  page.identity = identity;
  page.path = `/public/demo/${path}`;
  render(<PublicBottomNav clubSlug="demo" known={known} />);
  return within(screen.getByRole("navigation")).getAllByRole("link");
}
const names = (links: HTMLElement[]) => links.map((l) => l.textContent);

function tabs(identity: PublicIdentityState) {
  page.identity = identity;
  render(<PublicMatchHeader clubSlug="demo" active="matchs" description="" />);
  return within(screen.getByRole("navigation", { name: "Pages de Matchs" })).getAllByRole("link").map((l) => [l.textContent, l.getAttribute("href")]);
}

describe("menu de l'espace public (plan 27)", () => {
  it("visiteur : Accueil, Matchs, Tables", () => {
    expect(names(menu(null))).toEqual(["Accueil", "Matchs", "Tables"]);
  });

  it.each([["famille", FAMILY], ["coach", COACH], ["admin", who({ admin: true })]])("%s : quatre entrées, aucun cadenas", (_, identity) => {
    expect(names(menu(identity))).toEqual(["Accueil", "Équipe", "Matchs", "Tables"]);
    expect(screen.queryByLabelText("Accès réservé")).toBeNull();
  });

  it("pendant la vérification : la forme de la dernière visite", () => {
    expect(names(menu(undefined, { known: true }))).toHaveLength(4);
    cleanup();
    expect(names(menu(undefined))).toHaveLength(3);
  });

  it.each(["matchs/m1", "resultats", "derogations/nouvelle"])("%s allume Matchs", (path) => {
    expect(names(menu(COACH, { path }).filter((l) => l.getAttribute("aria-current") === "page"))).toEqual(["Matchs"]);
  });

  it.each(["entrainements", "sondages/nouveau"])("%s allume Équipe", (path) => {
    expect(names(menu(COACH, { path }).filter((l) => l.getAttribute("aria-current") === "page"))).toEqual(["Équipe"]);
  });

  it("ordinateur : même menu", () => {
    page.identity = FAMILY;
    render(<PublicTopTabs clubSlug="demo" known />);
    expect(names(screen.getAllByRole("link"))).toEqual(["Accueil", "Équipe", "Matchs", "Tables"]);
  });
});

describe("onglets de Matchs dans l'espace public", () => {
  const BASE = [["Matchs", "/public/demo/matchs"], ["Résultats", "/public/demo/resultats"]];
  it.each([["visiteur", null], ["en cours", undefined], ["famille", FAMILY]])("%s : aucun onglet Dérogations", (_, identity) => {
    expect(tabs(identity)).toEqual(BASE);
  });

  it.each([["coach", COACH], ["coordinateur", who({ manage: true })], ["admin", who({ admin: true })], ["coach sans équipe cochée", who({ tables: true })]])("%s : onglet Dérogations", (_, identity) => {
    expect(tabs(identity)).toEqual([...BASE, ["Dérogations", "/public/demo/derogations"]]);
  });
});
