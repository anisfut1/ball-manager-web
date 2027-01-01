"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, ContactRound, MonitorSmartphone, Shirt } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { useConfirm } from "@/components/ui/Dialog";
import { RetryButton } from "@/components/ui/RetryButton";
import { Sheet } from "@/components/ui/Sheet";
import { Toast } from "@/components/ui/Toast";
import type { TeamDto } from "@/lib/api/clubs";
import type { LicencieDto } from "@/lib/api/licencies";
import type { PublicAccessEntryDto } from "@/lib/api/tables";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { LEAVE_QUESTION } from "@/lib/ui/leave-question";
import { LicencieAccess } from "./LicencieAccess";
import { LicencieProfileEditForm } from "./LicencieProfileEditForm";
import { playerTeamNames } from "./player-teams";
import { isCoachWithoutTeam, rolesOf } from "./public-roles";
import { roleWords } from "./role-words";
import { RolesSheet } from "./RolesSheet";

type Panel = "roles" | "coordonnees" | "acces";

/** Ce que dit la ligne « Accès à son espace ». */
function accessText(entry: PublicAccessEntryDto): string {
  if (entry.accounts.length) return entry.accounts.length > 1 ? `${entry.accounts.length} comptes suivent cette fiche` : `Compte ${entry.accounts[0]}`;
  if (entry.legacyLink) return "Ancien lien, pas encore de compte";
  return entry.invitedAt ? "Invitation envoyée, pas encore de compte" : "Pas encore de compte";
}

/**
 * La fiche se lit, chaque ligne ouvre son panneau (plan 38) : équipes et rôles, coordonnées, accès. `mode` est décidé par
 * le serveur : un membre ne voit que ses propres coordonnées. `open` : panneau demandé par l'adresse (`?ouvrir=`).
 */
export function PersonActions({ clubId, clubSlug, licencie, mode, teams, access, linksEndOn, open }: { clubId: string; clubSlug: string; licencie: LicencieDto; mode: "admin" | "self"; teams: TeamDto[]; /** Absent : personne inactive ou pas administrateur. `null` : lecture en panne. */ access: PublicAccessEntryDto | null | undefined; linksEndOn: string | null; open: Panel | null }) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel | null>(open);
  const [dirty, setDirty] = useState(false);
  /** Une question est ouverte dans le panneau : Échap ne ferme qu'elle. */
  const [confirming, setConfirming] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const name = `${licencie.firstName} ${licencie.lastName}`;
  const played = playerTeamNames(licencie, teams);
  const roles = roleWords(licencie, teams);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  function close() {
    setPanel(null);
    setDirty(false);
    if (open) rememberInUrl({ ouvrir: null });
  }
  async function leave() {
    if (dirty && !(await confirm(LEAVE_QUESTION))) return;
    close();
  }

  return (
    <>
      <ul className="surface-card divide-y divide-border px-5 sm:px-6">
        {mode === "admin" ? (
          <Line icon={<Shirt />} title="Équipes et rôles" detail={[played.length ? `Joue en ${played.join(", ")}` : "Ne joue dans aucune équipe", ...roles].join(", ")} onOpen={() => setPanel("roles")}>
            {isCoachWithoutTeam(licencie, teams) ? (
              <StatusBadge size="sm" tone="warning">
                Coach sans équipe
              </StatusBadge>
            ) : null}
          </Line>
        ) : null}
        <Line icon={<ContactRound />} title="Coordonnées" detail={[licencie.email ?? "Sans email", licencie.phone ?? "sans téléphone"].join(", ")} onOpen={() => setPanel("coordonnees")} />
        {access ? <Line icon={<MonitorSmartphone />} title="Accès à son espace" detail={accessText(access)} onOpen={() => setPanel("acces")} /> : null}
        {access === null ? (
          <li className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="text-base text-muted">Accès à son espace indisponible</span>
            <RetryButton />
          </li>
        ) : null}
      </ul>

      {panel === "roles" ? (
        <RolesSheet
          clubId={clubId}
          licencieId={licencie.id}
          name={name}
          roles={rolesOf(licencie)}
          playing={licencie}
          teams={teams}
          onClose={close}
          onSaved={() => {
            close();
            setToast("Équipes et rôles enregistrés");
            router.refresh();
          }}
        />
      ) : null}
      <Sheet open={panel === "coordonnees"} onClose={() => void leave()} title="Coordonnées" description={name}>
        <LicencieProfileEditForm
          clubId={clubId}
          licencie={licencie}
          mode={mode}
          onDirty={setDirty}
          onCancel={() => void leave()}
          onSaved={() => {
            close();
            setToast("Coordonnées enregistrées");
          }}
        />
      </Sheet>
      {access ? (
        <Sheet open={panel === "acces"} onClose={() => (confirming ? undefined : close())} title="Accès à son espace" description={name}>
          <LicencieAccess clubId={clubId} clubSlug={clubSlug} name={name} entry={access} linksEndOn={linksEndOn} onAddEmail={() => setPanel("coordonnees")} onConfirming={setConfirming} />
        </Sheet>
      ) : null}
      {confirmDialog}
      {toast ? <Toast message={toast} /> : null}
    </>
  );
}

function Line({ icon, title, detail, onOpen, children }: { icon: ReactNode; title: string; detail: string; onOpen: () => void; children?: ReactNode }) {
  return (
    <li>
      <button type="button" onClick={onOpen} className="focus-ring row-link flex min-h-16 w-full items-center gap-4 py-3 text-left">
        <span aria-hidden className="inline-flex shrink-0 text-foreground [&_svg]:size-5 [&_svg]:stroke-[1.8]">
          {icon}
        </span>
        <span className="text-reflow min-w-0 flex-1">
          <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{title}</span>
          <span className="block text-sm text-muted">{detail}</span>
          {children}
        </span>
        <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-[18px] shrink-0 text-subtle" />
      </button>
    </li>
  );
}
