"use client";

import { useState } from "react";
import type { PollRecipientDto } from "@/lib/api/polls";
import { PersonAvatar } from "@/components/ui/Avatar";
import { Mark } from "@/components/ui/Mark";
import { TextAction } from "./ChoiceChip";
import { formatDateTime, plural } from "./format";

const NOBODY: ReadonlySet<string> = new Set();

/** Personnes cochées dans la liste `list` : une autre liste (filtre, recherche, relance partie) repart de zéro, personne ne reste coché sans se voir. */
export function useChosen(list: string, rows: readonly PollRecipientDto[]) {
  const [state, setState] = useState({ list, ids: NOBODY });
  // Oublié dès que la liste change : revenir à la première ne recoche personne.
  if (state.list !== list) setState({ list, ids: NOBODY });
  const ids = state.list === list ? state.ids : NOBODY;
  const setIds = (next: ReadonlySet<string>) => setState({ list, ids: next });
  const chosen = rows.filter((r) => ids.has(r.licencieId));
  const toggle = (id: string) => {
    const next = new Set(ids);
    if (!next.delete(id)) next.add(id);
    setIds(next);
  };
  return { chosen, has: (id: string) => ids.has(id), toggle, all: () => setIds(new Set(rows.map((r) => r.licencieId))), none: () => setIds(NOBODY) };
}

/** Au-dessus de la liste : tout choisir parmi les personnes affichées. */
export function ChooseAll({ count, waiting, chosen, onAll, onNone }: { /** Personnes affichées. */ count: number; /** Toutes celles sans réponse, affichées ou non. */ waiting: number; chosen: number; onAll: () => void; onNone: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 px-0.5 text-sm text-muted">
      <span>{chosen ? plural(chosen, "personne choisie", "personnes choisies") : plural(waiting, "personne attendue", "personnes attendues")}</span>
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
