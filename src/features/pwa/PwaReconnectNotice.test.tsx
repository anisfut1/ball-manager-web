// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const NOBODY = { identity: null, account: null, accountUnreachable: false, viewer: null as { account: { email: string } | null } | null };
const { path, session } = vi.hoisted(() => ({ path: { current: "" }, session: { current: {} } }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));
vi.mock("@/lib/pwa/platform", () => ({ readInstallEnvironment: () => ({ standalone: true }) }));
vi.mock("@/features/public/PublicIdentityProvider", () => ({ usePublicIdentity: () => ({ ...session.current, clubSlug: "club-a" }) }));

import { PwaReconnectNotice } from "./PwaReconnectNotice";

beforeEach(() => {
  session.current = NOBODY;
});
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

it.each([
  ["connecté sans fiche de licencié", { ...NOBODY, account: { email: "camille@exemple.test", people: [] } }],
  ["connecté à l'espace club, vu par le serveur", { ...NOBODY, viewer: { account: { email: "camille@exemple.test" } } }],
  ["API en panne", { ...NOBODY, accountUnreachable: true }],
  ["état pas encore lu", { ...NOBODY, account: undefined }],
])("%s : rien à reconnaître", (_label, state) => {
  path.current = "/public/club-a/matchs";
  session.current = state;
  render(<PwaReconnectNotice />);
  expect(link()).toBeNull();
});
