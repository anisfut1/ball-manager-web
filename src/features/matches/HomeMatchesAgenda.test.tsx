// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { listMatch, U13 } from "@/features/public-home/home.fixtures";
import { TimelineRow } from "./HomeMatchesAgenda";

afterEach(cleanup);

const club = { name: "Club Démo", logoUrl: null };
const row = (over: Parameters<typeof listMatch>[4]) => <TimelineRow match={listMatch("m", U13, "Agde", "2026-10-10T13:00:00Z", over)} href="/m" club={club} details />;

it("match reporté enregistré à 0 – 0 : « Reporté », sans la case d'un nul", () => {
  const { rerender } = render(row({ scoreHome: 0, scoreAway: 0, status: "postponed" }));
  expect(screen.getByText("Reporté")).toBeTruthy();
  expect(screen.queryByText("Nul")).toBeNull();
  rerender(row({ scoreHome: 40, scoreAway: 40, status: "played" }));
  expect(screen.getByText("Nul")).toBeTruthy();
});

it("score : le club qui reçoit à gauche, même à l'extérieur ; toujours un chevron", () => {
  const { container } = render(row({ isHome: false, scoreHome: 41, scoreAway: 58, status: "played" }));
  expect(screen.getByText("41 à 58")).toBeTruthy();
  expect(container.querySelector("a")!.getAttribute("aria-label")).toContain("victoire 41 à 58");
  expect(container.querySelector(".row-chevron")).toBeTruthy();
});
