import { describe, expect, it } from "vitest";
import * as f from "@/features/public-home/home.fixtures";
import { actionKey, actionStatus, forPerson, todoCount } from "./action-status";

const sent = { stage: "CONVOCATION_SENT" as const, availabilityCounts: null, laundryAssigned: true, tables: { filled: 3, total: 3 } };
const counts = { convoked: 9, confirmed: 9, declined: 0, pending: 0 };

describe("« À faire » ou « fait » : une seule règle (plan 21)", () => {
  it("match du coach : fait seulement quand tout est réglé", () => {
    expect(actionStatus(f.coachMatchAction({ ...sent, convocationCounts: counts }))).toBe("done");
    expect(actionStatus(f.coachMatchAction({ ...sent, tables: null, convocationCounts: counts }))).toBe("done");
    for (const over of [{ convocationCounts: { ...counts, pending: 2 } }, { convocationCounts: { ...counts, declined: 1 } }, { convocationCounts: counts, matchChanged: true }, { convocationCounts: counts, tables: { filled: 2, total: 3 } }, { convocationCounts: counts, laundryAssigned: false }, { stage: "ASK_AVAILABILITY" as const }]) {
      expect(actionStatus(f.coachMatchAction({ ...sent, ...over }))).toBe("todo");
    }
  });

  it("à lire seulement : sondage clos, convocation d'un match annulé, réponses à l'entraînement", () => {
    expect(actionStatus(f.pollAction({ open: false }))).toBe("info");
    expect(actionStatus(f.convocationAction({ matchClosed: true }))).toBe("info");
    expect(actionStatus(f.coachTrainingAction())).toBe("info");
  });

  it("une réponse donnée sur place compte tout de suite, son annulation aussi", () => {
    const a = f.trainingAction();
    expect(actionStatus(a)).toBe("todo");
    expect(actionStatus(a, { [actionKey(a)]: "PRESENT" })).toBe("done");
    expect(actionStatus(a, { [actionKey(a)]: null })).toBe("todo");
    const l = f.laundryAction();
    expect(actionStatus(l, { [actionKey(l)]: "SEEN" })).toBe("done");
  });

  it("deux coachs d'une même équipe sur l'appareil : chacun voit le match, même si l'API n'en cite qu'un", () => {
    const second = { ...f.ALIX, licencieId: "l9", firstName: "Sacha", tokenIndex: 1, coachTeams: [f.U13] };
    const data = f.centerOf({ people: [f.ALIX, second], actions: [f.coachMatchAction(), f.coachMatchAction({ match: f.lifeMatch("m9", f.U15, "Lunel") })] });
    expect(todoCount(data, "l1")).toBe(2);
    expect(todoCount(data, "l9")).toBe(1);
  });

  it("personne inconnue de l'API : rien n'est caché", () => {
    const data = f.centerOf({ actions: [f.trainingAction()] });
    expect(forPerson(data, "inconnu")).toBe(data);
  });
});
