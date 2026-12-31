// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TrainingOccurrenceDetailDto } from "@/lib/api/teamLife";
import { OccurrenceView } from "./OccurrenceView";
import type { TeamLifeClient } from "./team-life-client";
import { expectValidHtmlNesting, expectValidHtmlNestingWithMenus } from "@/features/directions/expect-valid-html-nesting";

afterEach(cleanup);

const detail: TrainingOccurrenceDetailDto = {
  training: {
    id: "t1",
    seriesId: null,
    team: { id: "u15", name: "U15 (F)" },
    startsAt: "2099-10-14T17:00:00.000Z",
    endsAt: "2099-10-14T18:30:00.000Z",
    location: { clubVenueId: null, label: "Salle B", address: "3 rue X, Agde" },
    status: "scheduled",
    cancelReason: null,
    isModified: false,
    counts: null,
    canManage: true,
    attendance: null,
  },
  roster: [],
  reminders: { used: 0, max: 3, nextAllowedAt: null, history: [] },
};

function renderSheet(data: TrainingOccurrenceDetailDto) {
  const client = { detail: vi.fn().mockResolvedValue(data) } as unknown as TeamLifeClient;
  render(<OccurrenceView occurrenceId="t1" onClose={vi.fn()} client={client} venues={[]} timezone="Europe/Paris" onChanged={vi.fn()} onFailure={vi.fn()} />);
}

describe("Fiche séance — lieu", () => {
  it("avec adresse : une seule épingle, dans le bouton d'itinéraire", async () => {
    renderSheet(detail);
    const button = await screen.findByRole("button", { name: "Itinéraire vers Salle B" });
    expect(button.querySelectorAll("svg.lucide-map-pin")).toHaveLength(1);
    expect(document.querySelectorAll("svg.lucide-map-pin")).toHaveLength(1);
  });

  it("HTML valide : menu fermé puis ouvert", async () => {
    renderSheet(detail);
    await screen.findByRole("button", { name: "Itinéraire vers Salle B" });
    expectValidHtmlNestingWithMenus(document.body, 1);
  });

  it("sans adresse : une seule épingle, aucun bouton d'itinéraire", async () => {
    renderSheet({ ...detail, training: { ...detail.training, location: { clubVenueId: null, label: "Salle B", address: null } } });
    expect(await screen.findByText("Salle B")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Itinéraire/ })).toBeNull();
    expectValidHtmlNesting(document.body);
    expect(document.querySelectorAll("svg.lucide-map-pin")).toHaveLength(1);
  });

  it("Échap avec le menu ouvert ferme le menu, pas la séance ; « Entraînements » ramène à la liste", async () => {
    const onClose = vi.fn();
    const client = { detail: vi.fn().mockResolvedValue(detail) } as unknown as TeamLifeClient;
    render(<OccurrenceView occurrenceId="t1" onClose={onClose} client={client} venues={[]} timezone="Europe/Paris" onChanged={vi.fn()} onFailure={vi.fn()} />);

    const trigger = await screen.findByRole("button", { name: "Itinéraire vers Salle B" });
    fireEvent.click(trigger);
    expect(screen.getByRole("menu")).toBeTruthy();

    fireEvent.keyDown(screen.getAllByRole("menuitem")[0], { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Entraînements" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
