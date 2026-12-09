// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PrivacyPage, { metadata } from "./page";

const EMAIL = "contact@ball-manager.fr";

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", EMAIL));
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const text = () => document.body.textContent ?? "";

describe("/confidentialite", () => {
  it("lie la page de suppression, mentionne Android, ne dit plus « sans mot de passe »", () => {
    render(<PrivacyPage />);
    expect(screen.getByRole("link", { name: "Suppression de compte" }).getAttribute("href")).toBe("/suppression-compte");
    expect(text()).toContain("Android");
    expect(metadata.description).toContain("Android");
    expect(text()).not.toMatch(/sans mot de passe/i);
  });

  it("décrit les comptes, les mineurs, l'hébergement et les droits", () => {
    render(<PrivacyPage />);
    expect(text()).toContain("Tu peux créer un compte avec ton adresse e-mail et un mot de passe.");
    expect(text()).toContain("Sans preuve, la demande doit être validée par le club avant de donner accès ; le club peut aussi retirer un rattachement.");
    expect(text()).not.toContain("Le club peut vérifier et retirer un rattachement.");
    expect(text()).not.toContain("Les noms des joueurs apparaissent sur les pages publiques du club (équipes, matchs, statistiques)");
    expect(text()).not.toContain("Les autres familles voient le nom, le prénom, l'équipe et la photo.");
    expect(text()).not.toContain("prouvées par leur lien personnel");
    expect(text()).toContain("Base de données : Supabase (Union européenne – Irlande).");
    expect(text()).toContain("Site et API : Vercel (fonctions hébergées à Dublin).");
    expect(text()).toContain("Emails : Resend (prestataire basé aux États-Unis).");
    expect(text()).toContain("Ball Manager est édité par Rida Messaoudene.");
    expect(text()).toContain("Tu peux aussi adresser une réclamation à la CNIL (cnil.fr).");
    expect(screen.getByRole("link", { name: EMAIL }).getAttribute("href")).toBe(`mailto:${EMAIL}`);
  });

  it("décrit l'affichage réduit des pages publiques pour les visiteurs non connectés", () => {
    render(<PrivacyPage />);
    expect(text()).toContain("un visiteur sans compte voit les joueurs sous la forme « prénom + initiale du nom », sans photo.");
    expect(text()).toContain("Il ne peut pas ouvrir la fiche d'un mineur.");
    expect(text()).toContain("ne sont pas indexées par les moteurs de recherche");
    expect(text()).toContain("voient les noms complets, les équipes et les photos.");
    expect(text()).toContain("décembre 2026");
  });
});
