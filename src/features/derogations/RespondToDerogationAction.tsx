"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError, mayHaveSucceeded } from "@/lib/api/errors";
import { MAYBE_SENT } from "./maybe-sent";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Field, FormMessage, Textarea } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Sheet } from "@/components/ui/Sheet";
import type { RespondToDerogationDto, RespondToDerogationResultDto } from "@/lib/api/derogations";

type Status = { kind: "success" | "error" | "warning"; text: string } | null;

const FINAL = "La réponse part à la FFBB et ne pourra pas être annulée ici.";

/**
 * Accepter ou refuser une dérogation (demande du club, 2026-09-27) : ÉCRIT réellement sur FBI, jamais annulable ensuite.
 * Rien ne part sans la confirmation commune ; un refus demande son motif. Textes sans « tu » ni « vous » : partagé entre la
 * liste, la fiche d'un match et l'espace licencié.
 */
export function RespondToDerogationAction({
  clubId,
  derogationId,
  title,
  outcome,
  warning,
  submit: submitOverride,
  locked = false,
  onChanged,
}: {
  clubId?: string;
  derogationId: string;
  /** « U15 M contre Union du Lac ». */
  title: string;
  /** Tout ce qu'accepter entraîne (`acceptedSentence`). */
  outcome: string;
  /** Match déjà prévu à cette heure. */
  warning?: string | null;
  /** Même envoi FBI depuis l'espace public (coordinateur / admin, retour du club 2026-10-02). */
  submit?: (body: RespondToDerogationDto) => Promise<RespondToDerogationResultDto>;
  /** Une réponse est déjà en route : les boutons restent visibles, sans pouvoir en envoyer une seconde. */
  locked?: boolean;
  /** Recharge une liste chargée par le navigateur (espace public). */
  onChanged?: () => void;
}) {
  const router = useRouter();
  const [step, setStep] = useState<"accept" | "refuse" | null>(null);
  const [motif, setMotif] = useState("");
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  // Partie, ou peut-être partie : pas de second envoi tant que la page n'a pas été relue.
  const [done, setDone] = useState(false);
  const busy = useRef(false);

  async function submit(decision: "accepted" | "refused", motifRefus: string | null) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setStatus(null);
    try {
      const body = { decision, motifRefus };
      const result = submitOverride ? await submitOverride(body) : await browserApi.derogations.respond(clubId ?? "", derogationId, body);
      if (result.outcome === "error") {
        setStatus({ kind: "error", text: result.message ?? "FBI a rejeté l'envoi." });
        return;
      }
      // « unknown » n'est jamais traité comme un succès : ni confirmation ni erreur lue sur FBI. Souvent une réponse mise en file.
      setStatus(result.outcome === "success" ? { kind: "success", text: decision === "accepted" ? "Dérogation acceptée sur FBI." : "Dérogation refusée sur FBI." } : { kind: "warning", text: result.message ?? MAYBE_SENT });
      setDone(true);
      setStep(null);
      router.refresh();
      onChanged?.();
    } catch (error) {
      if (mayHaveSucceeded(error)) {
        setStatus({ kind: "warning", text: MAYBE_SENT });
        setDone(true);
        setStep(null);
        router.refresh();
        onChanged?.();
      } else setStatus({ kind: "error", text: error instanceof ApiError ? error.message : MAYBE_SENT });
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  const close = () => {
    if (pending) return;
    setStep(null);
    setStatus(null);
  };
  const open = (next: "accept" | "refuse") => {
    setStatus(null);
    setStep(next);
  };
  const failure = status?.kind === "error" ? <FormMessage tone="danger">{status.text}</FormMessage> : null;
  const off = locked || done;

  return (
    <div className="flex w-full flex-col gap-2.5">
      <div className="flex gap-2">
        <Button variant="primary" size="lg" className="flex-1" disabled={off} onClick={() => open("accept")} aria-label={`Accepter la dérogation, ${title}`}>
          Accepter
        </Button>
        <Button variant="secondary" size="lg" className="flex-1" disabled={off} onClick={() => open("refuse")} aria-label={`Refuser la dérogation, ${title}`}>
          Refuser
        </Button>
      </div>
      {/* Le suivi affiché par la liste remplace ce message. */}
      {status && status.kind !== "error" && !locked ? (
        status.kind === "warning" ? (
          <Notice tone="warning" live>
            {status.text}
          </Notice>
        ) : (
          <FormMessage tone="success">{status.text}</FormMessage>
        )
      ) : null}

      <ConfirmDialog
        open={step === "accept" && !locked}
        title="Accepter la dérogation ?"
        description={
          <div className="flex flex-col gap-3">
            <p>
              {outcome} {FINAL}
            </p>
            {warning ? <Notice tone="warning">{warning}</Notice> : null}
            {failure}
          </div>
        }
        confirmLabel={pending ? "Envoi à la FFBB…" : "Accepter et envoyer à la FFBB"}
        confirmLoading={pending}
        onConfirm={() => void submit("accepted", null)}
        onCancel={close}
      />
      <Sheet
        open={step === "refuse" && !locked}
        onClose={close}
        side="bottom"
        title="Refuser la dérogation ?"
        description={`${title} garde son horaire. ${FINAL}`}
        footer={
          <div className="flex flex-col gap-2">
            <Button variant="primary" size="lg" loading={pending} disabled={!motif.trim()} onClick={() => void submit("refused", motif.trim())}>
              {pending ? "Envoi à la FFBB…" : "Refuser et envoyer à la FFBB"}
            </Button>
            <Button variant="secondary" size="lg" disabled={pending} onClick={close}>
              Annuler
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <Field label="Motif du refus" required hint="L'adversaire le lira sur FBI">
            {(props) => <Textarea {...props} variant="soft" value={motif} onChange={(e) => setMotif(e.target.value)} rows={3} />}
          </Field>
          {failure}
        </div>
      </Sheet>
    </div>
  );
}
