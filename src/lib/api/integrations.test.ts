import { describe, expect, it, vi } from "vitest";
import { ApiError } from "./client";
import { checkAllDerogations, getIntegrationStatus, isQueuedForClubComputer, listSyncRuns, parseFbiDocuments, processFbiJobs, testFbiConnection, triggerFfbbSync } from "./integrations";
import type { ApiFetcher } from "./client";

function fakeFetcher(response: unknown): { fetcher: ApiFetcher; calls: string[]; inits: unknown[] } {
  const calls: string[] = [];
  const inits: unknown[] = [];
  const fetcher: ApiFetcher = (async (path: string, init?: unknown) => {
    calls.push(path);
    inits.push(init);
    return response;
  }) as ApiFetcher;
  return { fetcher, calls, inits };
}

describe("listSyncRuns", () => {
  it("appelle /v1/clubs/:clubId/integrations/sync-runs (sous integrationsRouter, pas une route top-level) — régression du 404 constaté sur /admin/sync", async () => {
    const { fetcher, calls } = fakeFetcher({ syncRuns: [] });

    await listSyncRuns(fetcher, "club-1");

    expect(calls).toEqual(["/v1/clubs/club-1/integrations/sync-runs"]);
  });
});

describe("getIntegrationStatus / testFbiConnection / triggerFfbbSync", () => {
  it("appellent bien les routes sous /integrations", async () => {
    const status = fakeFetcher({});
    await getIntegrationStatus(status.fetcher, "club-1");
    expect(status.calls).toEqual(["/v1/clubs/club-1/integrations"]);

    const test = fakeFetcher({ success: true, message: "ok" });
    await testFbiConnection(test.fetcher, "club-1");
    expect(test.calls).toEqual(["/v1/clubs/club-1/integrations/fbi/test"]);

    const sync = fakeFetcher({ syncRunId: "r1", status: "success", stats: {} });
    await triggerFfbbSync(sync.fetcher, "club-1");
    expect(sync.calls).toEqual(["/v1/clubs/club-1/integrations/ffbb/sync"]);
  });
});

describe("actions FBI confiées à l'ordinateur du club", () => {
  it("processFbiJobs : lit la file, sans délai particulier", async () => {
    const queue = { claimed: 0, succeeded: 0, failed: 0, pending: 3, clubComputerActive: true };
    const fetcher = vi.fn().mockResolvedValue(queue);
    expect(await processFbiJobs(fetcher, "club-1")).toEqual(queue);
    expect(fetcher).toHaveBeenCalledWith("/v1/clubs/club-1/integrations/fbi/process-jobs", { method: "POST" });
  });

  it("checkAllDerogations : la demande est enregistrée, l'API répond tout de suite", async () => {
    const fetcher = vi.fn().mockRejectedValue(new ApiError(409, "FBI_QUEUED_FOR_LOCAL_WORKER", "Demande enregistrée."));
    await expect(checkAllDerogations(fetcher, "club-1")).rejects.toSatisfy(isQueuedForClubComputer);
    expect(fetcher).toHaveBeenCalledWith("/v1/clubs/club-1/integrations/fbi/check-all-derogations", { method: "POST" });
  });

  it("isQueuedForClubComputer : seulement ce code", () => {
    expect(isQueuedForClubComputer(new ApiError(409, "FBI_NOT_CONFIGURED", "x"))).toBe(false);
    expect(isQueuedForClubComputer(new Error("x"))).toBe(false);
  });
});

describe("parseFbiDocuments", () => {
  it("appelle POST /v1/clubs/:clubId/integrations/fbi/parse-documents et renvoie le résumé du lot", async () => {
    const { fetcher, calls } = fakeFetcher({ candidatesExamined: 3, imported: 2, errors: 1 });

    const result = await parseFbiDocuments(fetcher, "club-1");

    expect(calls).toEqual(["/v1/clubs/club-1/integrations/fbi/parse-documents"]);
    expect(result).toEqual({ candidatesExamined: 3, imported: 2, errors: 1 });
  });

  it("dépasse le timeout par défaut (20s) — plusieurs documents peuvent être traités en un seul appel", async () => {
    const { fetcher, inits } = fakeFetcher({ candidatesExamined: 0, imported: 0, errors: 0 });

    await parseFbiDocuments(fetcher, "club-1");

    expect((inits[0] as { timeoutMs?: number }).timeoutMs).toBe(120_000);
  });
});
