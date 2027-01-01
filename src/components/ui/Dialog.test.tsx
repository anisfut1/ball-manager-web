// @vitest-environment jsdom
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ConfirmDialog } from "./Dialog";

afterEach(cleanup);

/** Le fond cliquable porte aussi le libellé « Annuler » : on vise le vrai bouton (focalisable). */
const cancelButton = () => screen.getAllByRole("button", { name: "Annuler" }).find((b) => b.getAttribute("tabindex") !== "-1")!;

describe("ConfirmDialog — focus", () => {
  it("ne ré-exécute pas la gestion du focus quand onCancel est recréé à chaque rendu", () => {
    function Harness() {
      const [count, setCount] = useState(0);
      return (
        <>
          <button onClick={() => setCount(count + 1)}>Rendre</button>
          <ConfirmDialog open confirmLabel="Confirmer" title="Supprimer ?" onConfirm={() => undefined} onCancel={() => undefined} />
          <output>{count}</output>
        </>
      );
    }
    render(<Harness />);
    const cancel = cancelButton();
    expect(document.activeElement).toBe(cancel);
    const confirm = screen.getByRole("button", { name: "Confirmer" });
    confirm.focus();
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Rendre" })); });
    expect(document.activeElement).toBe(confirm);
  });

});
