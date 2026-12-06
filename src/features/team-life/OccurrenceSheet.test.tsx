// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TrainingOccurrenceDetailDto } from "@/lib/api/teamLife";
import { OccurrenceSheet } from "./OccurrenceSheet";
import type { TeamLifeClient } from "./team-life-client";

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
};

describe("Fiche séance — lieu", () => {
  it("Échap avec le menu ouvert ferme le menu, pas la fiche ; un second Échap ferme la fiche", async () => {
    const onClose = vi.fn();
    const client = { detail: vi.fn().mockResolvedValue(detail) } as unknown as TeamLifeClient;
    render(<OccurrenceSheet occurrenceId="t1" onClose={onClose} client={client} venues={[]} timezone="Europe/Paris" onChanged={vi.fn()} />);

    const trigger = await screen.findByRole("button", { name: "Itinéraire vers Salle B" });
    fireEvent.click(trigger);
    expect(screen.getByRole("menu")).toBeTruthy();

    fireEvent.keyDown(screen.getAllByRole("menuitem")[0], { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(trigger, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
