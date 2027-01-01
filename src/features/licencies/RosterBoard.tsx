"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { LicencieDto } from "@/lib/api/licencies";
import type { TeamDto } from "@/lib/api/clubs";
import { ChevronDown, ChevronRight, GripVertical, Search } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage, Input, Select } from "@/components/ui/Field";
import { FilterBar } from "@/components/ui/FilterBar";
import { FilterOptions } from "@/components/ui/FilterOptions";
import { StatusBadge } from "@/components/ui/Badge";
import { Notice } from "@/components/ui/Notice";
import { EmptyState } from "@/components/ui/States";
import { PersonAvatar } from "@/components/ui/Avatar";
import { isCoachWithoutTeam, type PublicRoles } from "./public-roles";
import { roleWords } from "./role-words";
import { NO_TEAM, rosterFilters, rosterGroups, sortedTeams } from "./roster-groups";
import { useRosterView, type RosterFilter } from "./roster-view";
import { movedTeams, normalizedTeams, playerTeamNames, type PlayerTeams } from "./player-teams";
import { TeamCoachesSheet } from "./TeamCoachesSheet";
import { hasHiddenLicence, licenceNumberLabel, licenceSearchPlaceholder, matchesLicencieQuery } from "./licence-number";

const NONE: string[] = [];

/** Une personne : qui elle est, où elle joue, ses rôles ; son état seulement s'il manque quelque chose (plan 38). */
function PersonRow({ clubSlug, licencie, groupTeamId, teams, teamOptions, isAdmin, notInFbi, onOpenPerson, onAssignTeam }: {
  clubSlug: string;
  licencie: LicencieDto;
  /** Équipe sous laquelle la ligne est affichée : un joueur de deux équipes a une ligne dans chacune. */
  groupTeamId: string | null;
  teams: TeamDto[];
  isAdmin: boolean;
  teamOptions: { id: string; label: string }[];
  /** Absent du dernier export des licences validées. */
  notInFbi: boolean;
  onOpenPerson: () => void;
  onAssignTeam: (teamId: string | null) => void;
}) {
  const name = `${licencie.firstName} ${licencie.lastName}`;
  const otherTeams = groupTeamId === null ? [] : playerTeamNames(licencie, teams, groupTeamId);
  // Catégorie et sexe FFBB : repère pour choisir la bonne équipe (un club en a souvent plusieurs par âge).
  const detail = [licenceNumberLabel(licencie, "inline"), licencie.categoryLabel, licencie.sexe, otherTeams.length ? `aussi en ${otherTeams.join(", ")}` : null, ...roleWords(licencie, teams)].filter(Boolean).join(", ");
  const states: { label: string; tone: "neutral" | "warning" }[] = [
    ...(licencie.active ? [] : [{ label: "Inactif·ve", tone: "neutral" as const }]),
    ...(isCoachWithoutTeam(licencie, teams) ? [{ label: "Coach sans équipe", tone: "warning" as const }] : []),
    ...(licencie.active && licencie.reachable === false ? [{ label: "Pas connecté·e", tone: "warning" as const }] : []),
    ...(notInFbi ? [{ label: "Plus dans FBI", tone: "warning" as const }] : []),
  ];
  return (
    <div className="group flex items-center gap-3">
      {isAdmin ? <GripVertical aria-hidden className="hidden size-4 shrink-0 text-subtle opacity-60 group-hover:opacity-100 lg:block" /> : null}
      <Link href={`/c/${clubSlug}/joueurs/${licencie.id}`} onClick={onOpenPerson} className="row-link flex min-h-16 min-w-0 flex-1 items-center gap-3.5 py-3">
        <PersonAvatar name={name} src={licencie.photoUrl} />
        <span className="text-reflow flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
          <span className="min-w-0 flex-1 basis-48">
            <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{name}</span>
            <span className="block text-sm text-muted">{detail}</span>
          </span>
          {states.length ? (
            <span className="flex flex-wrap gap-x-4">
              {states.map((state) => (
                <StatusBadge key={state.label} size="sm" tone={state.tone}>
                  {state.label}
                </StatusBadge>
              ))}
            </span>
          ) : null}
        </span>
        <ChevronRight aria-hidden strokeWidth={1.75} className={cn("row-chevron size-[18px] shrink-0 text-subtle", isAdmin && "lg:hidden")} />
      </Link>
      {/* Téléphone : l'équipe se change dans la fiche, à un appui. */}
      {isAdmin ? (
        <span className="hidden w-44 shrink-0 lg:block">
          <Select aria-label={`Équipe principale de ${name}`} value={licencie.teamId ?? NO_TEAM} onChange={(e) => onAssignTeam(e.target.value === NO_TEAM ? null : e.target.value)}>
            <option value={NO_TEAM}>Sans équipe</option>
            {teamOptions.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>
        </span>
      ) : null}
    </div>
  );
}

/**
 * "Fais moi un truc ou jpeux glisser les cartes pr les mettre d'une equipe
 * a lautre" (demande du club, 2026-09-28) — glisser-déposer natif (HTML5
 * drag & drop, aucune dépendance ajoutée) entre les sections par équipe.
 * `isAdmin` uniquement (même verrou que `PATCH .../profile` côté API,
 * appelé ici pour CHAQUE déplacement — teamId est admin-only en écriture,
 * voir docs/LICENCIES.md côté ball-manager-back).
 *
 * Optimiste : la carte change de section IMMÉDIATEMENT au dépôt, annulé
 * (retour à l'état précédent) si l'appel API échoue — jamais un
 * déplacement visuel qui resterait affiché alors qu'il n'a pas été
 * réellement enregistré.
 */
export function RosterBoard({
  clubId,
  clubSlug,
  licencies,
  teams,
  isAdmin,
  notInFbiIds = NONE,
  add,
}: {
  clubId: string;
  clubSlug: string;
  licencies: LicencieDto[];
  teams: TeamDto[];
  isAdmin: boolean;
  /** Admin : fiches absentes du dernier export des licences validées de FBI. */
  notInFbiIds?: string[];
  /** « Ajouter une personne », à droite du filtre. */
  add?: ReactNode;
}) {
  const router = useRouter();
  const [items, setItems] = useState(licencies);
  // Resynchronise l'état local sur les props fraîches après un
  // `router.refresh()` (déplacement ou répartition automatique) — mise à
  // jour PENDANT le rendu (jamais dans un Effect, voir la doc React
  // "Adjusting state when a prop changes") : sans ça, `items` resterait
  // figé sur le snapshot initial du montage.
  const [prevLicencies, setPrevLicencies] = useState(licencies);
  if (licencies !== prevLicencies) {
    setPrevLicencies(licencies);
    setItems(licencies);
  }
  const [isPending, startTransition] = useTransition();
  const [dragged, setDragged] = useState<{ licencieId: string; from: string | null } | null>(null);
  const [dragOverTeamId, setDragOverTeamId] = useState<string | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [autoAssignStatus, setAutoAssignStatus] = useState<string | null>(null);
  const [view, setView] = useRosterView(clubSlug);
  // Pendant une recherche ou un filtre, les équipes concernées sont ouvertes ; celles qu'on réduit alors ne changent pas la vue habituelle.
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [confirm, confirmDialog] = useConfirm();
  const [coachesOf, setCoachesOf] = useState<{ id: string; title: string } | null>(null);

  async function handleAutoAssign(count: number) {
    const ok = await confirm({ title: `Répartir ${count} personne${count > 1 ? "s" : ""} ?`, description: "Chacune rejoint la première équipe de sa catégorie et de son sexe. Celles dont la catégorie est inconnue restent sans équipe.", confirmLabel: "Répartir" });
    if (!ok) return;
    setError(null);
    setAutoAssignStatus(null);
    startTransition(async () => {
      try {
        const result = await browserApi.licencies.autoAssignTeams(clubId);
        setAutoAssignStatus(
          result.total === 0
            ? "Aucune personne sans équipe n'a de catégorie connue."
            : `${result.assigned} sur ${result.total} ont rejoint une équipe.${result.skipped > 0 ? ` ${result.skipped} à placer à la main.` : ""}`,
        );
        router.refresh();
      } catch (e) {
        setAutoAssignStatus(e instanceof ApiError ? e.message : "Répartition automatique impossible.");
      }
    });
  }

  /**
   * Partagée par le glisser-déposer ET le sélecteur d'équipe par ligne
   * (demande du club, 2026-09-28 : "met moi un esepce de selecteur pour
   * changer les gens dequipes ce sera bcp plus simple" — plus fiable que le
   * glisser-déposer, notamment au clavier/tactile). Optimiste : la carte
   * change de section IMMÉDIATEMENT, annulé si l'appel API échoue.
   */
  function assignTeam(licencieId: string, teamId: string | null) {
    const licencie = items.find((l) => l.id === licencieId);
    if (!licencie || licencie.teamId === teamId) return;
    // Une de ses autres équipes devient la principale : on échange, l'ancienne principale n'est pas perdue.
    const swap = teamId !== null && licencie.extraTeamIds.includes(teamId) ? normalizedTeams(teamId, [...(licencie.teamId ? [licencie.teamId] : []), ...licencie.extraTeamIds]) : null;
    saveTeams(licencie, swap ?? normalizedTeams(teamId, licencie.extraTeamIds), swap ?? { teamId });
  }

  function saveTeams(licencie: LicencieDto, next: PlayerTeams, body: Partial<PlayerTeams>) {
    const previous = items;
    setError(null);
    setItems(items.map((l) => (l.id === licencie.id ? { ...l, ...next } : l)));

    startTransition(async () => {
      try {
        await browserApi.licencies.updateProfile(clubId, licencie.id, body);
        router.refresh();
      } catch (e) {
        setItems(previous);
        setError(e instanceof ApiError ? e.message : "Déplacement impossible.");
      }
    });
  }

  /** Rôles enregistrés par le panneau : la ligne suit tout de suite, la page se relit derrière. */
  function applyRoles(licencieId: string, roles: PublicRoles & Partial<PlayerTeams>) {
    setItems((current) => current.map((l) => (l.id === licencieId ? { ...l, ...roles } : l)));
    startTransition(() => router.refresh());
  }

  function handleDrop(teamId: string | null) {
    setDragOverTeamId(undefined);
    if (!isAdmin || !dragged) return;
    setDragged(null);
    const licencie = items.find((l) => l.id === dragged.licencieId);
    const next = licencie ? movedTeams(licencie, dragged.from, teamId) : null;
    if (!licencie || !next) return;
    // Depuis l'équipe principale, seule celle-ci change ; depuis une autre équipe, seulement les autres.
    saveTeams(licencie, next, next.teamId === licencie.teamId ? { extraTeamIds: next.extraTeamIds } : { teamId });
  }

  // Retour d'une fiche (`#joueur-…`) : sa ligne n'existe qu'une fois son équipe rouverte, le navigateur ne la trouve pas seul.
  const returned = useRef(false);
  useEffect(() => {
    if (returned.current || !window.location.hash.startsWith("#joueur-")) return;
    const row = document.getElementById(window.location.hash.slice(1)) ?? document.querySelector(`[data-joueur="${CSS.escape(window.location.hash.slice("#joueur-".length))}"]`);
    if (!row) return;
    returned.current = true;
    row.scrollIntoView({ block: "center" });
  }, [view]);

  const groups = rosterGroups(items, teams);
  const teamOptions = sortedTeams(teams);
  const filters = rosterFilters(notInFbiIds);
  const filter = (isAdmin ? filters.find((f) => f.key === view.filter) : undefined) ?? filters[0]!;
  const gone = new Set(notInFbiIds);
  const narrowed = view.query.trim() !== "" || filter.key !== "all";
  const rowsOf = (people: LicencieDto[]) => people.filter((l) => filter.test(l) && matchesLicencieQuery(l, view.query));
  const shown = groups.map((group) => ({ group, rows: rowsOf(group.people) })).filter(({ rows }) => !narrowed || rows.length > 0);
  // À la première visite, la première équipe est ouverte : on voit tout de suite des noms.
  const opened = view.open ?? (shown[0] ? [shown[0].group.key] : []);
  const isOpen = (key: string) => (narrowed ? !collapsed.includes(key) : opened.includes(key));
  const allOpen = shown.every(({ group }) => isOpen(group.key));

  function toggleGroup(key: string) {
    const without = (keys: string[]) => keys.filter((k) => k !== key);
    if (narrowed) setCollapsed((keys) => (keys.includes(key) ? without(keys) : [...keys, key]));
    else setView({ open: isOpen(key) ? without(opened) : [...opened, key] });
  }

  function toggleAll() {
    const keys = shown.map(({ group }) => group.key);
    if (narrowed) setCollapsed(allOpen ? keys : []);
    else setView({ open: allOpen ? [] : keys });
  }

  /** Changer de recherche ou de filtre rouvre toutes les équipes concernées. */
  function narrow(patch: { query?: string; filter?: RosterFilter }) {
    setCollapsed([]);
    setView(patch);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <label className="relative block min-w-0 md:w-80">
          <span className="sr-only">Rechercher une personne</span>
          <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
          <Input type="search" variant="soft" value={view.query} onChange={(e) => narrow({ query: e.target.value })} placeholder={licenceSearchPlaceholder(items)} className="h-[50px] rounded-full bg-surface-raised pl-11 md:h-[46px]" />
        </label>
        <div className="flex min-w-0 items-center gap-2 md:flex-1">
          {isAdmin ? (
            <div className="min-w-0 flex-1 md:flex-none">
              <FilterBar label={filter.label} onReset={filter.key === "all" ? undefined : () => narrow({ filter: "all" })} resetHref={null}>
                {(close) => <FilterOptions label="Qui montrer" value={filter.key} options={filters.map((f) => ({ value: f.key, label: f.label, count: items.filter(f.test).length })).filter((o) => o.count > 0 || o.value === filter.key)} onDone={close} onChange={(key) => narrow({ filter: key })} />}
              </FilterBar>
            </div>
          ) : null}
          {add}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 px-1">
        <div className="text-reflow min-w-0 flex-1 basis-64 text-[15px] text-muted">
          {filter.key === "gone" ? <p>Ces personnes ne sont plus dans les licences validées de FBI. Rien n&apos;a été supprimé : retirez celles qui ont quitté le club.</p> : null}
          {hasHiddenLicence(items) ? <p>Le n° de licence de certaines fiches est masqué pour votre rôle : on les trouve par leur nom.</p> : null}
          {isAdmin && !narrowed ? <p className="hidden lg:block">Glissez une personne d&apos;une équipe à l&apos;autre, même fermée, ou choisissez l&apos;équipe sur sa ligne.</p> : null}
        </div>
        {shown.length > 1 ? (
          <button type="button" onClick={toggleAll} className="focus-ring min-h-11 rounded-full text-[15px] font-medium text-muted hover:text-foreground">
            {allOpen ? "Tout fermer" : "Tout ouvrir"}
          </button>
        ) : null}
      </div>
      {autoAssignStatus ? (
        <Notice tone="info" live>
          {autoAssignStatus}
        </Notice>
      ) : null}
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}

      {shown.length === 0 ? <EmptyState compact title={view.query.trim() ? "Personne ne correspond à cette recherche" : "Plus personne dans ce filtre"} action={<Button onClick={() => narrow({ query: "", filter: "all" })}>Tout afficher</Button>} /> : null}
      <div className="flex flex-col gap-3">
        {shown.map(({ group, rows }) => {
          const open = isOpen(group.key);
          const isOver = dragOverTeamId === group.teamId;
          const bodyId = `equipe-${group.key}`;
          const coaches = group.teamId === null ? (group.people.length ? "À placer dans une équipe" : "Tout le monde a une équipe") : group.coaches.length ? `${group.coaches.length > 1 ? "Coachs" : "Coach"} : ${group.coaches.join(", ")}` : "Aucun coach";
          return (
            <section
              key={group.key}
              aria-label={group.title}
              onDragOver={
                isAdmin
                  ? (e) => {
                      e.preventDefault();
                      setDragOverTeamId(group.teamId);
                    }
                  : undefined
              }
              onDragLeave={isAdmin ? () => setDragOverTeamId((current) => (current === group.teamId ? undefined : current)) : undefined}
              onDrop={isAdmin ? () => handleDrop(group.teamId) : undefined}
              className={cn("surface-card overflow-hidden px-5 transition-shadow sm:px-6", isOver && "shadow-[inset_0_0_0_2px_var(--foreground)]")}
            >
              <div className="flex items-center gap-2">
                <h2 className="min-w-0 flex-1">
                  <button type="button" aria-expanded={open} aria-controls={open ? bodyId : undefined} onClick={() => toggleGroup(group.key)} className="focus-ring flex min-h-[68px] w-full items-center gap-3 py-3 text-left">
                    <span className="text-reflow min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className="text-[19px] font-semibold tracking-[-0.03em] text-foreground">{group.title}</span>
                        <span className="type-numeric text-sm font-normal text-muted">{narrowed ? `${rows.length} sur ${group.people.length}` : group.people.length}</span>
                      </span>
                      <span className="block text-sm font-normal text-muted">{[coaches, group.notConnected && !narrowed ? `${group.notConnected} pas connecté·e${group.notConnected > 1 ? "s" : ""}` : null].filter(Boolean).join(", ")}</span>
                    </span>
                    <ChevronDown aria-hidden className={cn("size-[18px] shrink-0 text-subtle transition-transform duration-150", open && "rotate-180")} />
                  </button>
                </h2>
                {isAdmin && group.teamId !== null ? (
                  <Button className="shrink-0" aria-label={`Coachs : ${group.title}`} onClick={() => setCoachesOf({ id: group.teamId!, title: group.title })}>
                    Coachs
                  </Button>
                ) : null}
              </div>
              {isAdmin && group.teamId === null && group.people.length > 0 ? (
                <Button className="mb-4" onClick={() => void handleAutoAssign(group.people.length)} loading={isPending}>
                  {isPending ? "Répartition en cours…" : "Répartir par catégorie"}
                </Button>
              ) : null}
              {!open ? null : rows.length === 0 ? (
                <p id={bodyId} className="border-t border-border py-5 text-[15px] text-muted">
                  Personne pour l&apos;instant.
                  {/* On ne glisse pas au doigt. */}
                  {isAdmin ? <span className="hidden lg:inline"> Glissez quelqu&apos;un ici.</span> : null}
                </p>
              ) : (
                <ul id={bodyId} className="divide-y divide-border border-t border-border">
                  {rows.map((licencie) => (
                    <li
                      key={licencie.id}
                      // Une seule ligne porte l'ancre : celle de l'équipe principale (ou la seule).
                      id={group.teamId === licencie.teamId || group.teamId === null ? `joueur-${licencie.id}` : undefined}
                      data-joueur={licencie.id}
                      draggable={isAdmin}
                      onDragStart={isAdmin ? () => setDragged({ licencieId: licencie.id, from: group.teamId }) : undefined}
                      onDragEnd={isAdmin ? () => setDragged(null) : undefined}
                      className={cn("scroll-mt-32", isAdmin && "lg:cursor-grab lg:active:cursor-grabbing")}
                    >
                      <PersonRow
                        clubSlug={clubSlug}
                        licencie={licencie}
                        groupTeamId={group.teamId}
                        teams={teams}
                        teamOptions={teamOptions}
                        isAdmin={isAdmin}
                        notInFbi={licencie.active && gone.has(licencie.id)}
                        // Ouverte par une recherche : l'équipe le reste au retour de la fiche.
                        onOpenPerson={() => (opened.includes(group.key) ? undefined : setView({ open: [...opened, group.key] }))}
                        onAssignTeam={(teamId) => assignTeam(licencie.id, teamId)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      {coachesOf ? <TeamCoachesSheet clubId={clubId} team={coachesOf} people={items} teams={teams} onClose={() => setCoachesOf(null)} onSaved={applyRoles} /> : null}
      {confirmDialog}
    </div>
  );
}
