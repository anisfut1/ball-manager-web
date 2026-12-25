// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { CoachBoardDto, CoachBoardEventDto, TrainingOccurrenceDetailDto, TrainingPeriodDto, TrainingOccurrenceDto, TrainingSeriesDto } from "@/lib/api/teamLife";
import { TeamTrainingsManager } from "./TeamTrainingsManager";
import type { TeamLifeClient } from "./team-life-client";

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
    stopSeries: vi.fn().mockResolvedValue({ series: [] }),
    cancel: vi.fn((id: string, reason: string | null) => Promise.resolve({ ...UPCOMING.find((t) => t.id === id)!, status: "cancelled" as const, cancelReason: reason })),
    ...over,
  } as unknown as TeamLifeClient & Record<string, ReturnType<typeof vi.fn>>;
}
const show = (client = makeClient(), teams = TEAMS) => {
  render(<TeamTrainingsManager client={client} teams={teams} timezone="Europe/Paris" loadVenues={() => Promise.resolve([])} matchHref={(id) => `/matchs/${id}`} />);
  return client;
};
const section = (name: string | RegExp) => screen.getByRole("region", { name });

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Relevé de la page Entraînements (plan 25), passé d'abord sur l'écran d'avant. */
describe("Entraînements : rien ne disparaît", () => {
  it("choix de l'équipe : recharge l'équipe choisie", async () => {
    const client = show();
    await screen.findByRole("region", { name: "Créneaux de la semaine" });
    fireEvent.change(screen.getByRole("combobox", { name: "Équipe" }), { target: { value: "t15" } });
    await waitFor(() => expect(client.listSeries).toHaveBeenCalledWith("t15"));
  });

  it("créneaux : horaire, lieu, fin ; ajouter, modifier, arrêter après confirmation", async () => {
    const client = show();
    const s = within(await screen.findByRole("region", { name: "Créneaux de la semaine" }));
    expect(s.getByText("Mardi 18:00–19:30")).toBeTruthy();
    expect(s.getByText(/Gymnase Clavel · jusqu'au 30 juin 2027/)).toBeTruthy();
    expect(s.getByRole("button", { name: "Ajouter" })).toBeTruthy();
    expect(s.getByRole("button", { name: "Modifier" })).toBeTruthy();
    fireEvent.click(s.getByRole("button", { name: "Arrêter" }));
    fireEvent.click(await screen.findByRole("button", { name: "Arrêter le créneau" }));
    await waitFor(() => expect(client.stopSeries).toHaveBeenCalledWith("s1", "2026-12-28"));
  });

  it("aucun créneau : « Planifier les entraînements »", async () => {
    show(makeClient({ listSeries: vi.fn().mockResolvedValue({ series: [] }) }));
    expect(await screen.findByText("Aucun entraînement planifié")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Planifier les entraînements" })).toBeTruthy();
  });

  it("dernières séances : les deux plus récentes, relevé et « À relever »", async () => {
    show();
    const s = within(await screen.findByRole("region", { name: "Dernières séances" }));
    const rows = s.getAllByRole("button").filter((b) => /déc/.test(b.textContent ?? ""));
    expect(rows).toHaveLength(2);
    expect(rows[0]!.textContent).toMatch(/Mardi 22 déc.*Présence non relevée.*À relever/);
    expect(rows[1]!.textContent).toMatch(/Mardi 15 déc.*2 absents · 1 retard/);
  });

  it("prochaines séances : jour, heures, réponses, lieu, annulée, modifiée", async () => {
    show();
    const text = ((await screen.findByRole("region", { name: "Prochaines séances" })).textContent ?? "").replace(/\s+/g, " ");
    expect(text).toMatch(/Mardi 29 décembre.*18:00.*19:30.*5 présents · 1 absent · 4 sans réponse.*Gymnase Clavel/);
    expect(text).toMatch(/Vendredi 1 janvier.*Annulée.*Mardi 5 janvier.*Modifiée/);
  });

  it("une séance : réponses, relance, annuler avec un motif, modifier", async () => {
    const client = show();
    await screen.findByRole("region", { name: "Prochaines séances" });
    fireEvent.click(within(section("Prochaines séances")).getAllByRole("button", { name: /5 présents/ })[0]!);
    const sheet = within(await screen.findByRole("dialog", { name: /Entraînement mardi 29 déc/ }));
    for (const name of ["Lina Exemple", "Camille Exemple", "Noa Exemple"]) expect(await sheet.findByText(name)).toBeTruthy();
    expect(sheet.getByRole("button", { name: /Relancer/ })).toBeTruthy();
    expect(sheet.getByRole("button", { name: "Modifier cette séance" })).toBeTruthy();
    fireEvent.click(sheet.getByRole("button", { name: "Annuler la séance" }));
    fireEvent.change(sheet.getByRole("textbox"), { target: { value: "Gymnase fermé" } });
    fireEvent.click(sheet.getByRole("button", { name: "Annuler la séance" }));
    await waitFor(() => expect(client.cancel).toHaveBeenCalledWith("u1", "Gymnase fermé"));
  });

  it("aucune équipe, panne : expliquées", async () => {
    show(makeClient(), []);
    expect(screen.getByText("Aucune équipe à gérer")).toBeTruthy();
    cleanup();
    show(makeClient({ listSeries: vi.fn().mockRejectedValue(new Error("Service en panne.")) }));
    expect(await screen.findByText("Entraînements indisponibles")).toBeTruthy();
  });
});

const sliders = async () => within(await screen.findByRole("region", { name: "Les 7 prochains jours" }));
const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ");

/** Les copies du carrousel sans fin sont inertes : hors des lecteurs d'écran, donc hors des tests. */
const REAL = { ignore: "[data-copy] *" };

describe("Carrousel du coach", () => {
  it("prochaine séance d'abord : combien viennent, qui, qui relancer ; la relance s'ouvre, elle ne part pas", async () => {
    const client = show();
    const s = await sliders();
    const slide = s.getByRole("heading", { name: "Entraînement" }).closest(".surface-card, [class*=flex-col]")?.parentElement?.parentElement?.parentElement;
    expect(text(slide)).toMatch(/Prochain rendez-vous.*Entraînement.*Mardi 29 déc.*18:00–19:30.*Gymnase Clavel.*1.*joueur vient, sur 3.*Vient 1.*Lina.*Absent 1.*Camille.*Sans réponse 1.*Noa/);
    fireEvent.click(s.getByRole("button", { name: "Relancer le joueur sans réponse" }));
    expect(await screen.findByRole("dialog", { name: /Entraînement mardi 29 déc/ })).toBeTruthy();
    expect(client.detail).toHaveBeenCalledWith("u1");
  });

  it("le match : convocations confirmées, lien vers le match", async () => {
    show();
    const s = await sliders();
    expect(s.getByRole("heading", { name: "Contre Lunel" })).toBeTruthy();
    expect(s.getByText("convocation confirmée, sur 3", REAL)).toBeTruthy();
    expect(s.getByText(/Domicile/, REAL)).toBeTruthy();
    expect(s.getByRole("link", { name: "Ouvrir le match" }).getAttribute("href")).toBe("/matchs/m1");
  });

  it("match avant toute demande, puis disponibilités", async () => {
    const at = "2027-01-02T13:00:00.000Z";
    show(makeClient({ coachBoard: vi.fn().mockResolvedValue({ ...BOARD, events: [boardEvent("a", at, { stage: "MATCH_NOT_ASKED", opponent: null, players: [] }), boardEvent("b", at, { stage: "MATCH_AVAILABILITY", opponent: "AGDE" })] }) }));
    const s = await sliders();
    expect(s.getByText("Disponibilités pas encore demandées", REAL)).toBeTruthy();
    expect(s.getByRole("heading", { name: "Adversaire à confirmer" })).toBeTruthy();
    expect(s.getByText("joueur disponible, sur 3", REAL)).toBeTruthy();
  });

  it("dernières séances : grille lisible sans la couleur, une colonne ouvre la séance", async () => {
    const client = show();
    const s = await sliders();
    expect(s.getByText("joueurs en moyenne, sur 3", REAL)).toBeTruthy();
    expect(s.getByText("1,5", REAL)).toBeTruthy();
    const rows = within(s.getByRole("table")).getAllByRole("row");
    expect(text(rows[1])).toMatch(/Camille.*absent.*absent.*2/);
    expect(text(rows[2])).toMatch(/Lina.*en retard.*présent/);
    expect(text(rows[3])).toMatch(/Noa.*présent.*inconnu/);
    fireEvent.click(s.getByRole("button", { name: /Ouvrir la séance du mardi 8 déc/ }));
    await waitFor(() => expect(client.detail).toHaveBeenCalledWith("p1"));
  });

  it("flèches et clavier, sans fin dans les deux sens ; les copies sont invisibles aux lecteurs d'écran", async () => {
    show();
    const s = await sliders();
    expect(s.getByText("1 sur 3")).toBeTruthy();
    fireEvent.click(s.getByRole("button", { name: "Vue précédente" }));
    expect(s.getByText("3 sur 3")).toBeTruthy();
    fireEvent.click(s.getByRole("button", { name: "Vue suivante" }));
    fireEvent.keyDown(s.getByRole("button", { name: "Vue suivante" }), { key: "ArrowRight" });
    expect(s.getByText("2 sur 3")).toBeTruthy();
    expect(document.querySelectorAll("[data-copy]")).toHaveLength(3);
    expect(document.querySelectorAll("[data-copy][inert][aria-hidden=true]")).toHaveLength(3);
  });

  it("équipe non gérée : rien ; panne : expliquée, le reste de la page s'affiche, réessayer", async () => {
    show(makeClient({ coachBoard: vi.fn().mockRejectedValue(new ApiError(403, "TEAM_MANAGER_REQUIRED", "Réservé.")) }));
    await screen.findByRole("region", { name: "Prochaines séances" });
    expect(screen.queryByRole("button", { name: "Vue suivante" })).toBeNull();
    expect(screen.queryByText("Réponses indisponibles")).toBeNull();
    cleanup();
    show(makeClient({ coachBoard: vi.fn().mockRejectedValueOnce(new Error("panne")).mockResolvedValue(BOARD) }));
    expect(await screen.findByText("Réponses indisponibles")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Prochaines séances" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await sliders()).toBeTruthy();
  });

  it("vacances : « À venir » si le premier rendez-vous est loin ; plus rien de prévu : les présences seules", async () => {
    show(makeClient({ coachBoard: vi.fn().mockResolvedValue({ ...BOARD, events: [boardEvent("z", "2027-01-12T17:00:00.000Z")] }) }));
    expect(await screen.findByRole("region", { name: "À venir" })).toBeTruthy();
    cleanup();
    show(makeClient({ coachBoard: vi.fn().mockResolvedValue({ ...BOARD, events: [], history: { sessions: [], average: null, players: [] } }) }));
    const only = within(await screen.findByRole("region", { name: "Présences" }));
    expect(only.queryByRole("button")).toBeNull();
    expect(only.getByText(/une fois validées, donneront ce bilan/)).toBeTruthy();
  });
});

describe("Annuler une période", () => {
  const openSheet = async (client = makeClient()) => {
    show(client);
    fireEvent.click(await screen.findByRole("button", { name: "Annuler une période" }));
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
    fireEvent.click(within(await screen.findByRole("region", { name: "Dernières séances" })).getAllByRole("button")[0]!);
    const sheet = within(await screen.findByRole("dialog", { name: /Entraînement mardi 22 déc/ }));
    await sheet.findByText("Camille Exemple");
    return { client, sheet };
  };
  const pressed = (sheet: ReturnType<typeof within>, name: string) => within(sheet.getByRole("group", { name: `Présence de ${name}` })).getAllByRole("button").find((b) => b.getAttribute("aria-pressed") === "true")?.textContent;

  it("remplie d'après les réponses, rien n'est envoyé à l'ouverture ; « Valider » enregistre tout le monde", async () => {
    const { client, sheet } = await openPast();
    expect([pressed(sheet, "Lina"), pressed(sheet, "Camille"), pressed(sheet, "Noa")]).toEqual(["Présent·e", "Absent·e", "Présent·e"]);
    expect(sheet.getByText("2 présents, 1 absent")).toBeTruthy();
    expect(client.markSheet).not.toHaveBeenCalled();
    fireEvent.click(sheet.getByRole("button", { name: "Valider les présences" }));
    await waitFor(() => expect(client.markSheet).toHaveBeenCalledWith("p3", [{ licencieId: "lina", status: "PRESENT" }, { licencieId: "camille", status: "ABSENT" }, { licencieId: "noa", status: "PRESENT" }]));
    expect(await sheet.findByText(/Présences enregistrées : 2 présents, 1 absent/)).toBeTruthy();
    expect(sheet.queryByRole("button", { name: "Valider les présences" })).toBeNull();
  });

  it("première correction : toute la feuille part ; la suivante : une seule ligne", async () => {
    const { client, sheet } = await openPast();
    const choose = (name: string, choice: string) => fireEvent.click(within(sheet.getByRole("group", { name: `Présence de ${name}` })).getByRole("button", { name: choice }));
    choose("Noa", "Retard");
    choose("Lina", "Absent·e");
    await waitFor(() => expect(client.markSheet).toHaveBeenCalledTimes(2));
    expect(vi.mocked(client.markSheet).mock.calls[0]![1]).toEqual([{ licencieId: "lina", status: "PRESENT" }, { licencieId: "camille", status: "ABSENT" }, { licencieId: "noa", status: "LATE" }]);
    expect(vi.mocked(client.markSheet).mock.calls[1]![1]).toEqual([{ licencieId: "lina", status: "ABSENT" }]);
  });

  it("envoi raté : retour en arrière, toujours à valider", async () => {
    const { sheet } = await openPast(makeClient({ markSheet: vi.fn().mockRejectedValue(new Error("panne")) }));
    fireEvent.click(within(sheet.getByRole("group", { name: "Présence de Noa" })).getByRole("button", { name: "Retard" }));
    expect(await sheet.findByText("Impossible d'enregistrer la présence.")).toBeTruthy();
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

describe("Séances précédentes", () => {
  it("deux d'abord, le reste en un appui, puis le bouton disparaît", async () => {
    show();
    const s = within(await screen.findByRole("region", { name: "Dernières séances" }));
    fireEvent.click(s.getByRole("button", { name: "Voir les séances précédentes" }));
    expect(s.getAllByRole("button").map((b) => text(b).slice(0, 13))).toEqual(["Mardi 22 déc.", "Mardi 15 déc.", "Mardi 8 déc.1", "Mardi 1 déc.1"]);
  });
});
