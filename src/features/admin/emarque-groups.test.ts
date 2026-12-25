import { describe, expect, it } from "vitest";
import { EMARQUE_STATUS } from "@/features/matches/detail/labels";
import { countEmarqueGroups, EMARQUE_GROUPS } from "./emarque-groups";

describe("statuts e-Marque regroupés", () => {
  it("chaque statut connu est dans un seul groupe, sauf « Non concerné »", () => {
    const grouped = EMARQUE_GROUPS.flatMap((g) => [...g.statuses] as string[]);
    expect([...grouped, "not_applicable"].sort()).toEqual(Object.keys(EMARQUE_STATUS).sort());
  });

  it("compte par groupe", () => {
    expect(countEmarqueGroups(["imported", "imported", "pending", "parsing", "error", "needs_review", "not_available", "not_applicable"])).toEqual({ imported: 2, waiting: 2, toCheck: 2, missing: 1 });
  });
});
