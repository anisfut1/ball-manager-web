import { describe, expect, it } from "vitest";
import { ADMIN_SECTIONS } from "@/features/admin/admin-sections";
import { buildClubNav, buildMobilePrimary, isActive } from "./nav";

const hrefs = (roles: Parameters<typeof buildClubNav>[1]) => buildClubNav("demo", roles).flatMap((s) => s.items.map((i) => i.href));

describe("navigation — demandes de dérogation internes", () => {
  it("expose « Dérogations » aux coachs et au coordinateur, sans l'administration", () => {
    expect(hrefs(["coach"])).toContain("/c/demo/derogations");
    expect(hrefs(["correspondant_club"])).toContain("/c/demo/derogations");
    expect(hrefs(["coach"])).not.toContain("/c/demo/admin/derogations");
    expect(hrefs(["coach"])).not.toContain("/c/demo/admin/gymnases");
  });

  it("ne l'expose pas aux joueurs/parents", () => {
    expect(hrefs(["joueur"])).not.toContain("/c/demo/derogations");
  });

  it("club_admin : demandes internes dans le menu principal et la barre mobile", () => {
    const sections = buildClubNav("demo", ["club_admin"]);
    const all = sections.flatMap((s) => s.items);
    expect(all.find((i) => i.href === "/c/demo/derogations")?.label).toBe("Dérogations");
    expect(buildMobilePrimary(sections).map((i) => i.href)).toContain("/c/demo/derogations");
  });
});

describe("Vie d'équipe", () => {
  it("Planning pour tous, Entraînements pour admin et coach", () => {
    expect(hrefs(["joueur"])).toContain("/c/demo/planning");
    expect(hrefs(["joueur"])).not.toContain("/c/demo/entrainements");
    expect(hrefs(["coach"])).toContain("/c/demo/entrainements");
    expect(hrefs(["club_admin"])).toContain("/c/demo/entrainements");
  });

  it("Équipes (Lot 4) pour tous les membres", () => {
    expect(hrefs(["joueur"])).toContain("/c/demo/equipes");
    expect(hrefs(["coach"])).toContain("/c/demo/equipes");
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

  it("pose le compteur sur Suivi seulement, et pour le club_admin seulement", () => {
    const withBadge = (roles: Parameters<typeof buildClubNav>[1]) => buildClubNav("demo", roles, { suivi: "5" }).flatMap((s) => s.items).filter((i) => i.badge).map((i) => [i.label, i.badge]);
    expect(withBadge(["club_admin"])).toEqual([["Suivi", "5"]]);
    expect(withBadge(["coach", "correspondant_club", "responsable_tables"])).toEqual([]);
  });

  it("ne laisse qu'un seul « Équipes » dans toute la navigation", () => {
    expect(sections.flatMap((s) => s.items).filter((i) => i.label === "Équipes")).toHaveLength(1);
  });

  it.each(["admin/issues", "admin/derogations", "admin/sync", "admin/stats"])("Suivi est actif sur %s", (path) => {
    expect(isActive(`/c/demo/${path}`, entry("Suivi"))).toBe(true);
  });

  it.each(["admin/settings", "derogations"])("Suivi est inactif sur %s", (path) => {
    expect(isActive(`/c/demo/${path}`, entry("Suivi"))).toBe(false);
  });

  it.each(["admin/settings", "admin/teams", "admin/gymnases", "admin/integrations", "admin/integrations/fbi"])("Réglages est actif sur %s", (path) => {
    expect(isActive(`/c/demo/${path}`, entry("Réglages"))).toBe(true);
  });

  it.each(["admin/issues", "equipes"])("Réglages est inactif sur %s", (path) => {
    expect(isActive(`/c/demo/${path}`, entry("Réglages"))).toBe(false);
  });
});
