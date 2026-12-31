"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { PersonAvatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { FormMessage } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { ListSkeleton } from "@/components/ui/Skeleton";
import type { LaundryCandidateDto, LaundryDto } from "@/lib/api/teamLife";
import type { TeamLifeClient } from "./team-life-client";

const STATUS: Record<LaundryCandidateDto["status"], string> = {
  CONFIRMED: "convocation confirmée",
  CONVOKED: "convoqué·e",
  AVAILABLE: "disponible",
  UNCERTAIN: "incertain·e",
  NO_RESPONSE: "sans réponse",
  NOT_CONVOKED: "non convoqué·e",
  DECLINED: "refus",
  UNAVAILABLE: "indisponible",
};

export function laundryCountLabel(n: number): string {
  return n === 0 ? "Aucun lavage cette saison" : `${n} lavage${n > 1 ? "s" : ""} cette saison`;
}

/**
 * Maillots : le logiciel SUGGÈRE (personnes concernées par le match, moins de
 * lavages cette saison d'abord), le coach choisit PUIS valide. « Personne pour
 * l'instant » retire la personne désignée.
 */
export function LaundrySheet({ client, matchId, current, adults, onClose, onSaved }: { client: TeamLifeClient; matchId: string; current: LaundryDto["assignee"]; /** Seniors : « joueurs » et pas « familles ». */ adults: boolean; onClose: () => void; onSaved: (dto: LaundryDto) => void }) {
  const currentId = current?.licencie.id ?? null;
  const [candidates, setCandidates] = useState<LaundryCandidateDto[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(currentId);
  const [showOthers, setShowOthers] = useState(false);
  const group = useRef<HTMLFieldSetElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    client
      .laundrySuggestions(matchId)
      .then((r) => !cancelled && setCandidates(r.candidates))
      .catch((err: unknown) => !cancelled && setLoadError(err instanceof Error ? err.message : "Liste indisponible."));
    return () => {
      cancelled = true;
    };
  }, [client, matchId, attempt]);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      onSaved(chosen ? await client.assignLaundry(matchId, chosen) : await client.removeLaundry(matchId));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Le choix n'a pas pu être enregistré. Réessaie.");
      setBusy(false);
    }
  }

  // Aucune suggestion : la liste entière, tout de suite.
  const suggested = candidates?.filter((c) => c.suggested) ?? [];
  const main = suggested.length ? suggested : (candidates ?? []);
  const others = suggested.length ? (candidates?.filter((c) => !c.suggested) ?? []) : [];
  // La personne désignée reste visible, même si elle n'est plus suggérée.
  const open = showOthers || others.some((c) => c.licencie.id === currentId);
  const label = candidates?.find((c) => c.licencie.id === chosen)?.label ?? "";
  const person = candidates?.find((c) => c.licencie.id === chosen)?.licencie ?? current?.licencie;

  const options = (items: LaundryCandidateDto[]) =>
    items.map((c) => (
      <Option
        key={c.licencie.id}
        name="lavage"
        person={c.licencie}
        checked={chosen === c.licencie.id}
        onChange={() => setChosen(c.licencie.id)}
        title={c.label}
        detail={[laundryCountLabel(c.seasonCount), c.repeat ? "dont le match précédent" : null, STATUS[c.status], c.licencie.id === currentId ? "choix actuel" : null].filter(Boolean).join(", ")}
      />
    ));

  return (
    <Sheet
      open
      onClose={onClose}
      title="Qui lave les maillots ?"
      description="Les joueurs de ce match qui ont le moins lavé cette saison d'abord"
      side="bottom"
      footer={
        candidates?.length ? (
          <Button variant="primary" size="lg" className="w-full" loading={busy} disabled={chosen === currentId} onClick={() => void save()}>
            {busy ? "Enregistrement…" : chosen === currentId ? (chosen ? "Déjà désigné·e" : "Choisis une personne") : chosen && person ? `Choisir ${label.startsWith("Parent de ") ? "la famille de " : ""}${person.firstName}` : `Retirer ${current?.licencie.firstName ?? ""}`}
          </Button>
        ) : undefined
      }
    >
      {loadError ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-[15px] text-danger">{loadError}</p>
          <Button onClick={() => (setLoadError(null), setAttempt((n) => n + 1))}>Réessayer</Button>
        </div>
      ) : !candidates ? (
        <ListSkeleton rows={5} />
      ) : candidates.length === 0 ? (
        <p className="text-[15px] text-muted">Aucun joueur n&apos;est rattaché à cette équipe (liste des joueurs).</p>
      ) : (
        <div className="flex flex-col gap-3">
          <fieldset ref={group} tabIndex={-1} className="outline-none">
            <legend className="sr-only">Personne désignée</legend>
            <div className="surface-card divide-y divide-border px-4">
              {options(main)}
              {open ? options(others) : null}
              {currentId ? <Option name="lavage" checked={chosen === null} onChange={() => setChosen(null)} title="Personne pour l'instant" detail={`${current!.licencie.firstName} n'est plus désigné·e`} /> : null}
            </div>
          </fieldset>
          {others.length && !open ? (
            <button type="button" onClick={() => (setShowOthers(true), group.current?.focus())} className="min-h-11 text-[15px] font-medium text-muted hover:text-foreground">
              {others.length > 1 ? `Voir les ${others.length} autres ${adults ? "joueurs" : "familles"}` : `Voir l'autre ${adults ? "joueur" : "famille"}`}
            </button>
          ) : null}
          {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
        </div>
      )}
    </Sheet>
  );
}

function Option({ name, person, checked, onChange, title, detail }: { name: string; person?: LaundryCandidateDto["licencie"]; checked: boolean; onChange: () => void; title: string; detail: string }) {
  return (
    <label className="flex min-h-16 cursor-pointer items-center gap-3 py-2.5">
      {person ? <PersonAvatar name={`${person.firstName} ${person.lastName}`} src={person.photoUrl} /> : null}
      <span className="text-reflow min-w-0 flex-1">
        <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{title}</span>
        <span className="block text-sm text-muted">{detail}</span>
      </span>
      <input type="radio" name={name} checked={checked} onChange={onChange} className="peer sr-only" />
      <Mark checked={checked} />
    </label>
  );
}

/** Rond de choix : noir et coché, ou en creux. Suit un champ `peer` caché, qui garde le clavier et les lecteurs d'écran. */
export function Mark({ checked }: { checked: boolean }) {
  return (
    <span aria-hidden className={cn("inline-flex size-[26px] shrink-0 items-center justify-center rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-foreground", checked ? "bg-foreground text-surface-raised" : "shadow-[inset_0_0_0_1.5px_rgb(0_0_0/0.45)]")}>
      {checked ? <Check className="size-4" /> : null}
    </span>
  );
}
