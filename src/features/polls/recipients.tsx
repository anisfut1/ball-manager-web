"use client";

import { useState } from "react";
import type { PollRecipientDto } from "@/lib/api/polls";
import { PersonAvatar } from "@/components/ui/Avatar";
import { Mark } from "@/components/ui/Mark";
import { TextAction } from "./ChoiceChip";
import { formatDateTime, plural } from "./format";

/** Personnes cochées dans la liste affichée : celles qui n'y sont plus (elles ont répondu) ne comptent plus. */
export function useChosen(rows: readonly PollRecipientDto[]) {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());
  const chosen = rows.filter((r) => ids.has(r.licencieId));
  const toggle = (id: string) =>
    setIds((previous) => {
      const next = new Set(previous);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  return { chosen, has: (id: string) => ids.has(id), toggle, all: () => setIds(new Set(rows.map((r) => r.licencieId))), none: () => setIds(new Set()) };
}

/** Au-dessus de la liste : tout choisir parmi les personnes affichées. */
export function ChooseAll({ count, chosen, onAll, onNone }: { /** Personnes affichées. */ count: number; chosen: number; onAll: () => void; onNone: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 px-0.5 text-sm text-muted">
      <span>{chosen ? plural(chosen, "personne choisie", "personnes choisies") : "Cochez ou relancez tout le monde"}</span>
      {chosen === count ? <TextAction onClick={onNone}>Ne rien choisir</TextAction> : <TextAction onClick={onAll}>Tout choisir</TextAction>}
    </div>
  );
}

/** Nom, catégorie et équipe, puis la réponse complète (un texte libre peut être long) et sa date. */
export function RecipientRow({ person: r, timezone, detail, selected = false, onToggle }: { person: PollRecipientDto; timezone: string; /** Sous le nom, à la place de la catégorie et de l'équipe. */ detail?: string; selected?: boolean; /** Présent : la ligne se coche. */ onToggle?: () => void }) {
  const name = `${r.firstName} ${r.lastName}`.trim();
  const answer = r.response ? (r.response.text ?? r.response.optionLabels.join(", ")) : null;
  const content = (
    <>
      <PersonAvatar name={name} />
      <span className="text-reflow min-w-0 flex-1 self-center">
        <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{name}</span>
        <span className="block text-sm text-muted">{detail ?? [r.category ?? "Sans catégorie", r.team?.name].filter(Boolean).join(", ")}</span>
        {answer ? <span className="mt-0.5 block whitespace-pre-line text-[15px] text-foreground">{answer}</span> : null}
        {r.answeredAt ? <span className="type-meta block">{formatDateTime(r.answeredAt, timezone)}</span> : null}
      </span>
    </>
  );
  return (
    <li>
      {onToggle ? (
        <label className="flex cursor-pointer items-center gap-3 py-3">
          {content}
          <input type="checkbox" className="peer sr-only" aria-label={`Choisir ${name}`} checked={selected} onChange={onToggle} />
          <Mark checked={selected} />
        </label>
      ) : (
        <div className="flex items-start gap-3 py-3">{content}</div>
      )}
    </li>
  );
}
