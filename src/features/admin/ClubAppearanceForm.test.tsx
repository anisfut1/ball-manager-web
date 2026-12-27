// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClubAppearanceForm } from "./ClubAppearanceForm";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
afterEach(cleanup);

describe("adresse du logo", () => {
  it("https accepté, http refusé : la protection du site n'affiche que des images https", () => {
    render(<ClubAppearanceForm clubId="c" clubName="Club Démo" logoUrl={null} accentColor={null} />);
    const field = screen.getByPlaceholderText("https://…");
    const invalid = () => screen.queryByText("Adresse invalide (doit commencer par https://).");
    fireEvent.change(field, { target: { value: "https://exemple.test/logo.png" } });
    expect(invalid()).toBeNull();
    fireEvent.change(field, { target: { value: "http://exemple.test/logo.png" } });
    expect(invalid()).toBeTruthy();
    expect((screen.getByRole("button", { name: /Enregistrer/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});
