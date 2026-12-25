import { describe, expect, it } from "vitest";
import type { MatchListItemDto } from "@/lib/api/matches";
import { groupByVenue } from "./venue-groups";

const at = (venueLabel: string | null, id = String(venueLabel)) => ({ id, venueLabel }) as MatchListItemDto;
const labels = (...venues: (string | null)[]) => groupByVenue(venues.map((v, i) => at(v, String(i)))).map((g) => [g.label, g.matches.length]);

describe("matchs par gymnase réel", () => {
  it("le nom écrit par la FFBB, le plus utilisé d'abord, « Autre salle » seulement sans salle connue", () => {
    expect(labels("SALLE THOMAS BARONCHELLI", "GYMNASE MAURICE CLAVEL", null, "GYMNASE MAURICE CLAVEL")).toEqual([["Gymnase Maurice Clavel", 2], ["Salle Thomas Baronchelli", 1], ["Autre salle", 1]]);
  });

  it("deux écritures d'un même gymnase restent ensemble", () => {
    expect(labels("Gymnase Maurice-Clavel", "GYMNASE CLAVEL", "GYMNASE MAURICE CLAVEL")).toHaveLength(1);
    expect(labels("COMPLEXE SPORTIF DU LIDO", "GYMNASE DU LIDO", "Complexe sportif du Lidó")).toHaveLength(1);
  });

  it("deux gymnases réels ne sont jamais confondus", () => {
    expect(labels("SALLE MOULIN", "SALLE MOULIN 2")).toHaveLength(2);
    expect(labels("SALLE MOULIN A", "SALLE MOULIN B")).toHaveLength(2);
    expect(labels("PALAIS DES SPORTS", "COMPLEXE SPORTIF")).toHaveLength(2);
    expect(labels("GYMNASE JEAN", "GYMNASE JEAN MOULIN", "GYMNASE JEAN JAURES")).toHaveLength(3);
  });

  it("aucun match perdu", () => {
    const venues = ["A1", "GYMNASE CLAVEL", "GYMNASE MAURICE CLAVEL", null, "", "PALAIS DES SPORTS"];
    expect(labels(...venues).reduce((n, [, c]) => n + Number(c), 0)).toBe(venues.length);
  });
});
