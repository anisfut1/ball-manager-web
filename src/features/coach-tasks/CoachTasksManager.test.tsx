// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CoachTaskListDto } from "@/lib/api/coachTasks";
import type { CoachTasksClient } from "./client";
import { CoachTasksManager } from "./CoachTasksManager";

afterEach(cleanup);

const initial: CoachTaskListDto = {
  week: "2026-11-30",
  coaches: [{ id: "11111111-1111-4111-8111-111111111111", firstName: "Ada", lastName: "Lovelace" }],
  tasks: [],
};

function makeClient(): CoachTasksClient {
  return {
    list: vi.fn().mockResolvedValue(initial),
    create: vi.fn().mockResolvedValue("22222222-2222-4222-8222-222222222222"),
    update: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined),
    history: vi.fn().mockResolvedValue([]),
  };
}

function openCreateSheet() {
  render(<CoachTasksManager client={makeClient()} playersHref={null} initial={initial} timeZone="Europe/Paris" />);
  // Deux boutons « Nouvelle tâche » (barre d'outils + état vide) : le premier suffit.
  fireEvent.click(screen.getAllByRole("button", { name: "Nouvelle tâche" })[0]);
  return screen.getByRole("dialog", { name: "Nouvelle tâche" });
}

describe("CoachTasksManager — saisie dans la feuille « Nouvelle tâche »", () => {
  it("garde le focus dans « Tâche » à chaque caractère saisi", () => {
    const dialog = openCreateSheet();
    const title = within(dialog).getByLabelText<HTMLInputElement>(/Tâche/);
    title.focus();
    let typed = "";
    for (const char of "Saisir les présences") {
      typed += char;
      fireEvent.change(title, { target: { value: typed } });
      expect(document.activeElement).toBe(title);
    }
    expect(title.value).toBe("Saisir les présences");
  });

});
