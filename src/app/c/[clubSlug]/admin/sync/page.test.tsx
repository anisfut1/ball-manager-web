import { expect, it } from "vitest";
import SyncPage from "./page";

it("l'ancienne page Synchronisation mène à Connexions", async () => {
  await expect(SyncPage({ params: Promise.resolve({ clubSlug: "club-a" }) })).rejects.toMatchObject({ digest: expect.stringContaining("/c/club-a/admin/integrations") });
});
