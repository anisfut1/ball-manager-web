"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Sheet } from "@/components/ui/Sheet";
import { PostGrid, PostTile } from "@/features/tables/PostTiles";
import { TABLE_ROLES, TABLE_ROLE_LABELS, TABLE_ROLE_OFFERS } from "@/features/tables/role-labels";
import { calledOffLabel, conflictSlots, missingRoles, slotOf } from "@/features/tables/table-weeks";
import { longDay, timeOf } from "@/features/team-life/labels";
import { ApiError } from "@/lib/api/client";
import { deletePublicTableAssignment, putPublicTableAssignment, type PublicTableAssignmentsForMatchDto, type TableAssignmentRole } from "@/lib/api/publicTables";
import { saturdayOfWeek } from "@/lib/timezone";
import { useSay } from "@/lib/ui/tone";
import { against } from "@/lib/ui/against";
import { displayName } from "@/lib/ui/display-name";

/** Une personne que ce navigateur peut inscrire : chacune avec son propre jeton. La première est celle qui est affichée. */
export interface TablePerson {
  id: string;
  firstName: string;
  token: string;
}

const holds = (match: PublicTableAssignmentsForMatchDto, personId: string) => TABLE_ROLES.filter((role) => slotOf(match, role)?.licencie.id === personId);

/**
 * Postes d'un match, vus par un joueur ou un parent (plan 42) : « + » demande confirmation, pour la bonne personne de la
 * famille ; toucher un poste de la famille le libère ; celui de quelqu'un d'autre se lit seulement. Jamais de suggestion
 * pour un tiers : le flux public n'est que de l'auto-affectation.
 */
export function PublicMatchPosts({ clubSlug, people, timezone, match, matches, onChanged, onStale }: { clubSlug: string; people: readonly [TablePerson, ...TablePerson[]]; timezone: string; match: PublicTableAssignmentsForMatchDto; /** Tous les matchs lus : ce que chacun tient déjà cette semaine-là. */ matches: readonly PublicTableAssignmentsForMatchDto[]; onChanged: (message: string) => void; /** Relire sans rien annoncer. */ onStale: () => void }) {
  const [offer, setOffer] = useState<TableAssignmentRole | null>(null);
  const [removing, setRemoving] = useState<TableAssignmentRole | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const me = people[0];

  async function remove(role: TableAssignmentRole, person: TablePerson) {
    const own = person.id === me.id;
    const ok = await confirm({
      title: own ? "Te retirer de cette table ?" : `Retirer ${person.firstName} de cette table ?`,
      description: `Le poste de ${TABLE_ROLE_LABELS[role].toLowerCase()} redevient libre, quelqu'un d'autre pourra le prendre.`,
      confirmLabel: own ? "Me retirer" : `Retirer ${person.firstName}`,
    });
    if (!ok) return;
    setRemoving(role);
    setError(null);
    try {
      await deletePublicTableAssignment(clubSlug, person.token, match.match.id, role);
      onChanged("Poste libéré");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Retrait impossible pour l'instant.");
    } finally {
      setRemoving(null);
    }
  }

  // Un seul poste par personne et par match : l'API refuse le second. Tant que quelqu'un de la famille est libre, « + » reste.
  const canOffer = people.some((person) => holds(match, person.id).length === 0);
  // Reporté ou annulé : la carte dit qui était prévu, il n'y a rien à faire.
  if (calledOffLabel(match)) return null;

  return (
    <>
      <PostGrid conflicts={conflictSlots(match)} error={error ? <FormMessage tone="danger">{error}</FormMessage> : null}>
        {TABLE_ROLES.map((role) => {
          const slot = slotOf(match, role);
          const person = slot ? people.find((p) => p.id === slot.licencie.id) : undefined;
          const skipped = role === "REFEREE" && match.refereeNotNeeded && !slot;
          const post = TABLE_ROLE_LABELS[role].toLowerCase();
          const press = skipped ? undefined : person ? () => void remove(role, person) : !slot && canOffer ? () => setOffer(role) : undefined;
          return <PostTile key={role} role={role} slot={slot} mine={person?.id === me.id} skipped={skipped} busy={removing === role} action={person ? `${person.id === me.id ? "Me retirer" : `Retirer ${person.firstName}`}, poste de ${post}` : `Tenir ce poste, ${post}`} onPress={press} />;
        })}
      </PostGrid>
      {!canOffer && missingRoles(match).length ? <p className="text-reflow text-sm text-muted">Tu tiens déjà un poste sur ce match. Pour en changer, retire-toi d&apos;abord.</p> : null}
      {offer ? <OfferSheet clubSlug={clubSlug} people={people} timezone={timezone} role={offer} match={match} matches={matches} onClose={() => setOffer(null)} onChanged={onChanged} onStale={onStale} /> : null}
      {confirmDialog}
    </>
  );
}

/** « Tenir la marque ? » : pour qui, ce que la personne tient déjà, et « Je m'en occupe ». */
function OfferSheet({ clubSlug, people, timezone, role, match, matches, onClose, onChanged, onStale }: { clubSlug: string; people: readonly [TablePerson, ...TablePerson[]]; timezone: string; role: TableAssignmentRole; match: PublicTableAssignmentsForMatchDto; matches: readonly PublicTableAssignmentsForMatchDto[]; onClose: () => void; onChanged: (message: string) => void; onStale: () => void }) {
  const [chosen, setChosen] = useState((people.find((p) => holds(match, p.id).length === 0) ?? people[0]).id);
  const [saving, setSaving] = useState(false);
  /** Refus de l'API ; `force` : son équipe joue à ce moment, la personne peut quand même tenir la table. */
  const [refusal, setRefusal] = useState<{ message: string; force: boolean } | null>(null);
  const say = useSay();
  const person = people.find((p) => p.id === chosen) ?? people[0];
  const own = person.id === people[0].id;
  const already = holds(match, person.id)[0];
  const at = match.match.matchDatetime;
  const week = at ? saturdayOfWeek(at, timezone) : null;
  const others = matches
    .filter((m) => m.match.id !== match.match.id && !calledOffLabel(m) && m.match.matchDatetime !== null && saturdayOfWeek(m.match.matchDatetime, timezone) === week)
    .flatMap((m) => holds(m, person.id).map((r) => `${TABLE_ROLE_LABELS[r]}, ${longDay(m.match.matchDatetime!, timezone).toLowerCase()} à ${timeOf(m.match.matchDatetime!, timezone)}`));

  /** La personne est celle du toucher : un « quand même » ne vise jamais quelqu'un d'autre. */
  async function take(person: TablePerson, force: boolean) {
    setSaving(true);
    setRefusal(null);
    try {
      await putPublicTableAssignment(clubSlug, person.token, match.match.id, role, undefined, force);
      onChanged(`C'est noté${person.id === people[0].id ? "" : ` pour ${person.firstName}`} : ${TABLE_ROLE_LABELS[role].toLowerCase()}`);
      onClose();
    } catch (err) {
      const conflict = err instanceof ApiError && err.status === 409;
      // Son équipe joue sur ce créneau (retour du club, 2026-10-08) : avertissement, mais il peut ne pas jouer et faire la table.
      const canForce = err instanceof ApiError && err.code === "MATCH_CONFLICT";
      setRefusal({ message: err instanceof ApiError ? err.message.replace(/\.$/, "") : "L'inscription n'est pas partie. Vérifie ta connexion, puis réessaie", force: canForce });
      if (conflict && !canForce) onStale();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open
      side="bottom"
      onClose={() => (saving ? undefined : onClose())}
      title={TABLE_ROLE_OFFERS[role]}
      description={
        <>
          {match.match.teamName ?? "Équipe"} {against(true, match.match.opponentName)}
          <br />
          {[at ? `${longDay(at, timezone)}, ${timeOf(at, timezone)}` : "Date à confirmer", displayName(match.match.venueLabel)].filter(Boolean).join(", ")}
        </>
      }
      footer={
        <div className="flex flex-col gap-1">
          <Button variant="primary" size="lg" loading={saving} disabled={Boolean(already)} onClick={() => void take(person, refusal?.force ?? false)}>
            {refusal?.force ? (own ? "Me positionner quand même" : `Choisir ${person.firstName} quand même`) : "Je m'en occupe"}
          </Button>
          <Button variant="ghost" size="lg" disabled={saving} onClick={onClose}>
            Plus tard
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        {people.length > 1 ? (
          <ChoiceSegments
            label="Pour qui ?"
            value={chosen}
            disabled={saving}
            onChange={(next) => {
              setChosen(next);
              setRefusal(null);
            }}
            items={people.map((p) => ({ value: p.id, label: p.firstName }))}
          />
        ) : (
          <p className="text-foreground">Pour {person.firstName}</p>
        )}
        {already ? (
          <Notice tone="info">
            {person.firstName} tient déjà un poste sur ce match : {TABLE_ROLE_LABELS[already].toLowerCase()}.
          </Notice>
        ) : others.length ? (
          <div className="rounded-[var(--radius-md)] bg-surface-raised px-4 py-3">
            <p className="text-sm text-muted">La même semaine, {person.firstName} tient déjà</p>
            {others.map((text) => (
              <p key={text} className="text-reflow font-semibold text-foreground">
                {text}
              </p>
            ))}
          </div>
        ) : null}
        {refusal ? (
          <Notice tone={refusal.force ? "warning" : "danger"} live>
            {refusal.message}
            {refusal.force ? `. ${own ? say("Si tu ne joues pas ce match, tu peux quand même faire la table.", "Si vous ne jouez pas ce match, vous pouvez quand même faire la table.") : `Possible seulement si ${person.firstName} ne joue pas ce match.`}` : "."}
          </Notice>
        ) : null}
      </div>
    </Sheet>
  );
}
