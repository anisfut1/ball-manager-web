// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { FormSheet } from "./FormSheet";

afterEach(cleanup);
const onClose = vi.fn();
const show = (props: Partial<Parameters<typeof FormSheet>[0]> = {}) => render(<FormSheet title="Réglage" dirty onSave={vi.fn()} onClose={onClose} {...props}>champ</FormSheet>);
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("FormSheet", () => {
  it("quitter un changement demande ; sans changement, non", async () => {
    onClose.mockReset();
    show();
    click("Annuler");
    const question = await screen.findByRole("alertdialog", { name: "Quitter sans enregistrer ?" });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(within(question).getByRole("button", { name: "Quitter" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    cleanup();
    show({ dirty: false });
    click("Annuler");
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("un problème de saisie n'envoie rien ; un refus de l'API s'affiche ; un seul envoi à la fois", async () => {
    const onSave = vi.fn().mockRejectedValue(new ApiError(400, "X", "Refusé par l'API."));
    const { rerender } = show({ onSave, problem: () => "Il manque le nom." });
    click("Enregistrer");
    expect((await screen.findByRole("alert")).textContent).toContain("Il manque le nom.");
    expect(onSave).not.toHaveBeenCalled();
    rerender(<FormSheet title="Réglage" dirty onSave={onSave} onClose={onClose}>champ</FormSheet>);
    click("Enregistrer");
    click("Enregistrer");
    expect(await screen.findByText("Refusé par l'API.")).toBeTruthy();
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("création sans réponse : dit de vérifier avant de recommencer", async () => {
    show({ create: true, dirty: false, submitLabel: "Ajouter", onSave: () => Promise.reject(new Error("réseau")) });
    click("Ajouter");
    expect(await screen.findByText(/Vérifiez la page avant de recommencer/)).toBeTruthy();
  });
});
