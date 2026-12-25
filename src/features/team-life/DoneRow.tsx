"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/components/ui/cn";
import type { ActionCenterActionDto } from "@/lib/api/teamLife";
import { matchTitle, responseLabel, shortDateTime, timeOf } from "./labels";

type Tone = "success" | "danger" | "warning";
const TONE: Record<Tone, string> = { success: "text-success", danger: "text-danger", warning: "text-warning" };

interface Summary {
  title: string;
  when: string | null;
  answer: { label: string; tone: Tone };
  extra: string | null;
}

const MATCH_ANSWER: Record<string, { label: string; tone: Tone }> = {
  AVAILABLE: { label: "Disponible", tone: "success" },
  UNAVAILABLE: { label: "Indisponible", tone: "danger" },
  UNCERTAIN: { label: "Incertain·e", tone: "warning" },
  CONFIRMED: { label: "Présence confirmée", tone: "success" },
  DECLINED: { label: "Ne pourra pas venir", tone: "danger" },
};
const TRAINING_TONE: Record<string, Tone> = { PRESENT: "success", ABSENT: "danger", UNCERTAIN: "warning" };
const DONE = { label: "Fait", tone: "success" } as const;

/** Ce qu'il faut garder sous les yeux une fois répondu : la réponse, et pour une convocation l'heure et le lieu de rendez-vous. */
export function doneSummary(a: ActionCenterActionDto, value: string | null, timezone: string): Summary {
  switch (a.type) {
    case "TRAINING_RESPONSE":
      return {
        title: `${a.firstName}, entraînement`,
        when: shortDateTime(a.training.startsAt, timezone),
        answer: value ? { label: responseLabel(value as Parameters<typeof responseLabel>[0]), tone: TRAINING_TONE[value] ?? "success" } : DONE,
        extra: [`Jusqu'à ${timeOf(a.training.endsAt, timezone)}`, a.training.location.label, a.training.isModified ? "Horaire modifié" : null].filter(Boolean).join(" · "),
      };
    case "MATCH_AVAILABILITY":
      return { title: `${a.firstName}, ${matchTitle(a.match)}`, when: shortDateTime(a.match.startsAt, timezone), answer: (value && MATCH_ANSWER[value]) || DONE, extra: a.match.venueName };
    case "CONVOCATION_RESPONSE": {
      const c = a.convocation;
      return {
        title: `${a.firstName}, ${matchTitle(a.match)}`,
        when: shortDateTime(c.matchSnapshot.startsAt, timezone),
        answer: (value && MATCH_ANSWER[value]) || DONE,
        extra: [[c.meetingAt ? `Rendez-vous ${timeOf(c.meetingAt, timezone)}` : null, c.meetingPoint].filter(Boolean).join(", ") || null, c.coachMessage ? `« ${c.coachMessage} »` : null].filter(Boolean).join(" · ") || null,
      };
    }
    case "LAUNDRY_DUTY":
      return { title: `${a.firstName}, maillots à laver`, when: shortDateTime(a.match.startsAt, timezone), answer: { label: "Vu", tone: "success" }, extra: matchTitle(a.match) };
    case "CLUB_POLL":
      return { title: `Sondage : ${a.poll.title ?? a.poll.question}`, when: null, answer: { label: "Réponse donnée", tone: "success" }, extra: `Jusqu'au ${shortDateTime(a.poll.closesAt, timezone)}` };
    case "COACH_MATCH":
      return { title: matchTitle(a.match), when: shortDateTime(a.match.startsAt, timezone), answer: { label: a.tables ? "Convocation, table et maillots faits" : "Convocation et maillots faits", tone: "success" }, extra: a.match.venueName };
    case "COACH_TRAINING_SUMMARY":
      return { title: a.training.team.name, when: shortDateTime(a.training.startsAt, timezone), answer: DONE, extra: null };
  }
}

/** « Déjà fait » : une ligne ; « Modifier » rouvre la carte complète à la même place. */
export function DoneRow({ action, value, timezone, children }: { action: ActionCenterActionDto; value: string | null; timezone: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  // Le bouton disparaît : le focus passe à la carte ouverte, jamais en haut de page.
  useEffect(() => {
    if (open) card.current?.focus({ preventScroll: true });
  }, [open]);
  if (open) {
    return (
      <div ref={card} tabIndex={-1} className="p-3 focus:outline-none">
        {children}
      </div>
    );
  }
  const s = doneSummary(action, value, timezone);
  const verb = action.type === "COACH_MATCH" || action.type === "LAUNDRY_DUTY" ? "Voir" : "Modifier";
  return (
    <button type="button" aria-label={`${verb} : ${s.title}, ${s.answer.label}`} aria-expanded={false} onClick={() => setOpen(true)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40">
      <span aria-hidden className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-success-soft text-success [&_svg]:size-4">
        <Check />
      </span>
      <span className="min-w-0 flex-1">
        <span className="text-reflow block text-sm font-medium text-foreground">{s.title}</span>
        <span className="block text-[13px] text-muted">
          {s.when ? `${s.when} · ` : null}
          <span className={cn("font-medium", TONE[s.answer.tone])}>{s.answer.label}</span>
        </span>
        {s.extra ? <span className="text-reflow block text-[13px] text-muted">{s.extra}</span> : null}
      </span>
      <span className="shrink-0 text-[13px] font-medium text-accent-text">{verb}</span>
    </button>
  );
}
