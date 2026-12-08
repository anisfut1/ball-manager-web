// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AccountDeletionPage, { metadata } from "./page";

const EMAIL = "contact@ball-manager.fr";

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", EMAIL));
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const text = () => document.body.textContent ?? "";
const headings = () => screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);

describe("/suppression-compte", () => {
  it("cite l'app et propose les trois voies, dans l'ordre", () => {
    render(<AccountDeletionPage />);
    expect(text()).toContain("l'application Ball Manager (iPhone et Android)");
    expect(headings().slice(0, 4)).toEqual(["1. Sur le site", "2. Dans l'application", "Si tu as plusieurs clubs", "3. Par e-mail, en dernier recours"]);
    expect(text()).toContain("Oui, supprimer définitivement");
    expect(text()).toContain("www.ball-manager.fr/public/");
    expect(metadata.title).toBe("Suppression de compte · Ball Manager");
    expect(metadata.description).toBeTruthy();
  });

  it("donne l'adresse de contact configurée et le délai", () => {
    render(<AccountDeletionPage />);
    const links = screen.getAllByRole("link", { name: EMAIL });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(link.getAttribute("href")).toBe(`mailto:${EMAIL}`);
    expect(text()).toContain("Écris depuis l'adresse e-mail de ton compte. Nous pouvons te demander de confirmer ta demande.");
    expect(text()).toContain("Nous répondons sous un mois.");
  });

  it("liste les données supprimées et conservées, sans durée de sauvegarde inventée", () => {
    render(<AccountDeletionPage />);
    expect(headings()).toEqual(expect.arrayContaining(["Ce qui est supprimé", "Ce qui est conservé", "Durée de conservation"]));
    expect(text()).toContain("ton compte, avec ton adresse e-mail et ton mot de passe");
    expect(text()).toContain("l'e-mail, le téléphone et la photo de sa fiche");
    expect(text()).toContain("les demandes et messages de dérogation, avec le nom de leur auteur");
    expect(text()).toContain("nous transmettons ta demande au club");
    expect(text()).toContain("Aucune suppression automatique de ces données n'est programmée.");
    expect(text()).not.toMatch(/sauvegarde/i);
  });

  it("sans adresse configurée : renvoie vers le club, aucun lien e-mail", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "");
    render(<AccountDeletionPage />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(text()).toContain("contacte directement ton club");
  });
});
