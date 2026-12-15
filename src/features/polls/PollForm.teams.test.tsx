// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PollForm, type PollFormClient } from "./PollForm";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }) }));
afterEach(cleanup);

const client: PollFormClient = { audiencePreview: vi.fn().mockResolvedValue({ targeted: 0, reachable: 0, unreachable: 0 }), create: vi.fn(), update: vi.fn(), send: vi.fn() };
const view = (teams: { id: string; name: string; reachable?: number }[]) => {
  render(<PollForm client={client} clubSlug="demo" timezone="Europe/Paris" categories={[]} groups={[]} teams={teams} />);
  fireEvent.click(screen.getByRole("radio", { name: "Certaines équipes" }));
};

describe("choix « Équipes » du formulaire", () => {
  it("seulement les équipes données, avec « N joignables » à côté du nom", () => {
    view([{ id: "a", name: "U15 1 (F)", reachable: 12 }, { id: "b", name: "Seniors 1 (M)", reachable: 1 }]);
    const group = within(screen.getByRole("group", { name: "Équipes" }));
    expect(group.getAllByRole("checkbox")).toHaveLength(2);
    expect(group.getByRole("checkbox", { name: /U15 1 \(F\)\s*12 joignables/ })).toBeTruthy();
    expect(group.getByRole("checkbox", { name: /Seniors 1 \(M\)\s*1 joignable$/ })).toBeTruthy();
    expect(group.queryByText(/3x3/)).toBeNull();
  });

  it("aucune équipe avec des licenciés : message", () => {
    view([]);
    expect(screen.getByText("Aucune équipe n'a de licencié actif pour l'instant.")).toBeTruthy();
  });
});
