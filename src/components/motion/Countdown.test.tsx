// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Countdown } from "./Countdown";

beforeEach(() => vi.useFakeTimers({ now: new Date("2027-01-06T17:46:00.000Z"), toFake: ["Date"] }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("sur une ligne : ni secondes, ni « 0 j » ; plus rien une fois l'heure passée", () => {
  render(<Countdown inline to="2027-01-09T14:00:00.000Z" />);
  expect(screen.getByRole("timer").textContent).toBe("2 j 20 h 14 min");
  cleanup();
  render(<Countdown inline to="2027-01-06T20:00:00.000Z" />);
  expect(screen.getByRole("timer").textContent).toBe("2 h 14 min");
  cleanup();
  render(<Countdown inline to="2027-01-06T17:00:00.000Z" />);
  expect(screen.queryByRole("timer")).toBeNull();
});
