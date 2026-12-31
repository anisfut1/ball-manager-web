// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({ default: () => null }));
vi.mock("next/font/google", () => ({ Inter: () => ({ className: "" }) }));
vi.mock("@/components/brand/StoreBadges", () => ({ StoreBadges: () => null }));
vi.mock("./AnimatedLogo", () => ({ AnimatedLogo: () => null }));
const { Landing } = await import("./Landing");
afterEach(cleanup);
const hrefs = () => screen.getAllByRole("link").map((link) => link.getAttribute("href"));

it("se connecter en haut et en bas, le club, et les pages d'aide", () => {
  render(<Landing clubs={[{ slug: "demo", name: "Basket Club des Halles", logoUrl: null }]} />);
  expect(hrefs()).toEqual(["#main", "/login", "/public/demo", "/support", "/confidentialite", "/suppression-compte", "/login"]);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Trouvez votre club.");
});

it("la convocation d'exemple est ignorée par les lecteurs d'écran", () => {
  render(<Landing clubs={[]} />);
  expect(screen.getByText("Je confirme").closest("[aria-hidden]")).toBeTruthy();
  expect(document.getElementById("clubs")).toBeNull();
});

it("données structurées : le nom, l'adresse et le logo, rien d'autre", () => {
  render(<Landing clubs={[]} />);
  const data = JSON.parse(document.querySelector('script[type="application/ld+json"]')!.textContent!) as { "@graph": object[] };
  expect(data["@graph"].map((item) => Object.keys(item))).toEqual([["@type", "name", "url", "inLanguage"], ["@type", "name", "url", "logo"]]);
});
