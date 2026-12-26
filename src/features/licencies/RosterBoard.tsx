"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { LicencieDto } from "@/lib/api/licencies";
import type { TeamDto } from "@/lib/api/clubs";
import { ChevronDown, ChevronsDownUp, ChevronsUpDown, GripVertical, Megaphone, Search, Shirt, Trash2, UserCog, UserX, Wand2 } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { Button, IconButton } from "@/components/ui/Button";
import { FormMessage, Input, Select } from "@/components/ui/Field";
import { StatusBadge } from "@/components/ui/Badge";
import { Notice } from "@/components/ui/Notice";
import { EmptyState } from "@/components/ui/States";
import { PersonAvatar } from "@/components/ui/Avatar";
import type { PublicRoles } from "./public-roles";
import { RoleBadges } from "./RolesCard";
import { NO_TEAM, rosterFilters, rosterGroups, sortedTeams } from "./roster-groups";
import { useRosterView, type RosterFilter } from "./roster-view";
import { movedTeams, normalizedTeams, playerTeamNames, type PlayerTeams } from "./player-teams";
import { TeamCoachesSheet } from "./TeamCoachesSheet";
import { RolesSheet } from "./RolesSheet";
import { hasHiddenLicence, licenceNumberLabel, licenceSearchPlaceholder, matchesLicencieQuery } from "./licence-number";

const NONE: string[] = [];

function LicencieCard({
  clubSlug,
  licencie,
  groupTeamId,
  teams,
  teamOptions,
  isAdmin,
  notInFbi,
  onOpenPerson,
  onAssignTeam,
  onEditRoles,
  isConfirmingDelete,
  onRequestDelete,
  onConfirmDelete,
  onCancelDelete,
}: {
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
  onEditRoles: () => void;
  isConfirmingDelete: boolean;
  onRequestDelete: () => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
}) {
  const name = `${licencie.lastName} ${licencie.firstName}`;
  const otherTeams = playerTeamNames(licencie, teams, groupTeamId);
  return (
    <div className="group flex flex-col gap-2 px-3 py-2.5 transition-colors duration-150 hover:bg-surface sm:flex-row sm:items-center sm:gap-3 sm:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {isAdmin ? <GripVertical aria-hidden className="hidden size-4 shrink-0 text-subtle opacity-60 group-hover:opacity-100 sm:block" /> : null}
        <Link href={`/c/${clubSlug}/joueurs/${licencie.id}`} onClick={onOpenPerson} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md">
          <PersonAvatar name={name} src={licencie.photoUrl} />
          <span className="flex min-w-0 flex-col">
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="min-w-0 truncate text-sm font-medium text-foreground">{name}</span>
              {!licencie.active ? (
                <StatusBadge tone="neutral" size="sm">
                  Inactif·ve
                </StatusBadge>
              ) : null}
              {groupTeamId !== null && otherTeams.length ? (
                <StatusBadge size="sm" tone="neutral" icon={<Shirt />}>
                  Aussi en {otherTeams.join(", ")}
                </StatusBadge>
              ) : null}
              <RoleBadges roles={licencie} teams={teams} />
              {licencie.active && licencie.reachable === false ? (
                <StatusBadge size="sm" tone="neutral">
                  Pas connecté
                </StatusBadge>
              ) : null}
              {notInFbi ? (
                <StatusBadge size="sm" tone="warning">
                  Plus dans FBI
                </StatusBadge>
              ) : null}
            </span>
            {/* Catégorie/sexe FFBB — repère pour choisir la bonne équipe (un club a souvent plusieurs équipes par catégorie, ex. SM1/SM2/SF). */}
            <span className="type-meta truncate">
              <span className="type-numeric">{licenceNumberLabel(licencie, "inline")}</span>
              {licencie.categoryLabel || licencie.sexe ? ` · ${[licencie.categoryLabel, licencie.sexe].filter(Boolean).join(" · ")}` : ""}
            </span>
          </span>
        </Link>
      </div>
      {isAdmin ? (
        <div className="flex shrink-0 flex-wrap items-center gap-1 pl-12 sm:flex-nowrap sm:pl-0">
          {isConfirmingDelete ? (
            <span className="flex items-center gap-1.5" role="group" aria-label={`Confirmer la suppression de ${name}`}>
              <Button variant="danger" size="sm" onClick={onConfirmDelete}>
                Confirmer
              </Button>
              <Button variant="secondary" size="sm" onClick={onCancelDelete}>
                Annuler
              </Button>
            </span>
          ) : (
            <>
              <span className="w-44 sm:w-36 2xl:w-44">
                <Select
                  aria-label={`Équipe principale de ${name}`}
                  value={licencie.teamId ?? NO_TEAM}
                  onChange={(e) => onAssignTeam(e.target.value === NO_TEAM ? null : e.target.value)}
                  className="h-9 text-[13px] sm:h-9 sm:text-[13px]"
                >
                  <option value={NO_TEAM}>Sans équipe</option>
                  {teamOptions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </span>
              <Button variant="ghost" size="sm" icon={<UserCog />} onClick={onEditRoles} aria-label={`Équipes et rôles : ${name}`}>
                Équipes et rôles
              </Button>
              <IconButton label="Supprimer ce licencié" variant="danger-ghost" size="sm" onClick={onRequestDelete}>
                <Trash2 />
              </IconButton>
            </>
          )}
        </div>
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
}: {
  clubId: string;
  clubSlug: string;
  licencies: LicencieDto[];
  teams: TeamDto[];
  isAdmin: boolean;
  /** Admin : fiches absentes du dernier export des licences validées de FBI. */
  notInFbiIds?: string[];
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
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [view, setView] = useRosterView(clubSlug);
  // Pendant une recherche ou un filtre, les équipes concernées sont ouvertes ; celles qu'on réduit alors ne changent pas la vue habituelle.
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [rolesFor, setRolesFor] = useState<LicencieDto | null>(null);
  const [coachesOf, setCoachesOf] = useState<{ id: string; title: string } | null>(null);

  function handleAutoAssign() {
    setError(null);
    setAutoAssignStatus(null);
    startTransition(async () => {
      try {
        const result = await browserApi.licencies.autoAssignTeams(clubId);
        setAutoAssignStatus(
          result.total === 0
            ? "Aucun·e licencié·e sans équipe avec une catégorie connue."
            : `${result.assigned} licencié·e·s affecté·e·s automatiquement sur ${result.total} sans équipe${result.skipped > 0 ? ` (${result.skipped} restent sans équipe correspondante, à traiter à la main)` : ""}.`,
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

  /**
   * "faut aussi un bouton pour supprimer un licencié" (demande du club,
   * 2026-09-28) — suppression DÉFINITIVE (voir docs/LICENCIES.md côté
   * ball-manager-back : sûre sans condition, jamais de perte d'historique
   * de match). Confirmation obligatoire (voir `LicencieCard`) avant cet
   * appel, jamais un clic unique irréversible.
   */
  function handleDelete(licencieId: string) {
    setConfirmingDeleteId(null);
    const previous = items;
    setError(null);
    setItems(items.filter((l) => l.id !== licencieId));

    startTransition(async () => {
      try {
        await browserApi.licencies.remove(clubId, licencieId);
        router.refresh();
      } catch (e) {
        setItems(previous);
        setError(e instanceof ApiError ? e.message : "Suppression impossible.");
      }
    });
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
  const isOpen = (key: string) => (narrowed ? !collapsed.includes(key) : view.open.includes(key));
  const allOpen = shown.every(({ group }) => isOpen(group.key));

  function toggleGroup(key: string) {
    const without = (keys: string[]) => keys.filter((k) => k !== key);
    if (narrowed) setCollapsed((keys) => (keys.includes(key) ? without(keys) : [...keys, key]));
    else setView({ open: isOpen(key) ? without(view.open) : [...view.open, key] });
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
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <label className="relative block min-w-0 flex-1 sm:max-w-xs">
            <span className="sr-only">Rechercher un licencié</span>
            <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <Input type="search" value={view.query} onChange={(e) => narrow({ query: e.target.value })} placeholder={licenceSearchPlaceholder(items)} className="pl-10" />
          </label>
          {shown.length ? (
            <Button variant="ghost" size="sm" icon={allOpen ? <ChevronsDownUp /> : <ChevronsUpDown />} onClick={toggleAll} className="shrink-0">
              {allOpen ? "Tout réduire" : "Tout ouvrir"}
            </Button>
          ) : null}
        </div>
        {isAdmin ? (
          <div role="group" aria-label="Filtrer les joueurs" className="flex flex-wrap gap-2">
            {filters.map((f) => {
              const count = items.filter(f.test).length;
              const active = f.key === filter.key;
              if (count === 0 && !active) return null;
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => narrow({ filter: f.key })}
                  className={cn("focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors", active ? "border-foreground bg-foreground text-white" : "border-border-strong bg-surface-raised text-foreground hover:bg-surface-muted")}
                >
                  {f.label} <span className={cn("type-numeric", active ? "opacity-80" : "text-muted")}>{count}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
      {filter.key === "gone" ? <p className="type-meta">Ces personnes ne sont plus dans les licences validées de FBI. Rien n&apos;a été supprimé : retirez celles qui ont quitté le club.</p> : null}
      {hasHiddenLicence(items) ? <p className="type-meta">Le n° de licence de certaines fiches est masqué pour votre rôle : on les trouve par leur nom.</p> : null}
      {autoAssignStatus ? (
        <Notice tone="info" live>
          {autoAssignStatus}
        </Notice>
      ) : null}
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      {isAdmin && !narrowed ? <p className="type-meta hidden sm:block">Glissez une carte d&apos;une équipe à l&apos;autre, même réduite, ou choisissez l&apos;équipe sur la ligne.</p> : null}

      {shown.length === 0 ? <EmptyState compact title={view.query.trim() ? "Personne ne correspond à cette recherche" : "Plus personne dans ce filtre"} action={<Button onClick={() => narrow({ query: "", filter: "all" })}>Voir tout le monde</Button>} /> : null}
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        {shown.map(({ group, rows }) => {
          const open = isOpen(group.key);
          const isOver = dragOverTeamId === group.teamId;
          const bodyId = `equipe-${group.key}`;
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
              data-glow={isOver || undefined}
              className={cn("surface-card overflow-hidden", open && !narrowed && "lg:col-span-2")}
            >
              <div className="flex items-center">
                <h2 className="min-w-0 flex-1">
                  <button type="button" aria-expanded={open} aria-controls={open ? bodyId : undefined} onClick={() => toggleGroup(group.key)} className={cn("focus-ring flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface", isOver && "bg-accent-softer")}>
                    {group.teamId ? <Shirt aria-hidden className="size-4 shrink-0 text-subtle" /> : <UserX aria-hidden className="size-4 shrink-0 text-subtle" />}
                    {/* Téléphone étroit : le badge passe sous le nom au lieu de le recouvrir. */}
                    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="min-w-0 flex-1 basis-36">
                        <span className="flex items-baseline gap-2">
                          <span className="type-card whitespace-nowrap text-foreground">{group.title}</span>
                          <span className="type-numeric whitespace-nowrap text-sm font-normal text-muted">{narrowed ? `${rows.length} sur ${group.people.length}` : group.people.length}</span>
                        </span>
                        <span className="type-meta block truncate font-normal">{group.teamId === null ? (group.people.length ? "À placer dans une équipe" : "Tout le monde a une équipe") : group.coaches.length ? `${group.coaches.length > 1 ? "Coachs" : "Coach"} : ${group.coaches.join(", ")}` : "Aucun coach"}</span>
                      </span>
                      {group.notConnected && !narrowed ? (
                        <StatusBadge size="sm" tone="neutral">
                          {group.notConnected} pas connecté{group.notConnected > 1 ? "s" : ""}
                        </StatusBadge>
                      ) : null}
                    </span>
                    <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-subtle transition-transform duration-150", open && "rotate-180")} />
                  </button>
                </h2>
                {isAdmin && group.teamId !== null ? (
                  <Button variant="ghost" size="sm" icon={<Megaphone />} className="mr-2 shrink-0" aria-label={`Coachs : ${group.title}`} onClick={() => setCoachesOf({ id: group.teamId!, title: group.title })}>
                    Coachs
                  </Button>
                ) : null}
              </div>
              {isAdmin && group.teamId === null && group.people.length > 0 ? (
                <div className="border-t border-border px-4 py-2.5">
                  <Button variant="secondary" size="sm" onClick={handleAutoAssign} loading={isPending} icon={<Wand2 />}>
                    {isPending ? "Répartition en cours…" : "Répartir automatiquement par catégorie"}
                  </Button>
                </div>
              ) : null}
              {!open ? null : rows.length === 0 ? (
                <p id={bodyId} className={cn("type-meta m-3 rounded-[var(--radius-md)] border border-dashed px-4 py-5 text-center", isOver ? "border-accent bg-accent-softer" : "border-border-strong")}>
                  {isAdmin ? "Glissez une carte ici pour l'ajouter à cette équipe." : "Personne dans cette équipe pour l'instant."}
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
                      className={cn("scroll-mt-32", isAdmin && "cursor-grab active:cursor-grabbing")}
                    >
                      <LicencieCard
                        clubSlug={clubSlug}
                        licencie={licencie}
                        groupTeamId={group.teamId}
                        teams={teams}
                        teamOptions={teamOptions}
                        isAdmin={isAdmin}
                        notInFbi={licencie.active && gone.has(licencie.id)}
                        // Ouverte par une recherche : l'équipe le reste au retour de la fiche.
                        onOpenPerson={() => (view.open.includes(group.key) ? undefined : setView({ open: [...view.open, group.key] }))}
                        onAssignTeam={(teamId) => assignTeam(licencie.id, teamId)}
                        onEditRoles={() => setRolesFor(licencie)}
                        isConfirmingDelete={confirmingDeleteId === licencie.id}
                        onRequestDelete={() => setConfirmingDeleteId(licencie.id)}
                        onConfirmDelete={() => handleDelete(licencie.id)}
                        onCancelDelete={() => setConfirmingDeleteId(null)}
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
      {rolesFor ? (
        <RolesSheet
          clubId={clubId}
          licencieId={rolesFor.id}
          name={`${rolesFor.firstName} ${rolesFor.lastName}`}
          roles={rolesFor}
          playing={rolesFor}
          teams={teams}
          onClose={() => setRolesFor(null)}
          onSaved={(roles) => {
            setRolesFor(null);
            applyRoles(rolesFor.id, roles);
          }}
        />
      ) : null}
    </div>
  );
}
