import { areTablesFilled, type CoachMatchAction } from "./action-status";

const count = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/** Où mène le bouton : la fiche du match, la convocation, ou la page Tables. */
type StepTarget = "sheet" | "convocation" | "tables";

export interface CoachStep {
  label: string;
  /** Lu à voix haute, avant le nom du match. */
  name: string;
  target: StepTarget;
  /** Rien n'est encore parti aux familles : bouton noir. */
  strong: boolean;
}

export interface CoachSummary {
  lead: string;
  /** Les autres réponses : « 2 en attente, 1 refus ». */
  answers: string | null;
  /** Table et maillots qui restent à faire, ou « Table et maillots faits ». `null` : trop tôt pour en parler. */
  missing: string | null;
  /** L'action du moment ; `null` : tout est prêt. */
  step: CoachStep | null;
}

/** Ce que le coach lit d'un match, et la seule chose à faire maintenant (plan 42). Même fonction dans l'app. */
export function coachSummary(a: CoachMatchAction): CoachSummary {
  const tableLeft = a.tables && !areTablesFilled(a) ? a.tables : null;
  const missing = [tableLeft ? (tableLeft.filled ? `Table : ${count(tableLeft.filled, "poste")} sur ${tableLeft.total}` : "Table à compléter") : null, a.laundryAssigned ? null : "Maillots à attribuer"].filter(Boolean).join(". ") || (a.tables ? "Table et maillots faits" : "Maillots faits");

  if (a.stage === "ASK_AVAILABILITY") return { lead: "Disponibilités à demander", answers: null, missing: null, step: { label: "Demander", name: "Demander les disponibilités", target: "sheet", strong: true } };

  if (a.stage === "PREPARE_CONVOCATION") {
    const c = a.availabilityCounts;
    const answers = c ? [c.noResponse ? `${c.noResponse} sans réponse` : null, c.unavailable ? count(c.unavailable, "indisponible") : null, c.uncertain ? count(c.uncertain, "incertain") : null].filter(Boolean).join(", ") || null : null;
    return { lead: c ? (c.available ? count(c.available, "disponible") : "Personne de disponible pour l'instant") : "Convocation à préparer", answers, missing, step: { label: "Préparer", name: "Préparer la convocation", target: "convocation", strong: true } };
  }

  const c = a.convocationCounts;
  const answers = c ? [c.pending ? `${c.pending} en attente` : null, c.declined ? `${c.declined} refus` : null].filter(Boolean).join(", ") || null : null;
  const lead = c ? `${count(c.confirmed, "confirmé")} sur ${c.convoked}` : "Convocation envoyée";
  const step = (label: string, name: string, target: StepTarget = "sheet", strong = false): CoachStep => ({ label, name, target, strong });
  return {
    lead,
    answers,
    missing,
    step: a.matchChanged
      ? step("Mettre à jour", "Mettre à jour la convocation", "sheet", true)
      : c?.pending
        ? step("Relancer", "Relancer les réponses en attente")
        : tableLeft
          ? step("Compléter", "Compléter la table de marque", "tables")
          : !a.laundryAssigned
            ? step("Choisir", "Choisir qui lave les maillots")
            : c?.declined
              ? step("Suivre", "Suivre les réponses")
              : null,
  };
}

export function coachStepHref(step: CoachStep, matchId: string, base: string): string {
  if (step.target === "tables") return `${base}/tables?match=${matchId}`;
  return step.target === "convocation" ? `${base}/matchs/${matchId}/convocation` : `${base}/matchs/${matchId}#vie-equipe`;
}
