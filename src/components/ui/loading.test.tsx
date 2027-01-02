// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { SlowLogo } from "@/components/brand/SlowLogo";
import { Button } from "./Button";
import { ListSkeleton, PageSkeleton } from "./Skeleton";

afterEach(cleanup);
const css = readFileSync("src/app/globals.css", "utf8");

it("bouton en attente : l'anneau, et toujours son libellé", () => {
  render(<Button loading>Enregistrement…</Button>);
  const button = screen.getByRole<HTMLButtonElement>("button", { name: "Enregistrement…" });
  expect(button.disabled).toBe(true);
  expect(button.querySelector("[data-ring]")).toBeTruthy();
});

it("le logo d'attente ne suit que les squelettes de page, pas un morceau ni un panneau", () => {
  const pages = () => document.querySelectorAll('[data-loading="page"]').length;
  render(<PageSkeleton />);
  expect(pages()).toBe(1);
  cleanup();
  render(<ListSkeleton />);
  expect(pages()).toBe(1);
  expect(screen.getByRole("status").textContent).toBe("Chargement…");
  cleanup();
  render(<ListSkeleton part />);
  expect(pages()).toBe(0);
  expect(css).toContain('body:has([data-loading="page"]:not([role="dialog"] *)) .slow-logo');
});

it("jamais avant une demi-seconde, caché par défaut, ne bloque aucun toucher, ignoré des lecteurs d'écran", () => {
  const rule = css.slice(css.indexOf("  .slow-logo {"), css.indexOf("}", css.indexOf("  .slow-logo {")));
  expect(rule).toContain("display: none");
  expect(rule).toContain("pointer-events: none");
  expect(rule).toContain("opacity: var(--slow)");
  // Un seul minuteur, sur `body` : deux attentes qui se suivent ne le relancent pas.
  expect(css).toMatch(/body:has\(\[data-loading="page"\]:not\(\[role="dialog"\] \*\)\) \{\s+animation: slow-wait 0\.3s var\(--ease-out\) 0\.5s both/);
  const { container } = render(<SlowLogo />);
  expect(container.firstElementChild!.getAttribute("aria-hidden")).toBe("true");
});

it("un seul logo d'attente, et plus aucun rond à trait plein", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((name) => name.endsWith(".tsx") && !name.includes(".test.")).map((name) => join("src", name));
  const using = (text: string) => files.filter((file) => readFileSync(file, "utf8").includes(text));
  expect(using("<SlowLogo")).toEqual(["src/app/layout.tsx"]);
  expect(using("animate-spin")).toEqual([]);
});
