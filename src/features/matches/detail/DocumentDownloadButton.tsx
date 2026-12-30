"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/Field";
import { browserApi } from "@/lib/api/browserClient";

/** Télécharge un document du match. Le lien signé ne vit qu'une minute : il est demandé au clic, jamais repris de la page affichée. */
export function DocumentDownloadButton({ clubId, matchId, documentId, name }: { clubId: string; matchId: string; documentId: string; name: string }) {
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function download() {
    setLoading(true);
    setFailed(false);
    try {
      const { documents, previousSheets } = await browserApi.matches.documents(clubId, matchId);
      const url = [...documents, ...previousSheets].find((doc) => doc.id === documentId)?.downloadUrl;
      if (!url) throw new Error("Document indisponible");
      const link = document.createElement("a");
      link.href = url;
      link.rel = "noopener noreferrer";
      link.click();
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button size="sm" icon={<Download aria-hidden />} loading={loading} onClick={() => void download()} aria-label={`Télécharger ${name}`}>
        Télécharger
      </Button>
      {failed ? <FormMessage tone="danger">Fichier indisponible. Rechargez la page.</FormMessage> : null}
    </div>
  );
}
