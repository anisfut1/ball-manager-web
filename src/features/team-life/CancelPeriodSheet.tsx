"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox, Field, FormMessage, Input } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { ListSkeleton } from "@/components/ui/Skeleton";
import type { TrainingPeriodDto } from "@/lib/api/teamLife";
import { addDaysToDateString } from "@/lib/timezone";
import { dayOf, timeOf } from "./labels";
import type { TeamLifeClient } from "./team-life-client";

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/**
 * « Annuler une période » (vacances) : une équipe, plusieurs, ou tout le club
 * pour un admin. Les séances concernées sont montrées avant ; les familles
 * reçoivent une seule notification (côté serveur).
 */
export function CancelPeriodSheet({ client, teamId, today, timezone, onClose, onDone }: { client: TeamLifeClient; teamId: string; today: string; timezone: string; onClose: () => void; onDone: (count: number) => void }) {
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(() => addDaysToDateString(today, 13));
  const [reason, setReason] = useState("");
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set([teamId]));
  const [preview, setPreview] = useState<{ key: string; data: TrainingPeriodDto | null; error: string | null } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const key = `${from}|${to}`;
  const invalid = !from || !to ? "Choisir les deux dates." : to < from ? "La date de fin doit être après la date de début." : null;
  useEffect(() => {
    if (invalid) return;
    let cancelled = false;
    client
      .previewPeriod(from, to)
      .then((data) => !cancelled && setPreview({ key, data, error: null }))
      .catch((err: unknown) => !cancelled && setPreview({ key, data: null, error: err instanceof Error ? err.message : "Chargement impossible." }));
    return () => {
      cancelled = true;
    };
  }, [client, from, invalid, key, to]);

  // Jamais les séances d'une période précédente : le bouton annulerait autre chose que ce qui est affiché.
  const current = !invalid && preview?.key === key ? preview : null;
  const teams = [...(current?.data?.teams ?? [])].sort((a, b) => a.team.name.localeCompare(b.team.name, "fr", { numeric: true }));
  const selected = teams.filter((t) => chosen.has(t.team.id) && t.sessions.length > 0);
  const count = selected.reduce((n, t) => n + t.sessions.length, 0);
  const allChosen = teams.length > 0 && teams.every((t) => chosen.has(t.team.id));

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      const result = await client.cancelPeriod({ from, to, teamIds: selected.map((t) => t.team.id), reason: reason.trim() || null });
      onDone(result.teams.reduce((n, t) => n + t.sessions.length, 0));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Annulation impossible.");
      setSaving(false);
    }
  }

  const toggle = (id: string) =>
    setChosen((ids) => {
      const next = new Set(ids);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <Sheet
      open
      onClose={onClose}
      title="Annuler une période"
      description="Par exemple pour les vacances"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose}>
            Retour
          </Button>
          <Button variant="danger" disabled={count === 0} loading={saving} onClick={() => void submit()}>
            {count === 0 ? "Aucune séance à annuler" : `Annuler ${plural(count, "séance")}${selected.length > 1 ? ` de ${selected.length} équipes` : ""}`}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Du">{(props) => <Input type="date" {...props} min={today} value={from} onChange={(e) => setFrom(e.target.value)} />}</Field>
          <Field label="Au (inclus)">{(props) => <Input type="date" {...props} min={from || today} value={to} onChange={(e) => setTo(e.target.value)} />}</Field>
        </div>
        <Field label="Motif" optional hint="Visible par les familles dans le planning">
          {(props) => <Input {...props} value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />}
        </Field>

        {invalid ? (
          <FormMessage tone="danger">{invalid}</FormMessage>
        ) : !current ? (
          <ListSkeleton rows={3} />
        ) : current.error ? (
          <FormMessage tone="danger">{current.error}</FormMessage>
        ) : teams.length > 1 ? (
          <section aria-label="Équipes concernées" className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-medium text-foreground">Équipes concernées</h3>
              <Button variant="ghost" size="sm" onClick={() => setChosen(allChosen ? new Set() : new Set(teams.map((t) => t.team.id)))}>
                {allChosen ? "Tout décocher" : "Tout cocher"}
              </Button>
            </div>
            <ul className="divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface-raised px-3">
              {teams.map((t) => (
                <li key={t.team.id}>
                  <Checkbox label={t.team.name} description={t.sessions.length ? plural(t.sessions.length, "séance") : "Aucune séance"} checked={chosen.has(t.team.id)} onChange={() => toggle(t.team.id)} />
                </li>
              ))}
            </ul>
          </section>
        ) : count > 0 ? (
          <section aria-label="Séances concernées" className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-foreground">{plural(count, "séance")} {count > 1 ? "seront annulées" : "sera annulée"}</h3>
            <ul className="divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface-raised">
              {selected[0]!.sessions.map((s) => (
                <li key={s.id} className="flex flex-wrap justify-between gap-x-3 px-3 py-2.5 text-sm text-foreground">
                  <span className="first-letter:uppercase">
                    {dayOf(s.startsAt, timezone)} · {timeOf(s.startsAt, timezone)}
                  </span>
                  {s.responses ? <span className="type-meta">{s.responses > 1 ? `${s.responses} réponses reçues` : "1 réponse reçue"}</span> : null}
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <p className="type-meta">Aucune séance à venir sur cette période.</p>
        )}
        {count > 0 ? <p className="type-meta">Une seule notification par personne. Chaque séance peut ensuite être rétablie.</p> : null}
        {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      </div>
    </Sheet>
  );
}
