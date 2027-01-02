"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Field";
import { Mark } from "@/components/ui/Mark";
import { Notice } from "@/components/ui/Notice";
import { Skeleton } from "@/components/ui/Skeleton";
import { PersonAvatar } from "@/components/ui/Avatar";
import { cn } from "@/components/ui/cn";
import { officialSchedule } from "@/features/admin/derogation-groups";
import { ApiError } from "@/lib/api/client";
import type { TableAssignmentRole, TableAssignmentResultDto, TableAssignmentSlotDto, TableAssignmentsForMatchDto, TableSuggestionCandidateDto, TableSuggestionsDto, TableUnavailableCandidateDto } from "@/lib/api/tables";
import { against } from "@/lib/ui/against";
import { TABLE_ROLE_QUESTIONS } from "./role-labels";
import type { TablesClient } from "./tables-client";

type Candidate = TableSuggestionCandidateDto | TableUnavailableCandidateDto;
const fullName = (c: Candidate) => `${c.licencie.firstName} ${c.licencie.lastName}`;
const plain = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const matchesSearch = (query: string, c: Candidate) => plain(`${fullName(c)} ${c.teams.map((t) => t.name).join(" ")}`).includes(plain(query.trim()));
const isUnavailable = (c: Candidate): c is TableUnavailableCandidateDto => "reasonCode" in c;
/**
 * Seul « son équipe joue sur ce créneau » peut être passé outre (retour du club, 2026-10-09 : il peut ne pas jouer ce
 * match). Déjà sur ce match ou sur une autre table au même moment : toujours bloqué.
 */
const isBlocked = (c: Candidate) => (isUnavailable(c) ? c.reasonCode !== "MATCH_CONFLICT" : c.isCurrentHolder);

/**
 * « Qui chronomètre ? » (§70-§78 de la demande, plan 38) : on choisit une personne, puis on valide. Les suggestions sont
 * lues à l'ouverture, sans rien enregistrer (§39) ; trois groupes jamais mélangés (§43) ; un seul poste à la fois (§67).
 * Textes sans « tu » ni « vous » : partagé avec l'espace licencié. À monter seulement quand il est ouvert.
 */
export function TableSuggestionsSheet({
  client,
  match,
  role,
  holder: slot,
  before,
  onClose,
  onAssigned,
  onRemove,
  onStale,
}: {
  client: TablesClient;
  match: TableAssignmentsForMatchDto["match"];
  role: TableAssignmentRole;
  /** Personne déjà à ce poste : on peut la retirer d'ici. */
  holder: TableAssignmentSlotDto | null;
  /** En tête du panneau : « Pas besoin d'arbitre ». */
  before?: ReactNode;
  onClose: () => void;
  onAssigned: (result: TableAssignmentResultDto) => void;
  onRemove: () => void;
  /** Le poste a changé ailleurs : la page derrière est à relire. */
  onStale: () => void;
}) {
  const holder = slot?.licencie ?? null;
  const [data, setData] = useState<TableSuggestionsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const busy = useRef(false);
  const group = useId();
  const matchId = match.id;

  // Monté à l'ouverture, démonté à la fermeture : une seule lecture.
  useEffect(() => {
    let cancelled = false;
    client
      .suggestions(matchId, role)
      .then((result) => !cancelled && setData(result))
      .catch((err: unknown) => !cancelled && setError(err instanceof ApiError ? err.message : "La liste n'a pas pu être lue."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [client, matchId, role]);

  const everyone: Candidate[] = data ? [...data.recommended, ...data.available, ...data.unavailable] : [];
  // La liste vient d'être lue : elle sait mieux que la page qui tient ce poste.
  const current = data ? (everyone.find((c) => !isUnavailable(c) && c.isCurrentHolder)?.licencie ?? null) : null;
  const moved = data !== null && holder !== null && current !== null && current.id !== holder.id;
  const person = everyone.find((c) => c.licencie.id === chosen && !isBlocked(c)) ?? null;

  async function reload(message: string | null) {
    setError(message);
    setChosen(null);
    setLoading(true);
    try {
      setData(await client.suggestions(matchId, role));
      if (message) setError(`${message} La liste est à jour.`);
    } catch (err) {
      // L'ancienne liste reste, avec le refus de l'API au-dessus.
      if (!message) setError(err instanceof ApiError ? err.message : "La liste n'a pas pu être lue.");
    } finally {
      setLoading(false);
    }
  }

  async function save() {
    if (!person || busy.current) return;
    busy.current = true;
    const force = isUnavailable(person);
    try {
      if (force) {
        setConfirming(true);
        const ok = await confirm({ title: `Choisir ${person.licencie.firstName} quand même ?`, description: `${person.reason}. Possible seulement si ${person.licencie.firstName} n'y va pas.`, confirmLabel: `Choisir ${person.licencie.firstName} quand même` });
        setConfirming(false);
        if (!ok) return;
      }
      setSaving(true);
      setError(null);
      const result = await client.assign(matchId, role, person.licencie.id, force ? { ignoreMatchConflict: true } : undefined);
      onAssigned(result);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        onStale();
        await reload(`${err.message.replace(/\.$/, "")}.`);
      } else setError(err instanceof ApiError ? err.message : "Affectation impossible pour l'instant.");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  const sections: { title: string; people: Candidate[]; empty?: string }[] = data
    ? [
        { title: "Recommandés", people: data.recommended, empty: "Personne à recommander pour ce poste" },
        { title: "Peut-être disponibles", people: data.available, empty: "Personne d'autre sans conflit connu" },
        { title: "Pas disponibles", people: data.unavailable },
      ]
    : [];
  const found = sections.map((section) => ({ ...section, shown: section.people.filter((c) => matchesSearch(search, c)) }));
  const nobody = search.trim() !== "" && found.every((section) => section.shown.length === 0);

  return (
    <>
      <Sheet
        open
        // Échap pendant la question ne ferme que la question.
        onClose={() => (confirming || saving ? undefined : onClose())}
        title={TABLE_ROLE_QUESTIONS[role]}
        description={[`${match.teamName ?? "Équipe"} ${against(true, match.opponentName)}`, officialSchedule(match.matchDatetime)?.toLowerCase()].filter(Boolean).join(", ")}
        footer={
          <div className="flex flex-col gap-2">
            <Button variant="primary" size="lg" loading={saving} disabled={!person || loading} onClick={() => void save()}>
              {person ? `Choisir ${person.licencie.firstName}` : "Choisir une personne"}
            </Button>
            {holder && !moved ? (
              <Button size="lg" disabled={saving} onClick={onRemove}>
                Retirer {holder.firstName}
              </Button>
            ) : null}
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          {slot && !moved ? (
            <div className="flex items-center gap-3">
              <PersonAvatar name={`${slot.licencie.firstName} ${slot.licencie.lastName}`} src={slot.licencie.photoUrl} />
              <p className="text-reflow min-w-0 flex-1">
                <span className="block text-sm text-muted">Tient ce poste</span>
                <span className="block font-semibold text-foreground">
                  {slot.licencie.firstName} {slot.licencie.lastName}
                </span>
                {slot.teams.length ? <span className="block text-sm text-muted">{slot.teams.map((t) => t.name).join(", ")}</span> : null}
                {slot.hasConflict && slot.conflictReason ? <span className="block text-sm font-medium text-danger">Conflit : {slot.conflictReason}</span> : null}
              </p>
            </div>
          ) : null}
          {before}
          <label className="relative block">
            <span className="sr-only">Chercher un nom ou une équipe</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
            <Input type="search" variant="soft" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Chercher quelqu'un" className="pl-11" />
          </label>

          {moved ? <Notice tone="warning">{`${current!.firstName} ${current!.lastName} tient maintenant ce poste.`}</Notice> : null}

          {error ? (
            <Notice tone="danger" live action={data === null && !loading ? <Button onClick={() => void reload(null)}>Réessayer</Button> : undefined}>
              {error}
            </Notice>
          ) : null}

          {loading ? (
            <div role="status" className="flex flex-col gap-4">
              <span className="sr-only">Lecture de la liste…</span>
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="size-9 rounded-full" />
                  <div className="flex flex-1 flex-col gap-2">
                    <Skeleton className="h-3.5 w-1/2" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : nobody ? (
            <p className="text-[15px] text-muted">Personne ne correspond à cette recherche.</p>
          ) : (
            found.map(({ title, people, shown, empty }) =>
              shown.length === 0 && (search.trim() || !empty) ? null : (
                <section key={title} aria-label={title}>
                  <h3 className="text-[15px] font-semibold text-muted">{title}</h3>
                  {people.length === 0 ? (
                    <p className="py-2 text-[15px] text-muted">{empty}</p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {shown.map((c) => (
                        <CandidateRow key={c.licencie.id} candidate={c} group={group} checked={c.licencie.id === chosen} disabled={saving} onChoose={() => setChosen(c.licencie.id)} />
                      ))}
                    </ul>
                  )}
                </section>
              ),
            )
          )}
        </div>
      </Sheet>
      {confirmDialog}
    </>
  );
}

function CandidateRow({ candidate, group, checked, disabled, onChoose }: { candidate: Candidate; group: string; checked: boolean; disabled: boolean; onChoose: () => void }) {
  const unavailable = isUnavailable(candidate);
  const blocked = isBlocked(candidate);
  const teams = candidate.teams.map((t) => t.name).join(", ");
  const why = unavailable ? candidate.reason : candidate.isCurrentHolder ? "Déjà à ce poste" : candidate.reasons.map((reason) => reason.label).join(", ");
  return (
    <li>
      <label className={cn("flex min-h-[60px] items-center gap-3 py-3", blocked ? "cursor-default" : "cursor-pointer")}>
        <PersonAvatar name={fullName(candidate)} src={candidate.licencie.photoUrl} className={unavailable ? "opacity-60" : undefined} />
        <span className="text-reflow min-w-0 flex-1">
          <span className={cn("block text-base font-semibold tracking-[-0.02em]", blocked ? "text-muted" : "text-foreground")}>{fullName(candidate)}</span>
          {teams ? <span className="block text-sm text-muted">{teams}</span> : null}
          {why ? <span className={cn("block text-sm", unavailable ? "font-medium text-warning" : "text-muted")}>{why}</span> : null}
        </span>
        {blocked ? null : (
          <>
            <input type="radio" name={group} checked={checked} disabled={disabled} onChange={onChoose} className="peer sr-only" />
            <Mark checked={checked} />
          </>
        )}
      </label>
    </li>
  );
}
