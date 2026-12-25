import { Notice } from "@/components/ui/Notice";
import type { DerogationListItemDto } from "@/lib/api/derogations";

type ResponseState = NonNullable<DerogationListItemDto["response"]>;

function answeredOn(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}

/**
 * Suivi d'une réponse que FBI n'a pas pu recevoir tout de suite. Rien ne
 * s'affiche quand FBI répond directement. Texte sans « tu » ni « vous » :
 * partagé entre l'administration et l'espace public.
 */
export function DerogationResponseNotice({ response }: { response: ResponseState }) {
  const what = response.decision === "accepted" ? "Acceptation" : "Refus";
  const when = answeredOn(response.answeredAt);
  switch (response.state) {
    case "waiting":
      return (
        <Notice tone="info" title={`${what} du ${when} : envoi à FBI en attente`}>
          Le résultat s&apos;affichera ici, inutile de renvoyer.
        </Notice>
      );
    case "sent":
      return (
        <Notice tone="success" title={`${what} du ${when} : bien envoyé à FBI`}>
          La liste sera à jour à la prochaine vérification sur FBI.
        </Notice>
      );
    case "failed":
      return (
        <Notice tone="danger" title={`${what} du ${when} : non envoyé, réponse à redonner`}>
          {response.message}
        </Notice>
      );
    case "uncertain":
      return (
        <Notice tone="warning" title={`${what} du ${when} : résultat incertain`}>
          {response.message}
        </Notice>
      );
  }
}
