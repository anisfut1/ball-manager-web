"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import type { MatchAvailabilityValue, TrainingResponseValue } from "@/lib/api/teamLife";
import { useSay } from "@/lib/ui/tone";
import type { AnswerableAction } from "./action-status";
import { AvailabilityButtons, ChoiceButtons, ResponseButtons } from "./ResponseButtons";
import type { Replies } from "./use-replies";

const SAID: Record<string, { label: string; tone: string }> = {
  PRESENT: { label: "Présent·e", tone: "text-success" },
  ABSENT: { label: "Absent·e", tone: "text-danger" },
  UNCERTAIN: { label: "Incertain·e", tone: "text-warning" },
  AVAILABLE: { label: "Disponible", tone: "text-success" },
  UNAVAILABLE: { label: "Indisponible", tone: "text-danger" },
  CONFIRMED: { label: "Présence confirmée", tone: "text-success" },
  DECLINED: { label: "Ne pourra pas venir", tone: "text-danger" },
};

const GROUP: Record<AnswerableAction["type"], string> = { TRAINING_RESPONSE: "Réponse pour", MATCH_AVAILABILITY: "Disponibilité de", CONVOCATION_RESPONSE: "Convocation de" };

/** Convocation d'un majeur : l'API s'adresse à lui (« Bonjour Alix, »), sinon aux parents. */
export const isAdultConvocation = (a: Extract<AnswerableAction, { type: "CONVOCATION_RESPONSE" }>) => a.convocation.message.startsWith(`Bonjour ${a.firstName},`);

export interface Answer {
  /** La réponse donnée, en couleur et en mots ; `null` tant qu'on l'attend. */
  said: ReactNode;
  /** « Modifier » : rouvre les boutons à la même place. */
  modify: ReactNode;
  /** Les boutons ; `null` quand la réponse est donnée et qu'on ne la change pas. */
  choices: ReactNode;
  error: ReactNode;
}

/** Une réponse de la famille, sur l'accueil comme sur la fiche d'un match : les morceaux, que chaque ligne place. */
export function useAnswer(action: AnswerableAction, replies: Replies, { subject, strong = true }: { /** Lu avec « Modifier » : « Entraînement ». */ subject: string; /** « Je confirme » en noir. */ strong?: boolean }): Answer {
  const [editing, setEditing] = useState(false);
  const buttons = useRef<HTMLDivElement>(null);
  const modifyButton = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);
  /** Augmente après un échec : les boutons sont revenus, le focus aussi. */
  const [returned, setReturned] = useState(0);
  const value = replies.valueOf(action);
  const said = value && value !== "PENDING" ? SAID[value] : undefined;
  const open = !said || editing;

  // Le bouton touché disparaît : le focus passe à ce qui le remplace, jamais en haut de page.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    if (open) (buttons.current?.querySelector<HTMLElement>("[aria-pressed=true]") ?? buttons.current?.querySelector<HTMLElement>("button"))?.focus({ preventScroll: true });
    else modifyButton.current?.focus({ preventScroll: true });
  }, [open, returned]);

  const choose = async (next: string) => {
    moved.current = true;
    setEditing(false);
    if (next === value || (await replies.respond(action, next))) return;
    // Échec : les boutons se rouvrent avec l'ancienne réponse. Le focus ne revient que si la personne n'est pas partie ailleurs.
    const active = document.activeElement;
    moved.current = active === null || active === document.body || active === modifyButton.current || Boolean(buttons.current?.contains(active));
    setEditing(true);
    setReturned((n) => n + 1);
  };
  const shared = { disabled: replies.busy(action), label: `${GROUP[action.type]} ${action.firstName}`, onChange: (next: string) => void choose(next) };

  return {
    said: said && !editing ? <span className={cn("font-semibold", said.tone)}>{said.label}</span> : null,
    modify: open ? null : (
      <button
        ref={modifyButton}
        type="button"
        aria-label={`Modifier : ${subject}, ${said!.label}`}
        onClick={() => {
          moved.current = true;
          setEditing(true);
        }}
        className="-mr-2 inline-flex min-h-11 shrink-0 items-center rounded-full px-2 text-[14px] font-medium text-muted hover:text-foreground"
      >
        Modifier
      </button>
    ),
    choices: open ? (
      <div ref={buttons} className={cn("w-full shrink-0", action.type === "CONVOCATION_RESPONSE" ? "@2xl:w-[21rem]" : "@2xl:w-[19.5rem]")}>
        {action.type === "TRAINING_RESPONSE" ? (
          <ResponseButtons {...shared} value={value as TrainingResponseValue | null} />
        ) : action.type === "MATCH_AVAILABILITY" ? (
          <AvailabilityButtons {...shared} value={value as MatchAvailabilityValue | null} />
        ) : (
          <ChoiceButtons
            {...shared}
            choices={[
              { value: "CONFIRMED", label: "Je confirme", tone: "success", primary: strong },
              { value: "DECLINED", label: isAdultConvocation(action) ? "Je ne peux pas venir" : "Ne pourra pas venir", tone: "danger" },
            ]}
            value={said ? value : null}
          />
        )}
      </div>
    ) : null,
    error: replies.failed(action) ? <ReplyError /> : null,
  };
}

export function ReplyError() {
  const say = useSay();
  return (
    <p role="alert" className="text-sm font-medium text-danger">
      Réponse non enregistrée. {say("Vérifie ta connexion, puis réessaie.", "Vérifiez votre connexion, puis réessayez.")}
    </p>
  );
}

/** Maillots : « J'ai vu » en attendant, « C'est noté » ensuite. */
export function SeenButton({ seen, busy, onSeen }: { seen: boolean; busy: boolean; onSeen: () => void }) {
  return seen ? (
    <span className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-success">C&apos;est noté</span>
  ) : (
    <Button loading={busy} onClick={onSeen} className="px-4">
      J&apos;ai vu
    </Button>
  );
}
