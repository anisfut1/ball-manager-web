import { describe, expect, it } from "vitest";
import { ADMIN_SECTIONS } from "@/features/admin/admin-sections";
import { clubSection } from "./club-sections";
import { buildClubNav, buildMobilePrimary, isActive } from "./nav";

const hrefs = (roles: Parameters<typeof buildClubNav>[1]) => buildClubNav("demo", roles).flatMap((s) => s.items.map((i) => i.href));

/** Pages qu'un rôle atteint en deux appuis au plus : l'entrée du menu, puis un onglet de sa section. */
const reachable = (roles: Parameters<typeof buildClubNav>[1]) =>
  [...hrefs(roles), ...(["matchs", "equipes"] as const).flatMap((s) => clubSection("demo", s, roles).tabs.map((t) => t.href))].map((h) => h.replace("/c/demo/", ""));

describe("menu de l'espace club (plan 27) : plus court, sans rien perdre", () => {
  const MEMBER = ["dashboard", "matchs", "resultats", "joueurs", "planning", "equipes"];
  it.each([
    ["joueur", MEMBER],
    ["parent", MEMBER],
    ["coach", [...MEMBER, "entrainements", "derogations"]],
    ["correspondant_club", [...MEMBER, "derogations", "sondages"]],
    ["responsable_tables", [...MEMBER, "tables"]],
    ["club_admin", [...MEMBER, "entrainements", "tables", "derogations", "sondages", "admin/issues", "admin/taches-coachs", "admin/settings"]],
  ] as const)("%s : atteint exactement les pages auxquelles il a droit", (role, pages) => {
    expect([...new Set(reachable([role]))].sort()).toEqual([...pages].sort());
  });

  it("entrées, dans l'ordre", () => {
    const labels = (role: "joueur" | "club_admin") => buildClubNav("demo", [role])[0]!.items.map((i) => i.label);
    expect(labels("joueur")).toEqual(["Accueil", "Matchs", "Équipes"]);
    expect(labels("club_admin")).toEqual(["Accueil", "Matchs", "Équipes", "Tables de marque", "Sondages"]);
  });

  it.each([
    ["matchs/m1", "Matchs"],
    ["resultats", "Matchs"],
    ["derogations/r1", "Matchs"],
    ["equipes/t1", "Équipes"],
    ["joueurs/l1", "Équipes"],
    ["entrainements", "Équipes"],
    ["planning", "Équipes"],
  ])("%s allume seulement %s", (path, label) => {
    const items = buildClubNav("demo", ["club_admin"]).flatMap((s) => s.items);
    expect(items.filter((i) => isActive(`/c/demo/${path}`, i)).map((i) => i.label)).toEqual([label]);
  });

  it("barre du bas : Accueil, Matchs, Équipes, Tables", () => {
    expect(buildMobilePrimary(buildClubNav("demo", ["club_admin"])).map((i) => i.label)).toEqual(["Accueil", "Matchs", "Équipes", "Tables de marque"]);
    expect(buildMobilePrimary(buildClubNav("demo", ["joueur"])).map((i) => i.label)).toEqual(["Accueil", "Matchs", "Équipes"]);
  });
});

describe("Administration — 3 entrées", () => {
  const sections = buildClubNav("demo", ["club_admin"]);
  const admin = sections.find((s) => s.label === "Administration")?.items ?? [];
  const entry = (label: string) => {
    const item = admin.find((i) => i.label === label);
    if (!item) throw new Error(`Entrée « ${label} » absente de la section Administration`);
    return item;
  };

  it("contient exactement Suivi, Tâches coachs et Réglages, dans cet ordre", () => {
    expect(admin.map((i) => [i.label, i.href])).toEqual([
      ["Suivi", "/c/demo/admin/issues"],
      ["Tâches coachs", "/c/demo/admin/taches-coachs"],
      ["Réglages", "/c/demo/admin/settings"],
    ]);
  });

  it.each(Object.values(ADMIN_SECTIONS))("$title : seule entrée active sur chacun de ses onglets", ({ title, tabs }) => {
    for (const tab of tabs) {
      const active = sections.flatMap((s) => s.items).filter((i) => isActive(`/c/demo/admin/${tab.segment}`, i));
      expect(active.map((i) => i.label), tab.label).toEqual([title]);
    }
  });

  it("pose un compteur sur Suivi et sur Réglages, et pour le club_admin seulement", () => {
    const withBadge = (roles: Parameters<typeof buildClubNav>[1]) => buildClubNav("demo", roles, { suivi: "5", settings: "1" }).flatMap((s) => s.items).filter((i) => i.badge).map((i) => [i.label, i.badge]);
    expect(withBadge(["club_admin"])).toEqual([["Suivi", "5"], ["Réglages", "1"]]);
    expect(withBadge(["coach", "correspondant_club", "responsable_tables"])).toEqual([]);
  });

  it("ne laisse qu'un seul « Équipes » dans toute la navigation", () => {
    expect(sections.flatMap((s) => s.items).filter((i) => i.label === "Équipes")).toHaveLength(1);
  });

  it.each(["admin/issues", "admin/derogations", "admin/feuilles"])("Suivi est actif sur %s", (path) => {
    expect(isActive(`/c/demo/${path}`, entry("Suivi"))).toBe(true);
  });

  it.each(["admin/settings", "derogations"])("Suivi est inactif sur %s", (path) => {
    expect(isActive(`/c/demo/${path}`, entry("Suivi"))).toBe(false);
  });

  it.each(["admin/settings", "admin/teams", "admin/gymnases", "admin/integrations", "admin/integrations/fbi", "admin/sync"])("Réglages est actif sur %s", (path) => {
    expect(isActive(`/c/demo/${path}`, entry("Réglages"))).toBe(true);
  });

  it.each(["admin/issues", "equipes"])("Réglages est inactif sur %s", (path) => {
    expect(isActive(`/c/demo/${path}`, entry("Réglages"))).toBe(false);
  });
});
