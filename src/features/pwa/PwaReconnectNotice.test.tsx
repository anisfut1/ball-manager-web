// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const { path } = vi.hoisted(() => ({ path: { current: "" } }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));
vi.mock("@/lib/pwa/platform", () => ({ readInstallEnvironment: () => ({ standalone: true }) }));
vi.mock("@/features/public/PublicIdentityProvider", () => ({ usePublicIdentity: () => ({ identity: null, clubSlug: "club-a" }) }));

import { PwaReconnectNotice } from "./PwaReconnectNotice";

afterEach(cleanup);

const link = () => screen.queryByRole("link", { name: "Me reconnaître" });

it.each(["matchs", "matchs/m1", "resultats", "joueurs/l1"])("page ouverte à tous (%s), personne reconnu : propose la connexion", (page) => {
  path.current = `/public/club-a/${page}`;
  render(<PwaReconnectNotice />);
  expect(link()?.getAttribute("href")).toBe("/public/club-a/connexion");
});

it.each(["connexion", "connexion/code/abc", "auth/app", "accueil", "planning", "tables", "equipes/t1"])("la page (%s) affiche déjà la connexion : pas de bouton sans effet", (page) => {
  path.current = `/public/club-a/${page}`;
  render(<PwaReconnectNotice />);
  expect(link()).toBeNull();
});
