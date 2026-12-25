import { describe, expect, it } from "vitest";
import { reachSummary } from "./reach";

const p = (firstName: string, reachable: boolean | null, isCoach = false) => ({ licencie: { firstName }, reachable, isCoach });

describe("joueurs pas encore connectés", () => {
  it("les nomme jusqu'à cinq, puis les compte", () => {
    expect(reachSummary([p("Charlie", false), p("Lina", true)])).toEqual({ title: "1 joueur pas encore connecté", detail: "Charlie ne voit ni convocations ni sondages. Un administrateur du club peut lui envoyer un accès." });
    expect(reachSummary([p("Charlie", false), p("Robin", false), p("Sacha", false)])?.detail).toMatch(/^Charlie, Robin et Sacha ne voient/);
    const six = reachSummary(["a", "b", "c", "d", "e", "f"].map((n) => p(n, false)));
    expect(six?.title).toBe("6 joueurs pas encore connectés");
    expect(six?.detail).toMatch(/^Ils ne voient/);
  });

  it("tout le monde connecté ; un coach ne compte pas parmi les joueurs", () => {
    expect(reachSummary([p("Lina", true), p("Alix", false, true)])).toEqual({ title: "Tous les joueurs sont joignables", detail: null });
  });

  it("rien pour qui ne gère pas l'équipe, ni sans joueur", () => {
    expect(reachSummary([p("Lina", null)])).toBeNull();
    expect(reachSummary([p("Alix", true, true)])).toBeNull();
  });
});
