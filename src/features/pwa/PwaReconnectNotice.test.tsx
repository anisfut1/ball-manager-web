// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const { path } = vi.hoisted(() => ({ path: { current: "" } }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));
vi.mock("@/lib/pwa/platform", () => ({ readInstallEnvironment: () => ({ standalone: true }) }));
vi.mock("@/features/public/PublicIdentityProvider", () => ({ usePublicIdentity: () => ({ identity: null, clubSlug: "club-a" }) }));

import { PwaReconnectNotice } from "./PwaReconnectNotice";

afterEach(cleanup);

it("application installée, personne reconnu : propose la connexion, sauf sur la page de connexion elle-même", () => {
  path.current = "/public/club-a/matchs";
  render(<PwaReconnectNotice />);
  expect(screen.getByRole("link", { name: "Me reconnaître" }).getAttribute("href")).toBe("/public/club-a/connexion");
  cleanup();

  path.current = "/public/club-a/connexion";
  render(<PwaReconnectNotice />);
  expect(screen.queryByRole("link", { name: "Me reconnaître" })).toBeNull();
});
