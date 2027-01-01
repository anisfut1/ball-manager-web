import { describe, expect, it } from "vitest";
import type { EmarqueTrackingMatchDto } from "@/lib/api/emarqueTracking";
import type { IntegrationStatusDto, SyncRunDto } from "@/lib/api/integrations";
import type { ServicesStatusDto } from "@/lib/api/servicesStatus";
import { connections, moment, runBadge, runText, since } from "./connections";

const NOW = "2027-01-05T12:00:00.000Z";
const SERVICES: ServicesStatusDto = {
  checkedAt: NOW,
  reminders: { state: "ok", lastAt: "2027-01-05T11:57:00.000Z", resumeOn: null },
  ffbb: { state: "ok", lastAt: "2027-01-05T11:20:00.000Z" },
  clubComputer: { state: "ok", lastAt: "2027-01-05T11:50:00.000Z", pending: 0 },
  emarque: { state: "ok", waiting: 0 },
};
const FBI = { configured: true, connected: true, username: "club", lastLoginAt: "2027-01-05T09:00:00.000Z", lastError: null, autoImportEmarque: true, activeJob: null };
const INTEGRATIONS = { ffbb: { enabled: true, lastSyncAt: "2027-01-05T11:20:00.000Z", lastSyncStatus: "success" }, fbi: FBI } as IntegrationStatusDto;
const match = (state: string) => ({ state, matchDatetime: null }) as EmarqueTrackingMatchDto;
type Input = Parameters<typeof connections>[0];
const rows = (over: Partial<Input> = {}) => connections({ integrations: INTEGRATIONS, services: SERVICES, tracking: [match("published"), match("published"), match("needs_review")], now: NOW, ...over });
const row = (key: string, over: Partial<Input> = {}) => rows(over).find((r) => r.key === key)!;

describe("connexions", () => {
  it("tout tourne : cinq services, aucune consigne", () => {
    expect(rows().map((r) => [r.title, r.badge?.label, r.detail, r.action])).toEqual([
      ["FFBB", "En marche", "Calendrier et classements, à jour il y a 40 min", null],
      ["FBI", "En marche", "Dernier accès il y a 3 h", null],
      ["Ordinateur du club", "En marche", "Dernières nouvelles il y a 10 min", null],
      ["Feuilles et statistiques", "En marche", "2 publiées, 1 à vérifier", null],
      ["Rappels", "En marche", "Dernier passage il y a 3 min", null],
    ]);
  });

  it("ordinateur éteint avec du travail : dit quoi faire ; sans travail, seulement « Sans nouvelles »", () => {
    const off = (state: "ok" | "warning", pending: number) => row("computer", { services: { ...SERVICES, clubComputer: { state, lastAt: "2027-01-05T06:00:00.000Z", pending } } });
    expect(off("warning", 4)).toMatchObject({ badge: { label: "À vérifier" }, detail: "Dernières nouvelles il y a 6 h, 4 demandes FBI en attente", action: expect.stringContaining("allumé") });
    expect(off("ok", 0)).toMatchObject({ badge: { label: "Sans nouvelles" }, action: null });
  });

  it("une pause n'est pas une alerte", () => {
    expect(row("reminders", { services: { ...SERVICES, reminders: { state: "paused", lastAt: null, resumeOn: "2027-01-10" } } })).toMatchObject({ badge: { label: "En pause" }, detail: "Reprise le dimanche 10 janvier", action: null });
  });

  it("FBI : pas connecté (sans ordinateur), en erreur, en cours ; FFBB désactivée", () => {
    const fbi = (over: object) => ({ integrations: { ...INTEGRATIONS, fbi: { ...FBI, ...over } } as IntegrationStatusDto });
    const without = { ...fbi({ configured: false, connected: false }), services: { ...SERVICES, clubComputer: { state: "off", lastAt: null, pending: 0 } } as ServicesStatusDto };
    expect(rows(without).map((r) => r.key)).toEqual(["ffbb", "fbi", "sheets", "reminders"]);
    expect(row("fbi", without).badge?.label).toBe("Pas connecté");
    expect(row("sheets", without).detail).toBe("Elles arrivent par FBI");
    expect(row("fbi", fbi({ connected: false }))).toMatchObject({ badge: { label: "En erreur", tone: "danger" }, action: expect.stringContaining("Ouvrez FBI") });
    expect(row("fbi", fbi({ connected: false, lastLoginAt: null }))).toMatchObject({ badge: { label: "Pas encore vérifié", tone: "neutral" }, action: null });
    expect(row("sheets", fbi({ autoImportEmarque: false })).badge?.label).toBe("Désactivé");
    expect(row("fbi", fbi({ activeJob: { type: "x", startedAt: NOW } })).detail).toBe("Une opération est en cours");
    expect(row("ffbb", { integrations: { ...INTEGRATIONS, ffbb: { ...INTEGRATIONS.ffbb, enabled: false } } }).badge?.label).toBe("Désactivé");
  });

  it("une lecture en panne : sa ligne le dit, jamais « En marche » ; les autres restent", () => {
    expect(rows({ services: null }).map((r) => r.badge?.label ?? null)).toEqual([null, "En marche", null, null, null]);
    expect(row("fbi", { integrations: null })).toMatchObject({ badge: null, detail: "État indisponible" });
    expect(row("sheets", { tracking: null }).detail).toBe("État indisponible");
    const failed = { ...INTEGRATIONS, ffbb: { ...INTEGRATIONS.ffbb, lastSyncStatus: "error" } } as IntegrationStatusDto;
    expect(row("ffbb", { services: null, integrations: failed }).detail).toBe("Calendrier et classements, dernière mise à jour inconnue");
  });

  it.each([
    ["2027-01-05T11:59:40.000Z", "à l'instant"],
    ["2027-01-05T11:01:00.000Z", "il y a 59 min"],
    ["2027-01-03T13:00:00.000Z", "il y a 47 h"],
    ["2027-01-03T12:00:00.000Z", "il y a 2 jours"],
  ])("%s : %s", (at, label) => expect(since(at, NOW)).toBe(label));

  it("dernières mises à jour : jour dans le fuseau du club, durée, résultat", () => {
    const run = (startedAt: string, finishedAt: string | null) => runText({ startedAt, finishedAt } as SyncRunDto, NOW, "Europe/Paris");
    expect(run("2027-01-05T08:04:00Z", "2027-01-05T08:04:38Z")).toBe("Aujourd'hui à 09:04, 38 secondes");
    expect(run("2027-01-04T22:30:00Z", "2027-01-04T22:32:00Z")).toBe("Hier à 23:30, 2 min");
    expect(run("2027-01-05T11:59:00Z", null)).toBe("Aujourd'hui à 12:59");
    expect(moment("2026-12-29T17:30:00Z", NOW, "Europe/Paris")).toBe("Mardi 29 décembre à 18:30");
    expect([runBadge("error").label, runBadge("partial").tone, runBadge("nouveau").label]).toEqual(["En erreur", "warning", "nouveau"]);
  });
});
