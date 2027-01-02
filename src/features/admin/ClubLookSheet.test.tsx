// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const update = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { clubs: { update } } }));

import { ClubLookSheet } from "./ClubLookSheet";

const onSaved = vi.fn();
const show = (look = { logoUrl: null as string | null, accentColor: null as string | null }) => render(<ClubLookSheet clubId="c" clubName="Club Démo" look={look} onClose={vi.fn()} onSaved={onSaved} />);
const save = () => screen.getByRole<HTMLButtonElement>("button", { name: "Enregistrer" });
const logo = () => screen.getByPlaceholderText("https://…");

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe("logo et couleur", () => {
  it("https accepté, http refusé : la protection du site n'affiche que des images https", async () => {
    show();
    expect(save().disabled).toBe(true);
    fireEvent.change(logo(), { target: { value: "http://exemple.test/logo.png" } });
    fireEvent.click(save());
    expect(await screen.findByText("L'adresse du logo doit commencer par https://.")).toBeTruthy();
    expect(update).not.toHaveBeenCalled();
    fireEvent.change(logo(), { target: { value: "https://exemple.test/logo.png" } });
    fireEvent.click(save());
    // La couleur n'a pas bougé : elle ne repart pas.
    await waitFor(() => expect(update).toHaveBeenCalledWith("c", { logoUrl: "https://exemple.test/logo.png" }));
    expect(onSaved).toHaveBeenCalledWith({ logoUrl: "https://exemple.test/logo.png", accentColor: null });
  });

  it("couleur : mauvais format refusé, retour à la couleur par défaut, même couleur en minuscules = rien à enregistrer", async () => {
    show({ logoUrl: null, accentColor: "#1D4ED8" });
    const field = () => screen.getByLabelText(/^Couleur du club/);
    fireEvent.change(field(), { target: { value: "#1d4ed8" } });
    expect(save().disabled).toBe(true);
    fireEvent.change(field(), { target: { value: "bleu" } });
    expect(screen.getByText("Format attendu, par exemple #1D4ED8.")).toBeTruthy();
    fireEvent.click(save());
    expect(update).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Par défaut" }));
    fireEvent.click(save());
    await waitFor(() => expect(update).toHaveBeenCalledWith("c", { accentColor: null }));
  });
});
