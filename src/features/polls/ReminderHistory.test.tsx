// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { PollResultsDto } from "@/lib/api/polls";
import { ReminderHistory } from "./ReminderHistory";

afterEach(cleanup);

type History = NonNullable<PollResultsDto["reminders"]["history"]>;
const entry = (over: Partial<History[number]>): History[number] => ({ id: "r1", at: "2027-01-08T17:02:00.000Z", automatic: false, by: { kind: "user", firstName: "Rida" }, count: 13, message: null, recipients: 13, answeredSince: 4, ...over });
const quota = (history: History, used = history.length) => ({ used, max: 3, nextAllowedAt: null, history });
const view = (history: History, over: { autoRemind?: boolean; open?: boolean } = {}) => render(<ReminderHistory reminders={quota(history)} autoRemind={over.autoRemind ?? false} open={over.open ?? true} timezone="Europe/Paris" />);

describe("historique des relances", () => {
  it("auteur, date, effectif, répondants depuis et message entre guillemets", () => {
    view([entry({ message: "Merci de répondre" })]);
    expect(screen.getByText("8 janv., 18:02 · Rida")).toBeTruthy();
    expect(screen.getByText("13 licenciés relancés, 4 ont répondu depuis")).toBeTruthy();
    expect(screen.getByText(/«.*Merci de répondre.*»/)).toBeTruthy();
  });

  it("sans prénom : la date seule ; automatique : « automatique »", () => {
    view([entry({ id: "a", by: { kind: "licencie", firstName: null } }), entry({ id: "b", at: "2027-01-09T09:00:00.000Z", automatic: true, by: null })]);
    expect(screen.getByText("8 janv., 18:02")).toBeTruthy();
    expect(screen.getByText("9 janv., 10:00 · automatique")).toBeTruthy();
  });

  it("la plus récente d'abord", () => {
    view([entry({ id: "old" }), entry({ id: "new", at: "2027-01-09T09:00:00.000Z", by: { kind: "user", firstName: "Zoé" } })]);
    const titles = screen.getAllByText(/ · /).map((n) => n.textContent);
    expect(titles[0]).toContain("Zoé");
  });

  it("relance automatique prévue : ouvert, autoRemind et quota non atteint seulement", () => {
    view([], { autoRemind: true });
    expect(screen.getByText("48 h avant la clôture · automatique")).toBeTruthy();
    cleanup();
    view([], { autoRemind: true, open: false });
    expect(screen.queryByText("48 h avant la clôture · automatique")).toBeNull();
    cleanup();
    render(<ReminderHistory reminders={quota([], 3)} autoRemind open timezone="Europe/Paris" />);
    expect(screen.queryByText("48 h avant la clôture · automatique")).toBeNull();
  });
});
