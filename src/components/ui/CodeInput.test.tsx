// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { CodeInput } from "./CodeInput";

afterEach(cleanup);
function Form() {
  const [code, setCode] = useState("");
  return <CodeInput aria-label="Code" value={code} onChange={setCode} />;
}
const cells = () => [...document.querySelectorAll("[data-code-cell]")].map((c) => c.textContent);

it("un seul champ, six cases ; un code collé avec des espaces passe, jamais plus de six chiffres", () => {
  render(<Form />);
  const input = screen.getByLabelText("Code") as HTMLInputElement;
  expect(input.autocomplete).toBe("one-time-code");
  fireEvent.change(input, { target: { value: "482 139 7" } });
  expect(input.value).toBe("482139");
  expect(cells()).toEqual(["4", "8", "2", "1", "3", "9"]);
  // Nouveau code collé derrière l'ancien : il le remplace.
  fireEvent.change(input, { target: { value: "482139650274" } });
  expect(input.value).toBe("650274");
  // Le curseur caché ne reste pas au milieu.
  input.setSelectionRange(2, 2);
  fireEvent.select(input);
  expect(input.selectionStart).toBe(6);
  fireEvent.change(input, { target: { value: "48a" } });
  expect(cells()).toEqual(["4", "8", "", "", "", ""]);
});
