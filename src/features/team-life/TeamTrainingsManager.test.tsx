// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { CoachBoardDto, CoachBoardEventDto, TrainingOccurrenceDetailDto, TrainingPeriodDto, TrainingOccurrenceDto, TrainingSeriesDto } from "@/lib/api/teamLife";
import { TeamTrainingsManager } from "./TeamTrainingsManager";
import type { TeamLifeClient } from "./team-life-client";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(window.location.search) }));

const NOW = new Date("2026-12-28T09:00:00.000Z"); // lundi
const TEAMS = [{ id: "t13", name: "U13 F" }, { id: "t15", name: "U15 M" }];
const location = { clubVenueId: null, label: "Gymnase Clavel", address: null };
const training = (id: string, startsAt: string, over: Partial<TrainingOccurrenceDto> = {}): TrainingOccurrenceDto => ({ id, seriesId: "s1", team: TEAMS[0]!, startsAt, endsAt: new Date(Date.parse(startsAt) + 5_400_000).toISOString(), location, status: "scheduled", cancelReason: null, isModified: false, counts: { present: 5, absent: 1, uncertain: 0, noResponse: 4, total: 10 }, canManage: true, attendance: null, ...over });
const series: TrainingSeriesDto[] = [{ id: "s1", teamId: "t13", weekday: 2, startTime: "18:00", endTime: "19:30", location, startsOn: "2026-09-01", endsOn: "2027-06-30", upcomingCount: 20 }];
const UPCOMING = [training("u1", "2026-12-29T17:00:00.000Z"), training("u2", "2027-01-01T17:00:00.000Z", { status: "cancelled" }), training("u3", "2027-01-05T17:00:00.000Z", { isModified: true })];
const PAST = ["2026-12-01", "2026-12-08", "2026-12-15", "2026-12-22"].map((d, i) => training(`p${i}`, `${d}T17:00:00.000Z`, { attendance: i === 3 ? { late: 0, absent: 0, recorded: false } : { late: 1, absent: 2, recorded: true } }));
const player = (id: string, firstName: string, response: "PRESENT" | "ABSENT" | null, attendance: "PRESENT" | "LATE" | "ABSENT" | null = null) => ({ licencie: { id, firstName, lastName: "Exemple", photoUrl: null }, response, respondedAt: null, attendance });
const detailOf = (t: TrainingOccurrenceDto): TrainingOccurrenceDetailDto => ({ training: t, roster: [player("lina", "Lina", "PRESENT"), player("camille", "Camille", "ABSENT"), player("noa", "Noa", null)], reminders: { used: 0, max: 3, nextAllowedAt: null, history: [] } });

const person = (id: string, firstName: string) => ({ id, firstName, lastName: "Exemple", photoUrl: null });
const boardEvent = (id: string, startsAt: string, over: Partial<CoachBoardEventDto> = {}): CoachBoardEventDto => ({ stage: "TRAINING", id, startsAt, endsAt: new Date(Date.parse(startsAt) + 5_400_000).toISOString(), opponent: null, isHome: null, location: "GYMNASE CLAVEL", players: [{ licencie: person("lina", "Lina"), answer: "YES" }, { licencie: person("camille", "Camille"), answer: "NO" }, { licencie: person("noa", "Noa"), answer: "NONE" }], ...over });
const BOARD: CoachBoardDto = {
  team: TEAMS[0]!,
  events: [boardEvent("u1", "2026-12-29T17:00:00.000Z"), boardEvent("m1", "2027-01-02T13:00:00.000Z", { stage: "MATCH_CONVOCATION", endsAt: null, opponent: "LUNEL", isHome: true })],
  history: {
    sessions: [{ id: "p1", startsAt: "2026-12-08T17:00:00.000Z", present: 2 }, { id: "p2", startsAt: "2026-12-15T17:00:00.000Z", present: 1 }],
    average: 1.5,
    players: [{ licencie: person("camille", "Camille"), marks: ["ABSENT", "ABSENT"], absent: 2 }, { licencie: person("lina", "Lina"), marks: ["LATE", "PRESENT"], absent: 0 }, { licencie: person("noa", "Noa"), marks: ["PRESENT", null], absent: 0 }],
  },
};
const PERIOD: TrainingPeriodDto = {
  from: "",
  to: "",
  teams: [
    { team: TEAMS[1]!, sessions: [{ id: "x1", startsAt: "2026-12-30T17:00:00.000Z", endsAt: "2026-12-30T18:30:00.000Z", responses: 0 }] },
    { team: TEAMS[0]!, sessions: [{ id: "u1", startsAt: "2026-12-29T17:00:00.000Z", endsAt: "2026-12-29T18:30:00.000Z", responses: 6 }, { id: "u3", startsAt: "2027-01-05T17:00:00.000Z", endsAt: "2027-01-05T18:30:00.000Z", responses: 0 }] },
    { team: { id: "t9", name: "U9 M" }, sessions: [] },
  ],
};

function makeClient(over: Partial<TeamLifeClient> = {}) {
  return {
    listSeries: vi.fn().mockResolvedValue({ series }),
    listTrainings: vi.fn((_team: string, period?: { from?: string }) => Promise.resolve({ trainings: Date.parse(period!.from!) < NOW.getTime() - 86_400_000 ? PAST : UPCOMING })),
    detail: vi.fn((id: string) => Promise.resolve(detailOf([...UPCOMING, ...PAST].find((t) => t.id === id)!))),
    coachBoard: vi.fn().mockResolvedValue(BOARD),
    previewPeriod: vi.fn().mockResolvedValue(PERIOD),
    cancelPeriod: vi.fn((body: { teamIds: string[] }) => Promise.resolve({ ...PERIOD, teams: PERIOD.teams.filter((t) => body.teamIds.includes(t.team.id)) })),
    markSheet: vi.fn((id: string) => Promise.resolve({ ...PAST.find((t) => t.id === id)!, attendance: { late: 0, absent: 1, recorded: true } })),
    remindTraining: vi.fn().mockResolvedValue({ reminded: 1, reminders: { used: 1, max: 3, nextAllowedAt: null, history: [] } }),
    restore: vi.fn((id: string) => Promise.resolve({ ...UPCOMING.find((t) => t.id === id)!, status: "scheduled" as const })),
    stopSeries: vi.fn().mockResolvedValue({ series: [] }),
    cancel: vi.fn((id: string, reason: string | null) => Promise.resolve({ ...UPCOMING.find((t) => t.id === id)!, status: "cancelled" as const, cancelReason: reason })),
    ...over,
  } as unknown as TeamLifeClient & Record<string, ReturnType<typeof vi.fn>>;
}
const NO_BOARD = { coachBoard: vi.fn().mockRejectedValue(new ApiError(403, "TEAM_MANAGER_REQUIRED", "Réservé.")) };
const show = (client = makeClient(), teams = TEAMS) => {
  render(<TeamTrainingsManager client={client} teams={teams} timezone="Europe/Paris" loadVenues={() => Promise.resolve([])} matchHref={(id) => `/matchs/${id}`} />);
  return client;
};
const region = async (name: string) => within(await screen.findByRole("region", { name }));
const open = (name: "À venir" | "Passés" | "Créneaux") => fireEvent.click(screen.getByRole("radio", { name }));
const opened = async (day: string) => {
  await screen.findByRole("heading", { level: 1, name: day });
  await screen.findByText("Camille Exemple");
  return within(document.body);
};
const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ");

beforeEach(() => {
  window.history.replaceState(null, "", "/entrainements");
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }));
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Relevé de la page Entraînements (plan 25), passé d'abord sur l'écran d'avant. */
describe("Entraînements : rien ne disparaît", () => {
  it("choix de l'équipe : le bouton de filtre dit laquelle, et recharge celle qu'on choisit", async () => {
    const client = show();
    fireEvent.click(screen.getByRole("button", { name: "Filtrer : U13 F" }));
    fireEvent.click(await screen.findByRole("button", { name: "U15 M" }));
    await waitFor(() => expect(client.listSeries).toHaveBeenCalledWith("t15"));
    expect(screen.getByRole("button", { name: "Filtrer : U15 M" })).toBeTruthy();
    expect(window.location.search).toBe("?equipe=t15");
  });

  it("créneaux : horaire, lieu, fin ; ajouter, modifier, arrêter après confirmation", async () => {
    const client = show();
    open("Créneaux");
    const s = await region("Créneaux de la semaine");
    expect(s.getByText("Mardi 18:00–19:30")).toBeTruthy();
    expect(s.getByText("Gymnase Clavel, jusqu'au 30 juin 2027")).toBeTruthy();
    expect(window.location.search).toBe("?vue=creneaux");
    expect(screen.getByRole("button", { name: "Ajouter un créneau" })).toBeTruthy();
    expect(s.getByRole("button", { name: "Modifier" })).toBeTruthy();
    fireEvent.click(s.getByRole("button", { name: "Arrêter" }));
    expect(client.stopSeries).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Arrêter le créneau" }));
    await waitFor(() => expect(client.stopSeries).toHaveBeenCalledWith("s1", "2026-12-28"));
  });

  it("aucun créneau : « Planifier les entraînements », aussi dans À venir quand rien n'est prévu", async () => {
    show(makeClient({ ...NO_BOARD, listSeries: vi.fn().mockResolvedValue({ series: [] }), listTrainings: vi.fn().mockResolvedValue({ trainings: [] }) }));
    expect(await screen.findByText("Aucun entraînement planifié")).toBeTruthy();
    open("Créneaux");
    expect(screen.getByRole("button", { name: "Planifier les entraînements" })).toBeTruthy();
    open("Passés");
    expect(screen.getByText("Aucune séance passée depuis 4 mois")).toBeTruthy();
  });

  it("séances passées : la plus récente d'abord, relevé et « À relever »", async () => {
    show();
    open("Passés");
    const rows = (await region("Séances passées")).getAllByRole("button");
    expect(text(rows[0])).toMatch(/Mardi 22 décembre.*18:00, présence non relevée.*À relever/);
    expect(text(rows[1])).toMatch(/Mardi 15 décembre.*18:00, 2 absents, 1 retard/);
  });

  it("la séance en tête n'est pas répétée dans la liste", async () => {
    show();
    await screen.findByRole("region", { name: "Prochains rendez-vous" });
    expect(text(screen.getByRole("region", { name: "Prochaines séances" }))).not.toMatch(/Demain/);
  });

  it("à venir : jour, heures, réponses, lieu, annulé, modifié", async () => {
    show(makeClient(NO_BOARD));
    const all = text(await screen.findByRole("region", { name: "Prochaines séances" }));
    expect(all).toMatch(/Demain.*18:00.*19:30.*5 présents, 1 absent, 4 sans réponse.*Gymnase Clavel/);
    expect(all).toMatch(/Vendredi 1 janvier.*Entraînement annulé.*Annulé.*Mardi 5 janvier.*Modifié/);
  });

  it("une séance : réponses, relance, annuler avec un motif, modifier", async () => {
    const client = show(makeClient(NO_BOARD));
    fireEvent.click((await region("Prochaines séances")).getAllByRole("button", { name: /5 présents/ })[0]!);
    const page = await opened("Mardi 29 décembre");
    // Qui relancer d'abord, puis les absents.
    expect(page.getAllByText(/ Exemple$/).map((e) => e.textContent)).toEqual(["Noa Exemple", "Camille Exemple", "Lina Exemple"]);
    expect(page.getByRole("button", { name: /Relancer/ })).toBeTruthy();
    fireEvent.click(page.getByRole("button", { name: "Modifier cette séance" }));
    const form = within(await screen.findByRole("dialog", { name: "Modifier cette séance" }));
    expect((form.getByLabelText("Début") as HTMLInputElement).value).toBe("18:00");
    fireEvent.click(form.getByRole("button", { name: "Retour" }));
    fireEvent.click(page.getByRole("button", { name: "Annuler la séance" }));
    const cancel = within(await screen.findByRole("dialog", { name: "Annuler la séance ?" }));
    fireEvent.change(cancel.getByRole("textbox"), { target: { value: "Gymnase fermé" } });
    expect(client.cancel).not.toHaveBeenCalled();
    fireEvent.click(cancel.getByRole("button", { name: "Annuler la séance" }));
    await waitFor(() => expect(client.cancel).toHaveBeenCalledWith("u1", "Gymnase fermé"));
    expect(await screen.findByText("Annulé, Gymnase fermé")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Rétablir la séance" })).toBeTruthy();
  });

  it("la séance ouverte est dans l'adresse ; le retour du navigateur ramène à la liste", async () => {
    show(makeClient(NO_BOARD));
    fireEvent.click((await region("Prochaines séances")).getAllByRole("button", { name: /5 présents/ })[0]!);
    await opened("Mardi 29 décembre");
    expect(window.location.search).toBe("?seance=u1");
    expect(screen.queryByRole("radio", { name: "Passés" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Entraînements" }));
    expect(await screen.findByRole("radio", { name: "Passés" })).toBeTruthy();
    expect(window.location.search).toBe("");
  });

  it("séance terminée : l'appel, mais ni modifier ni annuler ; séance en panne : réessayer", async () => {
    show();
    open("Passés");
    fireEvent.click((await region("Séances passées")).getAllByRole("button")[0]!);
    await opened("L'appel");
    expect(screen.queryByRole("button", { name: /Modifier|Annuler/ })).toBeNull();
    cleanup();
    window.history.replaceState(null, "", "/entrainements");
    show(makeClient({ ...NO_BOARD, detail: vi.fn().mockRejectedValueOnce(new Error("Service en panne.")).mockResolvedValue(detailOf(UPCOMING[0]!)) }));
    fireEvent.click((await region("Prochaines séances")).getAllByRole("button", { name: /5 présents/ })[0]!);
    fireEvent.click(await screen.findByRole("button", { name: "Réessayer" }));
    await opened("Mardi 29 décembre");
  });

  it("aucune équipe, panne : expliquées", async () => {
    show(makeClient(), []);
    expect(screen.getByText("Aucune équipe à gérer")).toBeTruthy();
    cleanup();
    show(makeClient({ listSeries: vi.fn().mockRejectedValue(new Error("Service en panne.")) }));
    expect(await screen.findByText("Entraînements indisponibles")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Réessayer" }).length).toBeGreaterThan(0);
  });
});

const next = () => region("Prochains rendez-vous");

describe("Prochain rendez-vous", () => {
  it("la prochaine séance : combien viennent, qui, qui relancer ; la relance s'ouvre, elle ne part pas", async () => {
    const client = show();
    const s = await next();
    expect(text(screen.getByRole("region", { name: "Prochains rendez-vous" }))).toMatch(/Prochaine séance.*Mardi 29 décembre, 18:00.*Gymnase Clavel, jusqu'à 19:30/);
    for (const [word, n] of [["présent", 1], ["absent", 1], ["incertain", 0], ["sans réponse", 1]] as const) expect(s.getByText(word).nextElementSibling?.textContent).toBe(String(n));
    expect(within(s.getByRole("list", { name: "présent" })).getByText("Lina")).toBeTruthy();
    expect(text(s.getByText("Absent").parentElement)).toBe("Absent : Camille");
    expect(text(s.getByText("Sans réponse").parentElement)).toBe("Sans réponse : Noa");
    // Le panneau s'ouvre sans quitter la liste ; rien n'est parti.
    fireEvent.click(s.getByRole("button", { name: "Relancer 1 famille" }));
    expect(await screen.findByRole("dialog", { name: "Relancer 1 famille" })).toBeTruthy();
    expect(client.remindTraining).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Envoyer la relance" }));
    await waitFor(() => expect(client.remindTraining).toHaveBeenCalledWith("u1", undefined));
    expect(await screen.findByText("Relance envoyée")).toBeTruthy();
  });

  it("les flèches montrent le match : confirmations, lien ; bornées aux deux bouts", async () => {
    show();
    const s = await next();
    const back = s.getByRole("button", { name: "Rendez-vous précédent" }) as HTMLButtonElement;
    expect(back.disabled).toBe(true);
    expect(s.getByText("1 sur 2")).toBeTruthy();
    fireEvent.click(s.getByRole("button", { name: "Rendez-vous suivant" }));
    expect(s.getByText("2 sur 2")).toBeTruthy();
    expect((s.getByRole("button", { name: "Rendez-vous suivant" }) as HTMLButtonElement).disabled).toBe(true);
    expect(s.getByText("Contre Lunel")).toBeTruthy();
    expect(s.getByText("confirmé")).toBeTruthy();
    expect(s.queryByText("incertain")).toBeNull();
    expect(s.getByText(/à domicile/)).toBeTruthy();
    expect(s.getByRole("link", { name: "Ouvrir le match" }).getAttribute("href")).toBe("/matchs/m1");
  });

  it("match avant toute demande, puis disponibilités", async () => {
    const at = "2027-01-02T13:00:00.000Z";
    show(makeClient({ coachBoard: vi.fn().mockResolvedValue({ ...BOARD, events: [boardEvent("a", at, { stage: "MATCH_NOT_ASKED", opponent: null, players: [] }), boardEvent("b", at, { stage: "MATCH_AVAILABILITY", opponent: "AGDE" })] }) }));
    const s = await next();
    expect(s.getByText("Disponibilités pas encore demandées")).toBeTruthy();
    expect(s.getByText("Adversaire à confirmer")).toBeTruthy();
    fireEvent.click(s.getByRole("button", { name: "Rendez-vous suivant" }));
    expect(s.getByText("disponible")).toBeTruthy();
  });

  it("équipe non gérée : rien ; panne : expliquée, le reste de la page s'affiche, réessayer ; rien de prévu : pas de carte", async () => {
    show(makeClient({ coachBoard: vi.fn().mockRejectedValue(new ApiError(403, "TEAM_MANAGER_REQUIRED", "Réservé.")) }));
    await region("Prochaines séances");
    expect(screen.queryByRole("region", { name: "Prochains rendez-vous" })).toBeNull();
    expect(screen.queryByText("Réponses indisponibles")).toBeNull();
    cleanup();
    show(makeClient({ coachBoard: vi.fn().mockRejectedValueOnce(new Error("panne")).mockResolvedValue(BOARD) }));
    expect(await screen.findByText("Réponses indisponibles")).toBeTruthy();
    await region("Prochaines séances");
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await next()).toBeTruthy();
    cleanup();
    show(makeClient({ coachBoard: vi.fn().mockResolvedValue({ ...BOARD, events: [] }) }));
    await region("Prochaines séances");
    expect(screen.queryByRole("region", { name: "Prochains rendez-vous" })).toBeNull();
  });
});

describe("Assiduité", () => {
  it("tableau lisible sans la couleur ; une date ouvre la séance", async () => {
    const client = show();
    open("Passés");
    const s = await region("Assiduité");
    expect(s.getByText("1,5")).toBeTruthy();
    expect(s.getByText("présents en moyenne, sur 3")).toBeTruthy();
    const rows = within(s.getByRole("table")).getAllByRole("row");
    expect(text(rows[1])).toMatch(/Camille.*absent.*absent.*2/);
    expect(text(rows[2])).toMatch(/Lina.*en retard.*présent/);
    expect(text(rows[3])).toMatch(/Noa.*présent.*non relevé/);
    fireEvent.click(s.getByRole("button", { name: /Ouvrir la séance du mardi 8 déc/ }));
    await waitFor(() => expect(client.detail).toHaveBeenCalledWith("p1"));
  });

  it("cinq séances d'abord, toutes à la demande ; rien de relevé : expliqué", async () => {
    const sessions = Array.from({ length: 8 }, (_, i) => ({ id: `h${i}`, startsAt: `2026-12-0${i + 1}T17:00:00.000Z`, present: i }));
    const players = [{ licencie: person("lina", "Lina"), marks: ["ABSENT", ...Array(7).fill("PRESENT")], absent: 1 }];
    show(makeClient({ coachBoard: vi.fn().mockResolvedValue({ ...BOARD, history: { sessions, average: 1, players } }) }));
    open("Passés");
    const s = await region("Assiduité");
    expect(s.getAllByRole("button", { name: /Ouvrir la séance/ })).toHaveLength(5);
    // Absences et moyenne : celles des séances montrées.
    expect(text(within(s.getByRole("table")).getAllByRole("row")[1])).toMatch(/0$/);
    expect(s.getByText("présents en moyenne, sur 1").previousElementSibling?.textContent).toBe("5");
    fireEvent.click(s.getByRole("button", { name: "Voir les 8 séances" }));
    expect(s.getAllByRole("button", { name: /Ouvrir la séance/ })).toHaveLength(8);
    expect(text(within(s.getByRole("table")).getAllByRole("row")[1])).toMatch(/1$/);
    cleanup();
    show(makeClient({ coachBoard: vi.fn().mockResolvedValue({ ...BOARD, events: [], history: { sessions: [], average: null, players: [] } }) }));
    open("Passés");
    expect((await region("Assiduité")).getByText(/une fois validées, donneront ce bilan/)).toBeTruthy();
  });
});

describe("Annuler une période", () => {
  const openSheet = async (client = makeClient()) => {
    show(client);
    fireEvent.click((await screen.findAllByRole("button", { name: "Annuler une période" }))[0]!);
    return { client, sheet: within(await screen.findByRole("dialog", { name: "Annuler une période" })) };
  };

  it("l'équipe affichée est cochée ; tout le club, puis on en décoche une ; motif et bouton exacts", async () => {
    const { client, sheet } = await openSheet();
    expect(await sheet.findByRole("button", { name: "Annuler 2 séances" })).toBeTruthy();
    expect((sheet.getByRole("checkbox", { name: /U13 F/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(sheet.getByRole("button", { name: "Tout cocher" }));
    // U9 M n'a aucune séance : cochée, elle ne compte pas.
    expect(sheet.getByRole("button", { name: "Annuler 3 séances de 2 équipes" })).toBeTruthy();
    fireEvent.click(sheet.getByRole("checkbox", { name: /U13 F/ }));
    fireEvent.change(sheet.getByRole("textbox", { name: /Motif/ }), { target: { value: " Vacances " } });
    fireEvent.click(sheet.getByRole("button", { name: "Annuler 1 séance" }));
    await waitFor(() => expect(client.cancelPeriod).toHaveBeenCalledWith({ from: "2026-12-28", to: "2027-01-10", teamIds: ["t15"], reason: "Vacances" }));
    expect(await screen.findByText("1 séance annulée.")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("une seule équipe gérée : les séances et leurs réponses", async () => {
    const { sheet } = await openSheet(makeClient({ previewPeriod: vi.fn().mockResolvedValue({ ...PERIOD, teams: [PERIOD.teams[1]!] }) }));
    expect(await sheet.findByText("2 séances seront annulées")).toBeTruthy();
    expect(sheet.getByText("6 réponses reçues")).toBeTruthy();
    expect(sheet.queryByRole("checkbox")).toBeNull();
  });

  it("changer une date : jamais le bouton de l'ancienne période ; dates à l'envers et période vide : bouton inactif", async () => {
    const pending = vi.fn().mockResolvedValueOnce(PERIOD).mockReturnValue(new Promise(() => undefined));
    const { sheet } = await openSheet(makeClient({ previewPeriod: pending }));
    await sheet.findByRole("button", { name: "Annuler 2 séances" });
    fireEvent.change(sheet.getByLabelText("Au (inclus)"), { target: { value: "2027-01-20" } });
    expect((sheet.getByRole("button", { name: "Aucune séance à annuler" }) as HTMLButtonElement).disabled).toBe(true);
    expect(pending).toHaveBeenLastCalledWith("2026-12-28", "2027-01-20");
    fireEvent.change(sheet.getByLabelText("Au (inclus)"), { target: { value: "2026-12-01" } });
    expect(sheet.getByText("La date de fin doit être après la date de début.")).toBeTruthy();
    expect(pending).toHaveBeenCalledTimes(2);
  });

  it("refus de l'API : expliqué, la feuille reste ouverte", async () => {
    const { sheet } = await openSheet(makeClient({ cancelPeriod: vi.fn().mockRejectedValue(new Error("Service en panne.")) }));
    fireEvent.click(await sheet.findByRole("button", { name: "Annuler 2 séances" }));
    expect(await sheet.findByText("Service en panne.")).toBeTruthy();
  });
});

describe("Relever les présences", () => {
  const openPast = async (client = makeClient()) => {
    show(client);
    open("Passés");
    fireEvent.click((await region("Séances passées")).getAllByRole("button")[0]!);
    return { client, sheet: await opened("L'appel") };
  };
  const pressed = (sheet: ReturnType<typeof within>, name: string) => within(sheet.getByRole("radiogroup", { name: `Présence de ${name}` })).getAllByRole("radio").find((b) => b.getAttribute("aria-checked") === "true")?.textContent;

  it("remplie d'après les réponses, rien n'est envoyé à l'ouverture ; « Valider » enregistre tout le monde", async () => {
    const { client, sheet } = await openPast();
    expect([pressed(sheet, "Lina"), pressed(sheet, "Camille"), pressed(sheet, "Noa")]).toEqual(["Présent·e", "Absent·e", "Présent·e"]);
    expect(sheet.getByText("2 présents, 1 absent")).toBeTruthy();
    expect(sheet.getByText("Avait dit absent·e")).toBeTruthy();
    expect(sheet.getByText("Réponses avant la séance : 5 présents, 1 absent, 4 sans réponse")).toBeTruthy();
    expect(client.markSheet).not.toHaveBeenCalled();
    fireEvent.click(sheet.getByRole("button", { name: "Valider les présences" }));
    await waitFor(() => expect(client.markSheet).toHaveBeenCalledWith("p3", [{ licencieId: "lina", status: "PRESENT" }, { licencieId: "camille", status: "ABSENT" }, { licencieId: "noa", status: "PRESENT" }]));
    expect(await sheet.findByText(/Présences enregistrées : 2 présents, 1 absent/)).toBeTruthy();
    expect(sheet.queryByRole("button", { name: "Valider les présences" })).toBeNull();
  });

  it("première correction : toute la feuille part ; la suivante : une seule ligne", async () => {
    const { client, sheet } = await openPast();
    const choose = (name: string, choice: string) => fireEvent.click(within(sheet.getByRole("radiogroup", { name: `Présence de ${name}` })).getByRole("radio", { name: choice }));
    choose("Noa", "Retard");
    await waitFor(() => expect(client.markSheet).toHaveBeenCalledTimes(1));
    choose("Lina", "Absent·e");
    await waitFor(() => expect(client.markSheet).toHaveBeenCalledTimes(2));
    expect(vi.mocked(client.markSheet).mock.calls[0]![1]).toEqual([{ licencieId: "lina", status: "PRESENT" }, { licencieId: "camille", status: "ABSENT" }, { licencieId: "noa", status: "LATE" }]);
    expect(vi.mocked(client.markSheet).mock.calls[1]![1]).toEqual([{ licencieId: "lina", status: "ABSENT" }]);
  });

  it("envoi raté : retour en arrière, toujours à valider", async () => {
    const { sheet } = await openPast(makeClient({ markSheet: vi.fn().mockRejectedValue(new Error("panne")) }));
    fireEvent.click(within(sheet.getByRole("radiogroup", { name: "Présence de Noa" })).getByRole("radio", { name: "Retard" }));
    expect(await sheet.findByText("La présence n'a pas pu être enregistrée. À réessayer.")).toBeTruthy();
    expect(pressed(sheet, "Noa")).toBe("Présent·e");
    expect(sheet.getByRole("button", { name: "Valider les présences" })).toBeTruthy();
  });

  it("déjà relevée : les valeurs du coach, jamais les réponses", async () => {
    const past = PAST[3]!;
    const { sheet } = await openPast(makeClient({ detail: vi.fn().mockResolvedValue({ ...detailOf(past), roster: [player("camille", "Camille", "ABSENT", null), player("lina", "Lina", "PRESENT", "LATE")] }) }));
    expect([pressed(sheet, "Camille"), pressed(sheet, "Lina")]).toEqual(["Présent·e", "Retard"]);
    expect(sheet.queryByRole("button", { name: "Valider les présences" })).toBeNull();
  });
});

describe("Relevé des présences : ce qui est affiché est ce qui est enregistré", () => {
  const rollCall = async (markSheet: Mock<TeamLifeClient["markSheet"]>) => {
    window.history.replaceState(null, "", "/entrainements?vue=passes");
    const client = show(makeClient({ markSheet }));
    fireEvent.click((await region("Séances passées")).getAllByRole("button")[0]!);
    const page = await opened("L'appel");
    const choose = (name: string, choice: string) => fireEvent.click(within(page.getByRole("radiogroup", { name: `Présence de ${name}` })).getByRole("radio", { name: choice }));
    const shown = (name: string) => within(page.getByRole("radiogroup", { name: `Présence de ${name}` })).getByRole("radio", { checked: true }).textContent;
    return { client, choose, shown };
  };
  const saved = { ...PAST[3]!, attendance: { late: 0, absent: 1, recorded: true } };

  it("deux gestes de suite, le premier refusé : la feuille suivante ne porte pas la valeur refusée", async () => {
    let refuse = () => {};
    const markSheet = vi.fn<TeamLifeClient["markSheet"]>().mockReturnValueOnce(new Promise((_, reject) => (refuse = () => reject(new Error("réseau"))))).mockResolvedValue(saved);
    const { client, choose, shown } = await rollCall(markSheet);
    choose("Noa", "Absent·e");
    await waitFor(() => expect(client.markSheet).toHaveBeenCalledTimes(1));
    choose("Lina", "Retard");
    refuse();
    await waitFor(() => expect(client.markSheet).toHaveBeenCalledTimes(2));
    expect(markSheet.mock.calls[1]![1]).toEqual([{ licencieId: "lina", status: "LATE" }, { licencieId: "camille", status: "ABSENT" }, { licencieId: "noa", status: "PRESENT" }]);
    expect([shown("Noa"), shown("Lina")]).toEqual(["Présent·e", "Retard"]);
  });

  it("même joueur, Retard refusé puis Absent accepté : reste Absent", async () => {
    let refuse = () => {};
    const markSheet = vi.fn<TeamLifeClient["markSheet"]>().mockReturnValueOnce(new Promise((_, reject) => (refuse = () => reject(new Error("réseau"))))).mockResolvedValue(saved);
    const { choose, shown } = await rollCall(markSheet);
    choose("Noa", "Retard");
    choose("Noa", "Absent·e");
    refuse();
    await waitFor(() => expect(markSheet).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(/^Présences enregistrées/)).toBeTruthy();
    expect(shown("Noa")).toBe("Absent·e");
  });

  it("« Valider » : un seul envoi, l'attente se voit ; échec après avoir quitté la séance : dit dans la liste", async () => {
    let refuse = () => {};
    const markSheet = vi.fn<TeamLifeClient["markSheet"]>().mockReturnValue(new Promise((_, reject) => (refuse = () => reject(new Error("réseau")))));
    await rollCall(markSheet);
    fireEvent.click(screen.getByRole("button", { name: "Valider les présences" }));
    expect((screen.getByRole("button", { name: "Enregistrement…" }) as HTMLButtonElement).disabled).toBe(true);
    await waitFor(() => expect(markSheet).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: "Entraînements" }));
    await region("Séances passées");
    refuse();
    expect((await screen.findByRole("alert")).textContent).toMatch(/n'ont pas pu être enregistrées/);
  });
});

describe("Adresse et retour", () => {
  it("?vue= et ?equipe= à l'ouverture ; une équipe inconnue est ignorée", async () => {
    window.history.replaceState(null, "", "/entrainements?vue=passes&equipe=t15");
    const client = show();
    await region("Séances passées");
    expect(client.listSeries).toHaveBeenCalledWith("t15");
    cleanup();
    window.history.replaceState(null, "", "/entrainements?equipe=inconnue");
    expect(show().listSeries).toHaveBeenCalledWith("t13");
  });

  it("lien direct vers une séance : « Entraînements » montre la liste, sans quitter la page", async () => {
    window.history.replaceState(null, "", "/entrainements?seance=u1");
    show();
    await opened("Mardi 29 décembre");
    fireEvent.click(screen.getByRole("button", { name: "Entraînements" }));
    await region("Prochaines séances");
    expect(window.location.search).toBe("");
  });

  it("retour : la séance touchée reprend le focus, même celle de la carte du haut ; les flèches restent en place", async () => {
    show(makeClient({ coachBoard: vi.fn().mockResolvedValue({ ...BOARD, events: [BOARD.events[0]!, boardEvent("u3", "2027-01-05T17:00:00.000Z")] }) }));
    const s = await next();
    fireEvent.click(s.getByRole("button", { name: "Rendez-vous suivant" }));
    fireEvent.click(s.getByRole("button", { name: "Ouvrir la séance" }));
    await opened("Mardi 5 janvier");
    fireEvent.click(screen.getByRole("button", { name: "Entraînements" }));
    expect((await next()).getByText("2 sur 2")).toBeTruthy();
    await waitFor(() => expect((document.activeElement as HTMLElement).dataset.occurrence).toBe("u3"));
  });
});

describe("La carte du haut dit tout", () => {
  it("séance modifiée, demain ; « Annuler une période » reste là même sans rien de prévu", async () => {
    show(makeClient({ listTrainings: vi.fn().mockResolvedValue({ trainings: [training("u1", "2026-12-29T17:00:00.000Z", { isModified: true })] }) }));
    const s = await next();
    expect(s.getByText("Prochaine séance, demain")).toBeTruthy();
    expect(await s.findByText("Modifié")).toBeTruthy();
    cleanup();
    show(makeClient({ ...NO_BOARD, listSeries: vi.fn().mockResolvedValue({ series: [] }), listTrainings: vi.fn().mockResolvedValue({ trainings: [] }) }));
    await screen.findByText("Aucun entraînement planifié");
    expect(screen.getAllByRole("button", { name: "Annuler une période" }).length).toBeGreaterThan(1);
  });

  it("séance commencée : l'appel, pas la relance", async () => {
    show(makeClient({ coachBoard: vi.fn().mockResolvedValue({ ...BOARD, events: [boardEvent("u1", "2026-12-28T08:30:00.000Z")] }) }));
    const s = await next();
    expect(s.getByText("Séance en cours")).toBeTruthy();
    expect(s.getByRole("button", { name: "Faire l'appel" })).toBeTruthy();
    expect(s.queryByRole("button", { name: /Relancer/ })).toBeNull();
  });

  it("une seule équipe : son nom, sans menu", async () => {
    show(makeClient(), [TEAMS[0]!]);
    await next();
    expect(screen.getByText("U13 F")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Filtrer/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Ajouter un créneau" })).toBeTruthy();
  });
});

describe("Dans la ligne, sur ordinateur", () => {
  it("rétablir une séance annulée ; relance bloquée : la raison et le message à copier", async () => {
    const blocked = vi.fn((id: string) => Promise.resolve({ ...detailOf(UPCOMING.find((t) => t.id === id)!), reminders: { used: 3, max: 3, nextAllowedAt: null, history: [] } }));
    const client = show(makeClient({ ...NO_BOARD, detail: blocked }));
    fireEvent.click(await screen.findByRole("button", { name: "Rétablir la séance du vendredi 1 janvier" }));
    await waitFor(() => expect(client.restore).toHaveBeenCalledWith("u2"));
    expect(await screen.findByText("Séance rétablie.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Relancer pour la séance du mardi 29 décembre" }));
    expect(await screen.findByText(/Limite de 3 relances atteinte/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copier le message" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Envoyer la relance" })).toBeNull();
  });
});

describe("Séances précédentes", () => {
  it("cinq d'abord, dix de plus en un appui, puis le bouton disparaît", async () => {
    const many = Array.from({ length: 12 }, (_, i) => training(`q${i}`, `2026-12-${String(i + 10)}T17:00:00.000Z`, { attendance: { late: 0, absent: 0, recorded: true } }));
    show(makeClient({ listTrainings: vi.fn().mockResolvedValue({ trainings: many }) }));
    open("Passés");
    const s = await region("Séances passées");
    expect(s.getAllByRole("listitem")).toHaveLength(5);
    fireEvent.click(s.getByRole("button", { name: "Voir les séances précédentes" }));
    expect(s.getAllByRole("listitem")).toHaveLength(12);
    expect(s.queryByRole("button", { name: "Voir les séances précédentes" })).toBeNull();
    expect(s.getAllByText(/tout le monde présent/)).toHaveLength(12);
  });
});
