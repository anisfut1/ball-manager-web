// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { listMatch, U13 } from "@/features/public-home/home.fixtures";
import { TimelineRow } from "./HomeMatchesAgenda";

const club = { name: "Club Démo", logoUrl: null };
const row = (over: Parameters<typeof listMatch>[4]) => <TimelineRow match={listMatch("m", U13, "Agde", "2026-10-10T13:00:00Z", over)} href="/m" club={club} details />;

it("match reporté enregistré à 0 – 0 : « Reporté », sans la case d'un nul", () => {
  const { rerender } = render(row({ scoreHome: 0, scoreAway: 0, status: "postponed" }));
  expect(screen.getByText("Reporté")).toBeTruthy();
  expect(screen.queryByText("Nul")).toBeNull();
  rerender(row({ scoreHome: 40, scoreAway: 40, status: "played" }));
  expect(screen.getByText("Nul")).toBeTruthy();
});
