// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ChoiceSegments } from "./ChoiceSegments";

afterEach(cleanup);
const items = [{ value: "a", label: "Présent·e" }, { value: "b", label: "Retard" }, { value: "c", label: "Absent·e" }] as const;
function Form() {
  const [value, setValue] = useState<"a" | "b" | "c">("a");
  return <ChoiceSegments label="Présence" value={value} onChange={setValue} items={items} />;
}

it("clavier : un seul arrêt par groupe, les flèches choisissent et tournent", () => {
  render(<Form />);
  const radios = screen.getAllByRole("radio");
  expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1]);
  fireEvent.keyDown(radios[0]!, { key: "ArrowRight" });
  expect(screen.getByRole("radio", { checked: true }).textContent).toBe("Retard");
  expect(document.activeElement?.textContent).toBe("Retard");
  fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
  fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
  expect(screen.getByRole("radio", { checked: true }).textContent).toBe("Absent·e");
});
