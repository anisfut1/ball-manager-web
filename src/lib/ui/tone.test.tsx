// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { FormalTone, useSay } from "./tone";

afterEach(cleanup);

function Probe() {
  return <p>{useSay()("Réessaie.", "Réessayez.")}</p>;
}

/** Ce que lit une famille tutoie toujours, même montré au club (aperçus), et ce qui n'est montré qu'à elle. */
const FOR_FAMILIES = ["polls/PhonePreview", "polls/PollActionCard", "team-life/ActionCenter", "team-life/CoachReminder", "team-life/MatchActionCards", "team-life/MatchConflicts"].map((name) => `src/features/${name}.tsx`);
/** Citation de ce que lit la famille, et verbes à la troisième personne. */
const NOT_US = /« Le coach attend ta réponse »|^Vérifie que l'ordinateur/;

/** Tous les fichiers atteints depuis les pages du club et de la plateforme, écrans partagés compris. */
function reachedFromClub(): string[] {
  const pages = ["src/app/c", "src/app/platform"].flatMap((dir) => readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((name) => /\.tsx?$/.test(name) && !name.includes(".test.")).map((name) => join(dir, name)));
  const seen = new Set(pages);
  for (const file of seen) {
    for (const [, path] of readFileSync(file, "utf8").matchAll(/from "((?:@|\.{1,2})\/[^"]+)"/g)) {
      const base = path!.startsWith("@/") ? join("src", path!.slice(2)) : join(dirname(file), path!);
      const found = [`${base}.tsx`, `${base}.ts`, join(base, "index.ts")].find(existsSync);
      if (found) seen.add(found);
    }
  }
  return [...seen].filter((file) => !/generated|types\/database|config\/env/.test(file));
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

  it("aucun tutoiement dans ce que montrent le club et la plateforme, hors `say(tu, vous)`", () => {
    const TU = /(?<![\p{L}\d'’-])([Tt]u|[Tt]on|[Tt]a|[Tt]es|[Tt]oi|[Tt]'(?=\p{L}))(?![\p{L}-])|(?<!\p{L})(Réessaie|réessaie|[Cc]hoisis|Touche|Nomme|Préviens|Donne|[Vv]érifie|[Ii]ndique les? (?:lieu|créneaux)|[Dd]emande à l'admin|[Ee]nvoie|[Cc]hange l|[Cc]orrige|[Éé]cris|Reconnecte)(?!\p{L})/u;
    const files = reachedFromClub();
    const found = files.flatMap((file) =>
      [
        ...readFileSync(file, "utf8")
          .replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm, "")
          .replaceAll("&apos;", "'")
          .replace(/\bsay\(\s*(["`])(?:(?!\1)[\s\S])*\1,/g, "say(")
          .replace(/informal \? (["`])(?:(?!\1)[\s\S])*\1/g, "")
          .matchAll(/"([^"\n]{6,})"|`([^`\n]{6,})`|>([^<>{}]{6,})<|\}([^<>{}"`=;]{6,})[<{]/g),
      ]
        .map((match) => (match[1] ?? match[2] ?? match[3] ?? match[4])!.trim())
        .filter((text) => TU.test(text) && !FOR_FAMILIES.includes(file) && !NOT_US.test(text))
        .map((text) => `${file} : ${text.slice(0, 160)}`),
    );
    expect(files.length).toBeGreaterThan(300);
    expect(found).toEqual([]);
  });
});
