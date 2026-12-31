// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ActionCenterDto } from "@/lib/api/teamLife";
import { ActionCenter } from "@/features/team-life/ActionCenter";

afterEach(cleanup);

type Poll = Extract<ActionCenterDto["actions"][number], { type: "CLUB_POLL" }>;
const answered = { optionIds: ["o1"], textAnswer: null, updatedAt: "2099-01-01T10:00:00.000Z" };
const poll = (over: Partial<Poll["poll"]> = {}, people: Poll["people"] = [{ licencieId: "lina", firstName: "Lina", currentResponse: null, reminded: false, reminderMessage: null }, { licencieId: "adam", firstName: "Adam", currentResponse: null, reminded: false, reminderMessage: null }], open = true): Poll => ({
  type: "CLUB_POLL",
  open,
  poll: { id: "p1", scope: "club", title: null, question: "Quel jour pour le repas ?", details: null, answerType: "single", options: [{ id: "o1", label: "Vendredi" }], closesAt: "2099-12-20T19:00:00.000Z", teamName: null, ...over },
  people,
});
const dto = (...actions: ActionCenterDto["actions"]): ActionCenterDto => ({
  people: [
    { tokenIndex: 0, licencieId: "lina", firstName: "Lina", lastName: "M", team: null, playerTeams: [], coachTeams: [] },
    { tokenIndex: 1, licencieId: "adam", firstName: "Adam", lastName: "M", team: null, playerTeams: [], coachTeams: [] },
  ] as ActionCenterDto["people"],
  canAddRelative: false,
  invalidTokenIndexes: [],
  actions,
  upcoming: [], pollResults: [], matchConflicts: [],
});
const view = (data: ActionCenterDto) => render(<ActionCenter clubSlug="sete" timezone="Europe/Paris" data={data} tokens={["a", "b"]} failed={false} answers={{}} setAnswer={() => undefined} reload={() => undefined} />);

/** Les lignes elles-mêmes, pas le groupe qui les contient. */
const rows = () => screen.getAllByRole("listitem").filter((li) => !li.querySelector("li"));

describe("carte d'accueil CLUB_POLL", () => {
  it("titre sur la carte, question en dessous ; sans titre, la question n'est pas répétée", () => {
    view(dto(poll({ title: "Repas de Noël" })));
    expect(screen.getByText("Repas de Noël")).toBeTruthy();
    expect(screen.getAllByText("Quel jour pour le repas ?")).toHaveLength(1);
    cleanup();
    view(dto(poll({ title: null })));
    expect(screen.getAllByText("Quel jour pour le repas ?")).toHaveLength(1);
  });

  it("une carte pour deux personnes : « Pour Lina et Adam », à faire, lien vers l'écran de réponse", () => {
    view(dto(poll()));
    expect(screen.getAllByText("Quel jour pour le repas ?")).toHaveLength(1);
    expect(screen.getByText(/Pour Lina et Adam · Jusqu'au .* 20 déc\. à 20:00/)).toBeTruthy();
    expect(screen.getByText("Sondage du club")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Répondre/ }).getAttribute("href")).toBe("/public/sete/sondages/p1");
    expect(screen.queryByText("Fait")).toBeNull();
    expect(screen.queryByText("Tout est à jour")).toBeNull();
  });

  it("une personne a répondu, pas l'autre : toujours à faire", () => {
    view(dto(poll({}, [{ licencieId: "lina", firstName: "Lina", currentResponse: answered, reminded: false, reminderMessage: null }, { licencieId: "adam", firstName: "Adam", currentResponse: null, reminded: false, reminderMessage: null }])));
    expect(screen.queryByText("Fait")).toBeNull();
    expect(screen.getByRole("link", { name: /Répondre/ })).toBeTruthy();
  });

  it("tout le monde a répondu : une ligne « Déjà fait », « Modifier » rouvre la carte, rien d'autre à faire", () => {
    view(dto(poll({}, [{ licencieId: "lina", firstName: "Lina", currentResponse: answered, reminded: false, reminderMessage: null }, { licencieId: "adam", firstName: "Adam", currentResponse: answered, reminded: false, reminderMessage: null }])));
    expect(screen.getByRole("heading", { name: "Déjà fait" })).toBeTruthy();
    expect(screen.getByText("Réponse donnée")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Modifier : Sondage/ }));
    expect(screen.getByRole("link", { name: /Modifier ma réponse/ }).getAttribute("href")).toBe("/public/sete/sondages/p1");
    expect(screen.getByText("Tout est à jour")).toBeTruthy();
  });

  it("relancé : badge d'alerte « Le club attend ta réponse » ; équipe : nom de l'équipe et « Ton coach attend ta réponse »", () => {
    view(dto(poll({}, [{ licencieId: "lina", firstName: "Lina", currentResponse: null, reminded: true, reminderMessage: null }])));
    expect(screen.getByText("Le club attend ta réponse")).toBeTruthy();
    cleanup();
    view(dto(poll({ scope: "team", teamName: "U15 (F)" }, [{ licencieId: "lina", firstName: "Lina", currentResponse: null, reminded: true, reminderMessage: null }])));
    expect(screen.getByText("U15 (F)")).toBeTruthy();
    expect(screen.getByText("Ton coach attend ta réponse")).toBeTruthy();
    expect(screen.queryByText("Le club attend ta réponse")).toBeNull();
  });

  it("pas d'alerte si la personne relancée a déjà répondu", () => {
    view(dto(poll({}, [{ licencieId: "lina", firstName: "Lina", currentResponse: answered, reminded: true, reminderMessage: null }])));
    expect(screen.queryByText("Le club attend ta réponse")).toBeNull();
  });

  it("rangement : le sondage à faire passe avant le sondage fait", () => {
    const done = poll({ id: "p-done", question: "Déjà répondu ?" }, [{ licencieId: "lina", firstName: "Lina", currentResponse: answered, reminded: false, reminderMessage: null }]);
    view(dto(done, poll({ id: "p-todo", question: "À répondre ?" })));
    const items = rows();
    expect(within(items[0]!).getByText("À répondre ?")).toBeTruthy();
    expect(within(items[1]!).getByText("Sondage : Déjà répondu ?")).toBeTruthy();
  });

  it("sondage clos avant sa fin : badge « Clos », lecture seule, après le sondage à faire, jamais « Fait » ni d'alerte", () => {
    const closed = poll({ id: "p-closed", question: "Déjà clos ?" }, [{ licencieId: "lina", firstName: "Lina", currentResponse: null, reminded: true, reminderMessage: null }], false);
    view(dto(closed, poll({ id: "p-todo", question: "À répondre ?" })));
    const items = rows();
    expect(within(items[0]!).getByText("À répondre ?")).toBeTruthy();
    expect(within(items[1]!).getByText("Déjà clos ?")).toBeTruthy();
    expect(within(items[1]!).getByText("Clos")).toBeTruthy();
    expect(within(items[1]!).getByText(/Visible jusqu'au/)).toBeTruthy();
    expect(within(items[1]!).getByRole("link", { name: /Voir le sondage/ }).getAttribute("href")).toBe("/public/sete/sondages/p-closed");
    expect(within(items[1]!).queryByText("Fait")).toBeNull();
    expect(within(items[1]!).queryByText("Le club attend ta réponse")).toBeNull();
    expect(within(items[1]!).queryByRole("link", { name: /Répondre/ })).toBeNull();
  });

  it("seul un sondage clos : plus rien à faire, « Tout est à jour »", () => {
    view(dto(poll({}, [{ licencieId: "lina", firstName: "Lina", currentResponse: null, reminded: false, reminderMessage: null }], false)));
    expect(screen.getByText("Tout est à jour")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Voir le sondage/ })).toBeTruthy();
  });

  it("sondage ouvert : pas de badge « Clos »", () => {
    view(dto(poll()));
    expect(screen.queryByText("Clos")).toBeNull();
  });
});
