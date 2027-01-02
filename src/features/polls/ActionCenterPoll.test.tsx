// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ActionCenterDto } from "@/lib/api/teamLife";
import { PollActionCard } from "./PollActionCard";

afterEach(cleanup);

type Poll = Extract<ActionCenterDto["actions"][number], { type: "CLUB_POLL" }>;
const answered = { optionIds: ["o1"], textAnswer: null, updatedAt: "2099-01-01T10:00:00.000Z" };
const poll = (over: Partial<Poll["poll"]> = {}, people: Poll["people"] = [{ licencieId: "lina", firstName: "Lina", currentResponse: null, reminded: false, reminderMessage: null }, { licencieId: "adam", firstName: "Adam", currentResponse: null, reminded: false, reminderMessage: null }], open = true): Poll => ({
  type: "CLUB_POLL",
  open,
  poll: { id: "p1", scope: "club", title: null, question: "Quel jour pour le repas ?", details: null, answerType: "single", options: [{ id: "o1", label: "Vendredi" }], closesAt: "2099-12-20T19:00:00.000Z", teamName: null, ...over },
  people,
});
const view = (action: Poll) => render(<PollActionCard action={action} timezone="Europe/Paris" href="/public/sete/sondages/p1" />);
const person = (licencieId: string, over: Partial<Poll["people"][number]> = {}): Poll["people"][number] => ({ licencieId, firstName: licencieId, currentResponse: null, reminded: false, reminderMessage: null, ...over });
const text = () => screen.getByRole("link").textContent;

describe("sondage sur l'accueil", () => {
  it("titre, question dessous, date de fin ; sans titre, la question n'est pas répétée", () => {
    view(poll({ title: "Repas de Noël" }));
    expect(text()).toBe("Sondage : Repas de NoëlQuel jour pour le repas ?À répondre avant le 20 décembre");
    expect(screen.getByRole("link").getAttribute("href")).toBe("/public/sete/sondages/p1");
    cleanup();
    view(poll());
    expect(text()).toBe("Sondage : Quel jour pour le repas ?À répondre avant le 20 décembre");
  });

  it("une personne sur deux a répondu : toujours à faire ; toutes : modifiable", () => {
    view(poll({}, [person("lina", { currentResponse: answered }), person("adam")]));
    expect(text()).toContain("À répondre avant");
    cleanup();
    view(poll({}, [person("lina", { currentResponse: answered, reminded: true })]));
    expect(text()).toContain("Réponse donnée, modifiable jusqu'au 20 décembre");
    expect(text()).not.toContain("attend ta réponse");
  });

  it("relancé : « Le club attend ta réponse » ; équipe : son nom et « Ton coach attend ta réponse »", () => {
    view(poll({}, [person("lina", { reminded: true })]));
    expect(text()).toContain("Le club attend ta réponse");
    cleanup();
    view(poll({ scope: "team", teamName: "U15 (F)" }, [person("lina", { reminded: true })]));
    expect(text()).toContain("Sondage U15 (F) : ");
    expect(text()).toContain("Ton coach attend ta réponse");
  });

  it("clos avant sa fin : lecture seule, jamais d'alerte", () => {
    view(poll({}, [person("lina", { reminded: true })], false));
    expect(text()).toContain("Clos, visible jusqu'au 20 décembre");
    expect(text()).not.toContain("attend ta réponse");
  });
});
