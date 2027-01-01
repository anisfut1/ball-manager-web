"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ActionStatus, type ActionStatusValue } from "@/components/ui/ActionStatus";
import { Button } from "@/components/ui/Button";
import { useConfirm, type ConfirmOptions } from "@/components/ui/Dialog";
import { Field, Select } from "@/components/ui/Field";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError, mayHaveSucceeded } from "@/lib/api/errors";
import type { PlatformClubDto } from "@/lib/api/platform";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

/**
 * Maintenance du stockage (retour du club, 2026-09-29), pour toute la plateforme. Ce qui supprime demande avant, en rouge, et
 * dit ce qui reste.
 */
export function MaintenanceActions({ clubs }: { clubs: readonly PlatformClubDto[] }) {
  const [clubId, setClubId] = useState(clubs[0]?.id ?? "");
  const club = clubs.find((c) => c.id === clubId);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Task
        title="Relire les feuilles en erreur"
        description="Relit les feuilles de match déjà téléchargées qui n'ont pas pu être lues. Aucune connexion à FBI."
        label="Relire"
        run={async () => {
          const { matchesRetried, matchesExamined, matchesSkippedNoFile } = await browserApi.platform.retryFailedEmarqueImports();
          if (matchesExamined === 0) return "Aucune feuille en erreur.";
          return `${plural(matchesRetried, "feuille")} à relire sur ${matchesExamined} en erreur${matchesSkippedNoFile > 0 ? `. ${plural(matchesSkippedNoFile, "fichier déjà supprimé", "fichiers déjà supprimés")} : à télécharger de nouveau` : ""}. La lecture se fait au prochain passage.`;
        }}
      />
      <Task
        title="Supprimer les fichiers des feuilles"
        description="Libère de la place, pour tous les clubs. Les statistiques déjà lues restent."
        label="Supprimer les fichiers"
        confirm={{ title: "Supprimer les fichiers des feuilles de match ?", description: "Pour tous les clubs. Les statistiques, les compositions et les scores déjà lus restent. Les fichiers d'origine ne pourront plus être ouverts.", confirmLabel: "Supprimer les fichiers", destructive: true }}
        run={async () => {
          const { documentsPurged, documentsExamined, errors } = await browserApi.platform.purgeEmarqueDocuments();
          return `${plural(documentsPurged, "fichier supprimé", "fichiers supprimés")} sur ${documentsExamined}${errors > 0 ? `, ${errors} en échec` : ""}.`;
        }}
      />
      <Task
        title="Supprimer les saisons passées"
        description="Supprime les matchs d'un club joués avant le 1er août de la saison en cours."
        label="Supprimer les saisons passées"
        disabled={!club}
        confirm={club ? { title: `Supprimer les saisons passées de ${club.name} (${club.slug}) ?`, description: "Tous les matchs d'avant le 1er août de la saison en cours disparaissent, avec leurs compositions, statistiques, officiels, documents et dérogations. C'est définitif. La saison en cours reste.", confirmLabel: "Supprimer les saisons passées", destructive: true } : undefined}
        run={async () => {
          const { matchesDeleted, seasonStart } = await browserApi.platform.deleteOldSeasons(clubId);
          return `${plural(matchesDeleted, "match supprimé", "matchs supprimés")} pour ${club?.name ?? "ce club"}, avant le ${new Date(seasonStart).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" })}.`;
        }}
      >
        <Field label="Club">
          {(props) => (
            <Select {...props} value={clubId} onChange={(e) => setClubId(e.target.value)}>
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.slug})
                </option>
              ))}
            </Select>
          )}
        </Field>
      </Task>
    </div>
  );
}

function Task({ title, description, label, confirm: question, disabled = false, run, children }: { title: string; description: string; label: string; /** Ce qui efface demande avant. */ confirm?: ConfirmOptions; disabled?: boolean; /** Dit ce qui s'est passé. */ run: () => Promise<string>; children?: React.ReactNode }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<ActionStatusValue | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  async function start() {
    if (question && !(await confirm(question))) return;
    setBusy(true);
    setStatus({ kind: "pending", text: "En cours…" });
    try {
      setStatus({ kind: "success", text: await run() });
      router.refresh();
    } catch (error) {
      setStatus(mayHaveSucceeded(error) ? { kind: "info", text: "Pas de réponse : c'est peut-être encore en cours. Revenez dans quelques minutes avant de recommencer." } : { kind: "error", text: error instanceof ApiError ? error.message : "Action impossible pour le moment." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label={title} className="surface-card flex flex-col gap-4 p-5 sm:p-6">
      <div className="text-reflow">
        <h2 className="type-card text-foreground">{title}</h2>
        <p className="mt-1 text-[15px] text-muted">{description}</p>
      </div>
      {children}
      <Button variant={question ? "danger-ghost" : "secondary"} className={question ? "self-start bg-danger-soft" : "self-start"} loading={busy} disabled={disabled} onClick={() => void start()}>
        {label}
      </Button>
      <ActionStatus status={status} />
      {confirmDialog}
    </section>
  );
}
