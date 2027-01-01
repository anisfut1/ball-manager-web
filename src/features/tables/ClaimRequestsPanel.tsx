"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/Field";
import { SectionHeader } from "@/components/ui/PageHeader";
import { PersonRow } from "@/features/access/PersonRow";
import { useConfirm } from "@/components/ui/Dialog";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { ClaimRequestDto } from "@/lib/api/tables";

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

/**
 * Demandes de lien que l'admin doit trancher (retour du club, 2026-10-08 :
 * « si ce n'est pas son mail, c'est l'admin qui décide de lui envoyer ou
 * non, pour éviter qu'un mec fasse envoyer 40 mails ») : fiche sans adresse,
 * ou adresse différente de celle de la fiche. Rien n'est envoyé à la personne
 * avant l'approbation. Masqué quand il n'y en a aucune.
 */
export function ClaimRequestsPanel({ clubId, clubSlug, requests, onDone }: { onDone: (message: string) => void; clubId: string; clubSlug: string; requests: ClaimRequestDto[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  if (requests.length === 0) return null;

  async function decide(request: ClaimRequestDto, decision: "approve" | "reject") {
    const name = `${request.licencie.firstName} ${request.licencie.lastName}`;
    const ok = await confirm(
      decision === "approve"
        ? {
            title: `Accepter l'accès de ${name} ?`,
            description: `${
              request.licencieHasEmail
                ? `${request.requestedEmail ?? "L'adresse demandée"} remplace l'adresse de sa fiche, et reçoit une invitation à créer son compte.`
                : `Cette fiche n'a pas encore d'adresse email. Accepter enregistrera ${request.requestedEmail ?? "l'adresse du demandeur"} et lui enverra une invitation à créer son compte.`
            } Acceptez seulement si cette adresse est bien la sienne.`,
            confirmLabel: "Accepter et inviter",
          }
        : {
            title: `Refuser la demande de ${name} ?`,
            description: `Rien n'est envoyé et l'adresse saisie est effacée. ${request.licencie.firstName} pourra refaire une demande.`,
            confirmLabel: "Refuser",
            destructive: true,
          },
    );
    if (!ok) return;

    setBusy(`${request.id}:${decision}`);
    setError(null);
    try {
      await browserApi.tables.decideClaimRequest(clubId, request.id, decision);
      onDone(decision === "approve" ? `Invitation envoyée à ${request.requestedEmail ?? name}` : `Demande refusée pour ${name}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Action impossible pour le moment.");
      // Déjà traitée ailleurs, ou adresse enregistrée sans invitation partie : la liste doit le montrer.
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="claims" className="flex flex-col gap-3">
      <SectionHeader id="claims" title={`${requests.length} demande${requests.length > 1 ? "s" : ""} d'accès`} description="Rien n'est envoyé avant votre décision" className="px-1" />
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      <ul className="surface-card divide-y divide-border px-5 sm:px-6">
        {requests.map((request) => {
          const name = `${request.licencie.firstName} ${request.licencie.lastName}`;
          return (
            <PersonRow
              key={request.id}
              name={name}
              href={`/c/${clubSlug}/joueurs/${request.licencie.id}`}
              detail={`${request.requestedEmail ?? "Adresse inconnue"}, ${dateFormat.format(new Date(request.createdAt))}`}
              warning={request.licencieHasEmail ? "Adresse différente de celle de la fiche" : "La fiche n'a pas encore d'adresse"}
              actions={
                <>
                  <Button loading={busy === `${request.id}:approve`} disabled={busy !== null} aria-label={`Accepter, ${name}`} onClick={() => void decide(request, "approve")}>
                    Accepter
                  </Button>
                  <Button loading={busy === `${request.id}:reject`} disabled={busy !== null} aria-label={`Refuser, ${name}`} onClick={() => void decide(request, "reject")}>
                    Refuser
                  </Button>
                </>
              }
            />
          );
        })}
      </ul>
      {confirmDialog}
    </section>
  );
}
