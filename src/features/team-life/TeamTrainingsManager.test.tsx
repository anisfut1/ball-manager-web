// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrainingOccurrenceDetailDto, TrainingOccurrenceDto, TrainingSeriesDto } from "@/lib/api/teamLife";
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

function makeClient(over: Partial<TeamLifeClient> = {}) {
  return {
    listSeries: vi.fn().mockResolvedValue({ series }),
    listTrainings: vi.fn((_team: string, period?: { from?: string }) => Promise.resolve({ trainings: Date.parse(period!.from!) < NOW.getTime() - 86_400_000 ? PAST : UPCOMING })),
    detail: vi.fn((id: string) => Promise.resolve(detailOf([...UPCOMING, ...PAST].find((t) => t.id === id)!))),
    stopSeries: vi.fn().mockResolvedValue({ series: [] }),
    cancel: vi.fn((id: string, reason: string | null) => Promise.resolve({ ...UPCOMING.find((t) => t.id === id)!, status: "cancelled" as const, cancelReason: reason })),
    ...over,
  } as unknown as TeamLifeClient & Record<string, ReturnType<typeof vi.fn>>;
}
const show = (client = makeClient(), teams = TEAMS) => {
  render(<TeamTrainingsManager client={client} teams={teams} timezone="Europe/Paris" loadVenues={() => Promise.resolve([])} />);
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
