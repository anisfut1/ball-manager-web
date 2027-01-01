"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ApiError } from "@/lib/api/client";
import { LEAVE_QUESTION } from "@/lib/ui/leave-question";
import { Button } from "./Button";
import { useConfirm } from "./Dialog";
import { Notice } from "./Notice";
import { Sheet } from "./Sheet";

/**
 * Panneau d'un réglage : un seul « Enregistrer », la saisie gardée en cas d'échec, et une question avant de quitter un
 * changement pas enregistré. À monter seulement quand il est ouvert : il part des valeurs du moment.
 */
export function FormSheet({
  title,
  description,
  dirty,
  create = false,
  submitLabel = "Enregistrer",
  failure = "Enregistrement impossible. Réessayez.",
  problem,
  locked = false,
  onSave,
  onClose,
  children,
}: {
  title: string;
  description?: ReactNode;
  /** Quelque chose a changé depuis l'ouverture. */
  dirty: boolean;
  /** Rien à comparer (nouvelle fiche, pause) : le bouton reste actif, `problem` dit ce qui manque. */
  create?: boolean;
  submitLabel?: string;
  /** Message quand l'API n'en donne pas. */
  failure?: string;
  /** Ce qui empêche d'enregistrer, vérifié au moment d'envoyer. */
  problem?: () => string | null;
  /** Une autre action du panneau est en cours : il ne se ferme pas. */
  locked?: boolean;
  /** Ferme le panneau elle-même une fois l'envoi réussi. */
  onSave: () => Promise<void>;
  onClose: () => void;
  children: ReactNode;
}) {
  const formId = useId();
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  async function leave() {
    if (busy.current || locked) return;
    if (dirty) {
      busy.current = true;
      const ok = await confirm(LEAVE_QUESTION);
      busy.current = false;
      if (!ok) return;
    }
    onClose();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current || locked) return;
    const missing = problem?.() ?? null;
    setError(missing);
    if (missing) return;
    busy.current = true;
    setSaving(true);
    try {
      await onSave();
    } catch (err) {
      // Réponse perdue pendant une création : renvoyer pourrait tout mettre en double.
      setError(err instanceof ApiError ? err.message : create ? "Pas de réponse. Vérifiez la page avant de recommencer : c'est peut-être déjà enregistré." : failure);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <>
      <Sheet
        open
        onClose={() => void leave()}
        title={title}
        description={description}
        footer={
          <div className="flex flex-col gap-2">
            <Button type="submit" form={formId} variant="primary" size="lg" loading={saving} disabled={locked || (!create && !dirty)}>
              {submitLabel}
            </Button>
            <Button size="lg" onClick={() => void leave()} disabled={saving || locked}>
              Annuler
            </Button>
          </div>
        }
      >
        <form id={formId} onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-5">
          {children}
          {error ? (
            <Notice tone="danger" live>
              {error}
            </Notice>
          ) : null}
        </form>
      </Sheet>
      {confirmDialog}
    </>
  );
}
