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
    expect(text()).toContain("Tu te connectes avec un compte : ton adresse e-mail et un mot de passe.");
    expect(text()).toContain("Sans preuve, la demande doit être validée par le club avant de donner accès ; le club peut aussi retirer un rattachement.");
    expect(text()).not.toContain("Le club peut vérifier et retirer un rattachement.");
    expect(text()).not.toContain("Les noms des joueurs apparaissent sur les pages publiques du club (équipes, matchs, statistiques)");
    expect(text()).not.toContain("Les autres familles voient le nom, le prénom, l'équipe et la photo.");
    expect(text()).not.toContain("prouvées par leur lien personnel");
    expect(text()).toContain("Base de données : Supabase (Union européenne – Irlande).");
    expect(text()).toContain("Site : Vercel (fonctions hébergées à Dublin).");
    expect(text()).toContain("API : Railway (Union européenne – Amsterdam).");
    expect(text()).toContain("Mises à jour de l'app : Expo");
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
    expect(text()).toContain("voient les noms complets et les équipes.");
    expect(text()).not.toContain("les équipes et les photos");
    expect(text()).toContain("décembre 2026");
  });

  it("décrit l'accès restreint aux photos : membres autorisés, mineurs, liens temporaires", () => {
    render(<PrivacyPage />);
    expect(text()).toContain("Les photos ne sont visibles que par les membres du club autorisés, jamais par un visiteur non connecté.");
    expect(text()).toContain("La photo d'un mineur, ou d'un licencié sans date de naissance, n'est visible que par son équipe, ses coachs, les admins du club et les comptes rattachés à sa fiche.");
    expect(text()).toContain("Les liens vers les photos sont temporaires.");
  });

  it("décrit les notifications sur iPhone et Android (Apple et Google)", () => {
    render(<PrivacyPage />);
    expect(text()).toContain("un identifiant de notification fourni par Apple (iPhone) ou par Google (Android).");
    expect(text()).toContain("Cet identifiant n'est créé qu'une fois connecté, et seulement si les notifications sont autorisées.");
    expect(text()).toContain("Les notifications sont facultatives, sur iPhone comme sur Android.");
    expect(text()).toContain("une autorisation t'est demandée une seule fois, après ta connexion.");
    expect(text()).toContain("Te déconnecter les arrête aussi sur ce téléphone, même sans réseau : l'arrêt est confirmé dès que le téléphone retrouve une connexion.");
    expect(text()).toContain("Notifications : Apple (Apple Push Notification service) sur iPhone, Google (Firebase Cloud Messaging) sur Android.");
    expect(text()).not.toContain("sur iPhone seulement");
    expect(text()).toContain("Mise à jour : décembre 2026");
  });
});
