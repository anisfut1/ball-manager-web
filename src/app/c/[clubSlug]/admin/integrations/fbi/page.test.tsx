// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn(), status: vi.fn() }));
vi.mock("@/lib/tenancy/club-context", () => ({ requireClubAdminContext: async () => ({ id: "c1", name: "Club Démo", timezone: "Europe/Paris" }) }));
vi.mock("@/lib/api/server", () => ({ api: { integrations: { get: api.get }, services: { status: api.status } } }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: {} }));
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));
vi.mock("next/navigation", async (original) => ({ ...(await original<object>()), useRouter: () => ({ refresh: vi.fn() }) }));

const { default: FbiPage } = await import("./page");
const FBI = { configured: true, connected: true, username: "club-demo", lastLoginAt: null, lastError: null, autoImportEmarque: true, activeJob: null };
const show = async (fbi: object = {}) => {
  api.get.mockResolvedValue({ ffbb: { enabled: true, lastSyncAt: null, lastSyncStatus: null }, fbi: { ...FBI, ...fbi } });
  render(await FbiPage({ params: Promise.resolve({ clubSlug: "demo" }) }));
};

beforeEach(() => {
  const ok = { state: "ok", lastAt: new Date().toISOString(), pending: 0, waiting: 0, resumeOn: null };
  api.status.mockResolvedValue({ reminders: ok, ffbb: ok, clubComputer: ok, emarque: ok });
});
afterEach(cleanup);

it("tout va bien : les actions, les licences et les identifiants ; l'ordinateur n'apparaît pas", async () => {
  await show();
  expect(screen.getByText("En marche")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Comparer, Calendrier" })).toBeTruthy();
  expect(screen.getByRole("link", { name: /^Licences/ }).getAttribute("href")).toBe("/c/demo/joueurs");
  expect(screen.getByText("club-demo, mot de passe enregistré")).toBeTruthy();
  expect(screen.queryByText("Ordinateur du club")).toBeNull();
});

it("opération en cours, erreur, lecture des feuilles désactivée", async () => {
  await show({ connected: false, lastError: "Identifiants refusés, à vérifier dans Intégrations.", autoImportEmarque: false, activeJob: { type: "import_licences", startedAt: new Date().toISOString() } });
  expect(screen.getByText("En erreur")).toBeTruthy();
  expect(screen.getByText(/Identifiants refusés, à vérifier ci-dessous/)).toBeTruthy();
  expect(screen.getByText("Mise à jour des licences en cours")).toBeTruthy();
  expect(screen.getByText(/recherche automatique est désactivée/)).toBeTruthy();
});

it("identifiants juste enregistrés : pas encore vérifié, aucune erreur annoncée", async () => {
  await show({ connected: false });
  expect(screen.getByText("Pas encore vérifié")).toBeTruthy();
  expect(screen.queryByText(/ne fonctionne plus/)).toBeNull();
});

it("jamais connecté : facultatif, et un seul bouton", async () => {
  await show({ configured: false, connected: false, username: null });
  expect(screen.getByText("Facultatif")).toBeTruthy();
  expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["Connecter FBI"]);
});

it("lecture en panne : la page le dit et propose de réessayer", async () => {
  api.get.mockRejectedValue(new Error("500"));
  render(await FbiPage({ params: Promise.resolve({ clubSlug: "demo" }) }));
  expect(screen.getByText("État de FBI indisponible")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Réessayer" })).toBeTruthy();
});
