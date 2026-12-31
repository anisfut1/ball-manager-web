// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TrainingOccurrenceDetailDto } from "@/lib/api/teamLife";
import { OccurrenceView } from "./OccurrenceView";
import type { TeamLifeClient } from "./team-life-client";

afterEach(cleanup);

const counts = { present: 3, absent: 1, uncertain: 0, noResponse: 2 };
const player = (id: string, firstName: string, response: "PRESENT" | null) => ({ licencie: { id, firstName, lastName: "X", photoUrl: null }, response, attendance: null });
function detail(over: { training?: Record<string, unknown>; roster?: ReturnType<typeof player>[]; reminders?: Partial<TrainingOccurrenceDetailDto["reminders"]> } = {}): TrainingOccurrenceDetailDto {
  return {
    training: {
      id: "t1", seriesId: null, team: { id: "u15", name: "U15 (F)" }, startsAt: "2099-10-14T17:00:00.000Z", endsAt: "2099-10-14T18:30:00.000Z",
      location: { clubVenueId: null, label: "Salle B", address: null }, status: "scheduled", cancelReason: null, isModified: false, counts, canManage: true, attendance: null, ...over.training,
    },
    roster: over.roster ?? [player("a", "Lina", null), player("b", "Emma", null), player("c", "Zoé", "PRESENT")],
    reminders: { used: 0, max: 3, nextAllowedAt: null, history: [], ...over.reminders },
  } as TrainingOccurrenceDetailDto;
}

function open(data: TrainingOccurrenceDetailDto) {
  const client = { detail: vi.fn().mockResolvedValue(data), remindTraining: vi.fn().mockResolvedValue({ reminded: 2, reminders: { used: 1, max: 3, nextAllowedAt: "2099-10-14T00:00:00.000Z", history: [{ id: "r", at: "2099-10-01T10:00:00.000Z", automatic: false, by: { kind: "licencie", firstName: "Sam" }, count: 2, message: "Merci" }] } }) } as unknown as TeamLifeClient;
  render(<OccurrenceView occurrenceId="t1" onClose={vi.fn()} client={client} venues={[]} timezone="Europe/Paris" onChanged={vi.fn()} onFailure={vi.fn()} />);
  return client;
}

describe("Fiche séance — relance des sans réponse", () => {
  it("coach, séance à venir avec des sans-réponse : le bloc nomme les absents de réponse", async () => {
    open(detail());
    expect(await screen.findByRole("button", { name: "Relancer (2)" })).toBeTruthy();
    expect(screen.getByText("2 sans réponse").parentElement!.textContent).toBe("2 sans réponse : Lina, Emma");
  });

  it("la relance appelle remindTraining avec le message, puis affiche « Relance 2 sur 3 » et l'historique", async () => {
    const client = open(detail());
    fireEvent.click(await screen.findByText("Ajouter un message"));
    fireEvent.change(screen.getByLabelText("Message (facultatif)"), { target: { value: "Merci" } });
    fireEvent.click(screen.getByRole("button", { name: "Relancer (2)" }));
    await waitFor(() => expect(client.remindTraining).toHaveBeenCalledWith("t1", "Merci"));
    expect(await screen.findByText("Relance 2 sur 3")).toBeTruthy();
    expect(screen.getByText("Voir les relances")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Prochaine relance le/ })).toBeTruthy();
  });

  it.each([
    ["séance annulée", { training: { status: "cancelled" as const } }],
    ["séance commencée", { training: { startsAt: "2000-01-01T17:00:00.000Z", endsAt: "2099-01-01T18:30:00.000Z" } }],
    ["pas coach ni admin (canManage faux)", { training: { canManage: false } }],
    ["plus personne sans réponse", { training: { counts: { ...counts, noResponse: 0 } } }],
  ])("absent : %s", async (_label, over) => {
    const client = open(detail(over));
    await waitFor(() => expect(client.detail).toHaveBeenCalled());
    await screen.findByText("Salle B");
    expect(screen.queryByRole("button", { name: /^Relancer/ })).toBeNull();
  });
});

describe("Fiche séance — quota de relances à l'ouverture", () => {
  const history = [{ id: "r", at: "2099-10-01T10:00:00.000Z", automatic: false, by: { kind: "licencie" as const, firstName: "Sam" }, count: 2, message: null }];

  it("séance déjà relancée deux fois : « Relance 3 sur 3 » dès l'ouverture", async () => {
    open(detail({ reminders: { used: 2, history } }));
    expect(await screen.findByText("Relance 3 sur 3")).toBeTruthy();
    expect(screen.getByText("Voir les relances")).toBeTruthy();
  });

  it("prochaine relance dans le futur : bouton désactivé avec la date", async () => {
    open(detail({ reminders: { used: 1, nextAllowedAt: "2099-10-12T08:00:00.000Z", history } }));
    const button = await screen.findByRole("button", { name: /^Prochaine relance le/ });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it("trois relances utilisées : « Limite de 3 relances atteinte »", async () => {
    open(detail({ reminders: { used: 3, history } }));
    const button = await screen.findByRole("button", { name: "Limite de 3 relances atteinte" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });
});
