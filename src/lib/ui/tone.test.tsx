// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { FormalTone, useSay } from "./tone";

afterEach(cleanup);

function Probe() {
  return <p>{useSay()("Réessaie.", "Réessayez.")}</p>;
}

describe("ton", () => {
  it("tutoiement par défaut, vouvoiement dans l'espace du club", () => {
    render(<Probe />);
    expect(screen.getByText("Réessaie.")).toBeTruthy();
    cleanup();
    render(
      <FormalTone>
        <Probe />
      </FormalTone>,
    );
    expect(screen.getByText("Réessayez.")).toBeTruthy();
  });

  /** Dossiers qui ne servent QUE l'espace du club ou la plateforme : aucune phrase n'y tutoie. */
  it("aucun tutoiement dans les pages du club et de la plateforme", () => {
    const TU = /(?<![\p{L}\d'’-])([Tt]u|[Tt]on|[Tt]a|[Tt]es|[Tt]oi)(?![\p{L}-])|(?<!\p{L})(Réessaie|Choisis|Touche|Nomme|Préviens|Donne|Vérifie)(?!\p{L})/u;
    const files = ["app/c", "app/platform", "features/admin", "features/platform", "features/access", "features/licencies", "features/dashboard"].flatMap((dir) =>
      readdirSync(join("src", dir), { recursive: true, encoding: "utf8" })
        .filter((name) => /\.tsx?$/.test(name) && !name.includes(".test."))
        .map((name) => join("src", dir, name)),
    );
    const found = files.flatMap((file) =>
      [...readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/"([^"\n]{6,})"|`([^`\n]{6,})`|>([^<>{}\n]{6,})</g)]
        .map((match) => (match[1] ?? match[2] ?? match[3])!)
        .filter((text) => TU.test(text) && !text.includes("informal") && !text.startsWith("On attend ta") && text !== "Vérifie que l'ordinateur du club entre bien dans FBI")
        .map((text) => `${file} : ${text}`),
    );
    expect(files.length).toBeGreaterThan(50);
    expect(found).toEqual([]);
  });
});
