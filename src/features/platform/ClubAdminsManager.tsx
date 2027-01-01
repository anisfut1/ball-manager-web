"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { PersonAvatar } from "@/components/ui/Avatar";
import { StatusBadge } from "@/components/ui/Badge";
import { Button, IconButton } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { Field, Input } from "@/components/ui/Field";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notice } from "@/components/ui/Notice";
import { Toast } from "@/components/ui/Toast";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { PlatformClubMembersDto } from "@/lib/api/platform";
import { ROLE_LABELS } from "@/lib/permissions/roles";
import { useToast } from "@/lib/ui/use-toast";

type Member = PlatformClubMembersDto["members"][number];

const isAdmin = (m: Member) => m.roles.some((r) => r.role === "club_admin");

function memberName(m: Member): string {
  if (m.licencie) return `${m.licencie.firstName} ${m.licencie.lastName}`;
  return m.displayName ?? m.email ?? "Compte sans nom";
}

/**
 * Administrateurs d'un club, gérés par l'opérateur de la plateforme (retour du club, 2026-10-08 : « dans l'espace clubs,
 * il faut que je voie les admins, qui je mets admin »). Un club garde toujours au moins un administrateur.
 */
export function ClubAdminsManager({ initial }: { initial: PlatformClubMembersDto }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useToast();
  const [confirm, confirmDialog] = useConfirm();

  const admins = data.members.filter(isAdmin);
  const others = data.members.filter((m) => !isAdmin(m) && m.status === "active");

  async function run(action: () => Promise<PlatformClubMembersDto>, success: string, id: string) {
    setError(null);
    setBusyId(id);
    try {
      setData(await action());
      setToast(success);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Le changement n'a pas pu être enregistré. Réessayez.");
    } finally {
      setBusyId(null);
    }
  }

  async function grant(m: Member) {
    const ok = await confirm({ title: `Nommer ${memberName(m)} administrateur ?`, description: `Cette personne pourra tout gérer dans ${data.club.name} : équipes, joueurs, tables, dérogations et réglages.`, confirmLabel: "Nommer administrateur" });
    if (ok) await run(() => browserApi.platform.grantClubAdmin(data.club.id, m.email!), `${memberName(m)} est administrateur`, m.membershipId);
  }

  async function revoke(m: Member) {
    const ok = await confirm({ title: `Retirer ${memberName(m)} des administrateurs ?`, description: "Cette personne garde son accès au club et ses autres rôles, mais ne pourra plus le gérer.", confirmLabel: "Retirer des administrateurs" });
    if (ok) await run(() => browserApi.platform.revokeClubAdmin(data.club.id, m.membershipId), `${memberName(m)} n'est plus administrateur`, m.membershipId);
  }

  return (
    <div className="flex flex-col gap-4">
      {toast ? <Toast message={toast} /> : null}
      {confirmDialog}
      {error ? (
        <Notice tone="danger" live>
          {error}
        </Notice>
      ) : null}
      <Section
        title="Administrateurs"
        count={admins.length}
        description="Ils gèrent tout dans leur club"
        add={
          <IconButton label="Nommer un administrateur" variant="primary" onClick={() => setAdding(true)}>
            <Plus />
          </IconButton>
        }
      >
        {admins.map((m) => (
          <MemberRow key={m.membershipId} member={m}>
              <Button loading={busyId === m.membershipId} disabled={busyId !== null || admins.length === 1} aria-describedby={admins.length === 1 ? "last-admin" : undefined} aria-label={`Retirer ${memberName(m)}`} onClick={() => void revoke(m)}>
                Retirer
              </Button>
          </MemberRow>
        ))}
      </Section>
      {admins.length === 0 ? <p className="px-1 text-[15px] text-muted">Personne ne gère ce club : nommez un administrateur avec « + ».</p> : null}
      {admins.length === 1 ? <p id="last-admin" className="type-meta px-1">Seul administrateur : nommez-en un autre avant de le retirer.</p> : null}

      {others.length > 0 ? (
        <Section title="Autres comptes du club" count={others.length} description="Ils ont accès au club, sans le gérer">
          {others.map((m) => (
            <MemberRow key={m.membershipId} member={m}>
              {m.email ? null : <span className="text-sm text-muted">Email inconnu</span>}
                <Button loading={busyId === m.membershipId} disabled={busyId !== null || !m.email} aria-label={`Nommer ${memberName(m)} administrateur`} onClick={() => void grant(m)}>
                  Nommer
                </Button>
            </MemberRow>
          ))}
        </Section>
      ) : null}

      {adding ? (
        <GrantSheet
          clubId={data.club.id}
          onClose={() => setAdding(false)}
          onGranted={(next, email) => {
            setData(next);
            setAdding(false);
            setToast(`${email} est nommé·e administrateur`);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function GrantSheet({ clubId, onClose, onGranted }: { clubId: string; onClose: () => void; onGranted: (next: PlatformClubMembersDto, email: string) => void }) {
  const [email, setEmail] = useState("");
  const value = email.trim();
  return (
    <FormSheet
      title="Nommer un administrateur"
      description="Sans compte, la personne reçoit une invitation pour en créer un"
      create
      dirty={value !== ""}
      submitLabel="Nommer administrateur"
      failure="La personne n'a pas pu être nommée. Réessayez."
      problem={() => (/^\S+@\S+\.\S+$/.test(value) ? null : "Écrivez une adresse email complète.")}
      onSave={async () => onGranted(await browserApi.platform.grantClubAdmin(clubId, value), value)}
      onClose={onClose}
    >
      <Field label="Email" required>
        {(props) => <Input {...props} type="email" inputMode="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />}
      </Field>
    </FormSheet>
  );
}

function Section({ title, count, description, add, children }: { title: string; count: number; description: string; add?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4 px-1">
        <div className="text-reflow">
          <h2 className="type-section text-foreground">
            {title} {count ? <span className="type-numeric font-normal text-muted">{count}</span> : null}
          </h2>
          <p className="type-meta">{description}</p>
        </div>
        {add}
      </div>
      {count ? <ul className="surface-card divide-y divide-border px-5 sm:px-6">{children}</ul> : null}
    </section>
  );
}

function MemberRow({ member, children }: { member: Member; children: ReactNode }) {
  const name = memberName(member);
  const roles = member.roles.filter((r) => r.role !== "club_admin").map((r) => ROLE_LABELS[r.role]);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <PersonAvatar name={name} size="md" />
      <div className="text-reflow min-w-0 flex-1 basis-32">
        <p className="text-base font-semibold tracking-[-0.02em] text-foreground">
          {name}
          {member.isMe ? <span className="font-normal text-muted"> (vous)</span> : null}
        </p>
        <p className="text-sm text-muted">{[member.email && member.email !== name ? member.email : null, ...roles].filter(Boolean).join(", ") || "Aucun autre rôle"}</p>
        {member.status === "suspended" ? (
          <StatusBadge tone="warning" size="sm">
            Suspendu
          </StatusBadge>
        ) : null}
      </div>
      {children}
    </li>
  );
}
