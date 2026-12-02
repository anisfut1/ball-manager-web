// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Sheet } from "./Sheet";

afterEach(() => {
  cleanup();
  document.body.style.overflow = "";
});

/** Reproduit l'usage réel : `onClose` en ligne, donc recréé à chaque rendu. */
function Harness({ onClosed }: { onClosed?: (label: string) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  return (
    <>
      <button onClick={() => setOpen(true)}>Ouvrir</button>
      <Sheet open={open} onClose={() => { onClosed?.(text); setOpen(false); }} title="Feuille">
        <input aria-label="Saisie" value={text} onChange={(e) => setText(e.target.value)} />
      </Sheet>
    </>
  );
}

function openSheet() {
  const opener = screen.getByRole("button", { name: "Ouvrir" });
  opener.focus();
  fireEvent.click(opener);
  return opener;
}

describe("Sheet — focus", () => {
  it("garde le focus dans le champ pendant la saisie malgré un onClose recréé à chaque rendu", () => {
    render(<Harness />);
    openSheet();
    const input = screen.getByLabelText<HTMLInputElement>("Saisie");
    input.focus();
    for (const value of ["B", "Ba", "Bal", "Ball"]) {
      fireEvent.change(input, { target: { value } });
      expect(document.activeElement).toBe(input);
    }
    expect(input.value).toBe("Ball");
  });

  it("déplace le focus dans le panneau une seule fois, à l'ouverture", () => {
    render(<Harness />);
    openSheet();
    const panel = screen.getByRole("dialog").querySelector<HTMLElement>("[tabindex='-1']:not(button)");
    expect(document.activeElement).toBe(panel);
  });

  it("rend le focus au bouton d'ouverture à la fermeture", () => {
    render(<Harness />);
    const opener = openSheet();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("Échap appelle la dernière version de onClose, pas celle de l'ouverture", () => {
    const onClosed = vi.fn();
    render(<Harness onClosed={onClosed} />);
    openSheet();
    fireEvent.change(screen.getByLabelText("Saisie"), { target: { value: "abc" } });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(onClosed).toHaveBeenCalledWith("abc");
  });

  it("bloque le défilement du fond à l'ouverture et le restaure à la fermeture", () => {
    document.body.style.overflow = "auto";
    render(<Harness />);
    openSheet();
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.change(screen.getByLabelText("Saisie"), { target: { value: "x" } });
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.body.style.overflow).toBe("auto");
  });

  it("piège Tab : du dernier élément focalisable on revient au premier", () => {
    render(<Harness />);
    openSheet();
    const close = screen.getAllByRole("button", { name: "Fermer" }).find((b) => b.getAttribute("tabindex") !== "-1");
    const input = screen.getByLabelText("Saisie");
    input.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(close);
  });
});
