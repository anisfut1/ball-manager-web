// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SupportPage from "./page";

// Composant serveur (lit l'user-agent), testé à part : StoreBadges.test.tsx.
vi.mock("@/components/brand/StoreBadges", () => ({ StoreBadges: () => null }));

afterEach(cleanup);

describe("/support", () => {
  it("lie la page de suppression de compte", () => {
    render(<SupportPage />);
    expect(screen.getByRole("link", { name: "Suppression de compte" }).getAttribute("href")).toBe("/suppression-compte");
    const text = document.body.textContent ?? "";
    expect(text).toContain("efface la session du téléphone");
    expect(text).not.toContain("voir la page Confidentialité");
  });

  it("indique où couper les notifications sur iPhone et sur Android", () => {
    render(<SupportPage />);
    const text = document.body.textContent ?? "";
    expect(text).toContain("Réglages → Notifications → Ball Manager sur iPhone");
    expect(text).toContain("Paramètres → Notifications → Ball Manager sur Android");
    expect(text).not.toContain("puis Réglages de l'iPhone");
  });
});
