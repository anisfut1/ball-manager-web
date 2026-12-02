// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Sheet } from "./Sheet";

afterEach(cleanup);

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

  it("Échap appelle la dernière version de onClose, pas celle de l'ouverture", () => {
    const onClosed = vi.fn();
    render(<Harness onClosed={onClosed} />);
    openSheet();
    fireEvent.change(screen.getByLabelText("Saisie"), { target: { value: "abc" } });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(onClosed).toHaveBeenCalledWith("abc");
  });
});
