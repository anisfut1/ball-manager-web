// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PublicFooter } from "@/components/public/PublicFooter";

const ctx = vi.hoisted(() => ({ userAgent: null as string | null, path: "/public/demo/matchs" }));
vi.mock("next/headers", () => ({ headers: async () => ({ get: () => ctx.userAgent }) }));
vi.mock("next/navigation", () => ({ usePathname: () => ctx.path }));
const { StoreBadges } = await import("./StoreBadges");

afterEach(cleanup);
const APPLE = "https://apps.apple.com/app/id6821315658";
const GOOGLE = "https://play.google.com/store/apps/details?id=fr.ballmanager.app";
const links = () => screen.queryAllByRole("link").map((link) => link.getAttribute("href"));

it.each([
  ["iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X)", [APPLE]],
  ["Android", "Mozilla/5.0 (Linux; Android 16; Pixel 9)", [GOOGLE]],
  ["ordinateur", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", [APPLE, GOOGLE]],
  ["navigateur inconnu", null, [APPLE, GOOGLE]],
])("%s : le bon store", async (_label, userAgent, expected) => {
  ctx.userAgent = userAgent;
  render(await StoreBadges({}));
  expect(links()).toEqual(expected);
});

it("les logos existent et sont lus par un lecteur d'écran", async () => {
  ctx.userAgent = null;
  render(await StoreBadges({}));
  expect(screen.getAllByRole("img").map((img) => img.getAttribute("alt"))).toEqual(["Télécharger dans l'App Store", "Disponible sur Google Play"]);
  for (const img of screen.getAllByRole("img")) expect(existsSync(join(process.cwd(), "public", img.getAttribute("src")!))).toBe(true);
});

it("pied de page : partout, sauf sur la page que l'app ouvre pour se connecter", () => {
  ctx.path = "/public/auth/matchs";
  const { rerender } = render(<PublicFooter badges="logos" />);
  expect(screen.getByText("logos")).toBeTruthy();
  ctx.path = "/public/demo/auth/app";
  rerender(<PublicFooter badges="logos" />);
  expect(screen.queryByText("logos")).toBeNull();
});
