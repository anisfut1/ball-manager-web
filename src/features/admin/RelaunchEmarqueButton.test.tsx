// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";

const { relaunch } = vi.hoisted(() => ({ relaunch: vi.fn() }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { emarqueTracking: { relaunch } } }));

import { RelaunchEmarqueButton } from "./RelaunchEmarqueButton";

afterEach(cleanup);

it("confirme la relance sans promettre de délai court, et une seule fois", async () => {
  relaunch.mockResolvedValue({});
  render(<RelaunchEmarqueButton clubId="club-1" matchId="m1" title="U15 F contre Agde" />);
  fireEvent.click(screen.getByRole("button", { name: /^Relancer/ }));
  expect(await screen.findByText(/dans les prochaines heures/)).toBeTruthy();
  expect(relaunch).toHaveBeenCalledWith("club-1", "m1");
  expect((screen.getByRole("button", { name: /^Relancé,/ }) as HTMLButtonElement).disabled).toBe(true);
});

it("montre l'erreur de l'API et permet de réessayer", async () => {
  relaunch.mockRejectedValue(new ApiError(400, "BAD_REQUEST", "Match introuvable."));
  render(<RelaunchEmarqueButton clubId="club-1" matchId="m1" title="U15 F contre Agde" />);
  fireEvent.click(screen.getByRole("button", { name: /^Relancer/ }));
  expect(await screen.findByText("Match introuvable.")).toBeTruthy();
  // React affiche l'erreur dans un premier rendu, puis réactive le bouton à la fin de la transition : on attend ce second rendu.
  await waitFor(() => expect((screen.getByRole("button", { name: /^Relancer/ }) as HTMLButtonElement).disabled).toBe(false));
<<<<<<< HEAD
});

it("statistiques déjà publiées : demande avant de les relire", async () => {
  relaunch.mockReset().mockResolvedValue({});
  render(<RelaunchEmarqueButton clubId="club-1" matchId="m1" title="U15 F contre Agde" published />);
  fireEvent.click(screen.getByRole("button", { name: /^Relancer,/ }));
  const confirm = await screen.findByRole("button", { name: "Relancer la lecture" });
  expect(relaunch).not.toHaveBeenCalled();
  fireEvent.click(confirm);
  await waitFor(() => expect(relaunch).toHaveBeenCalledWith("club-1", "m1"));
=======
>>>>>>> 454185d3c01570ce25452d241ed7be2e2167ebb0
});
