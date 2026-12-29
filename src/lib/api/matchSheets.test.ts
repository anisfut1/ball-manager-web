import { expect, it, vi } from "vitest";
import type { ApiFetcher } from "./client";
import { depositMatchSheet, listMatchSheetsToCollect } from "./matchSheets";

it("US-01 : lit la liste des feuilles à récupérer du club", async () => {
  const fetcher = vi.fn(async () => ({ matches: [{ matchId: "m1" }] }));
  expect(await listMatchSheetsToCollect(fetcher as unknown as ApiFetcher, "c1")).toEqual([{ matchId: "m1" }]);
  expect(fetcher).toHaveBeenCalledWith("/v1/clubs/c1/match-sheets/to-collect");
});

it("US-04 : envoie le fichier tel quel, et `replace` seulement après confirmation", async () => {
  const fetcher = vi.fn<(path: string, init: { method: string; body: FormData }) => Promise<object>>(async () => ({}));
  const file = new File(["%PDF"], "feuille.pdf");
  await depositMatchSheet(fetcher as unknown as ApiFetcher, "c1", "m1", file);
  await depositMatchSheet(fetcher as unknown as ApiFetcher, "c1", "m1", file, { replace: true });
  const [[path, first], [, second]] = fetcher.mock.calls as [[string, { method: string; body: FormData }], [string, { method: string; body: FormData }]];
  expect(path).toBe("/v1/clubs/c1/match-sheets/m1");
  expect(first.method).toBe("POST");
  expect(first.body.get("file")).toBe(file);
  expect(first.body.has("replace")).toBe(false);
  expect(second.body.get("replace")).toBe("true");
});
