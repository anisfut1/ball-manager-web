"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, Copy, LogOut, MonitorSmartphone, Share2, Trash2, UserPlus, UserRound } from "lucide-react";
import { Ring } from "@/components/ui/Ring";
import { ClubSpaceEntry } from "@/components/public/ClubSpaceEntry";
import { PersonAvatar } from "@/components/ui/Avatar";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useConfirm } from "@/components/ui/Dialog";
import { ClubLogo } from "@/components/ui/Logo";
import { Notice } from "@/components/ui/Notice";
import { PageHeader, SectionHeader } from "@/components/ui/PageHeader";
import { Sheet } from "@/components/ui/Sheet";
import { Toast } from "@/components/ui/Toast";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";
import { LicensedSearchCard } from "@/features/licensed-access/LicensedSearchCard";
import { accountToken, getAccountAccessToken } from "@/lib/account/client";
import { closeEverySession, createInvite, deleteAccount, unlinkLicencie, type AccountInviteDto, type AccountPersonDto } from "@/lib/api/accounts";
import { monogram } from "@/lib/ui/accent";
import { AccountAuthForm } from "./AccountAuthForm";
import { AccountUnreachable } from "./AccountUnreachable";
import { AdoptLinksNotice } from "./AdoptLinksNotice";
import { accountErrorMessage } from "./messages";

type Block = "people" | "session" | "account";

/**
 * `/public/{slug}/compte` — Mon compte : licenciés suivis, invitation d'un
 * proche, ajout d'un licencié, déconnexion et suppression du compte
 * (exigence App Store, même écran que l'app iOS).
 */
export function AccountApp({ clubSlug }: { clubSlug: string }) {
  const { account, accountUnreachable, club, identity, refresh, signOut, switchTo, viewer } = usePublicIdentity();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [invite, setInvite] = useState<{ person: AccountPersonDto; invite: AccountInviteDto } | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ where: Block; message: string } | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);
  
  if (account === undefined) {
    return (
      <div role="status" className="flex flex-1 items-center justify-center gap-3 py-24 text-sm text-muted">
        <Ring className="size-5" />
        Chargement…
      </div>
    );
  }

  if (account === null) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-6">
        <PageHeader title="Mon compte" description="Un compte par personne : chaque parent peut avoir le sien, et suivre plusieurs enfants" />
        <Card className="rounded-[var(--radius-xl)]">{accountUnreachable ? <AccountUnreachable onRetry={refresh} /> : <AccountAuthForm clubSlug={clubSlug} onAuthenticated={refresh} />}</Card>
      </div>
    );
  }

  /** `where` : le bloc de l'action, l'échec s'y écrit. */
  async function withToken<T>(where: Block, key: string, run: (accessToken: string) => Promise<T>): Promise<T | undefined> {
    setBusy(key);
    setError(null);
    try {
      const accessToken = await getAccountAccessToken(clubSlug);
      if (!accessToken) {
        refresh();
        return undefined;
      }
      return await run(accessToken);
    } catch (err) {
      setError({ where, message: accountErrorMessage(err) });
      return undefined;
    } finally {
      setBusy(null);
    }
  }

  async function openInvite(person: AccountPersonDto) {
    const created = await withToken("people", `invite-${person.licencieId}`, (t) => createInvite(clubSlug, t, person.licencieId));
    if (created) {
      setCopied(false);
      setInvite({ person, invite: created });
    }
  }

  async function shareInvite() {
    if (!invite) return;
    const text = `Rejoins l'espace de ${invite.person.firstName} sur Ball Manager (${club.name}) : ${invite.invite.url}`;
    if (navigator.share) {
      await navigator.share({ title: "Ball Manager", text }).catch(() => undefined);
      return;
    }
    const written = await navigator.clipboard?.writeText(invite.invite.url).then(
      () => true,
      () => false,
    );
    if (written) setCopied(true);
  }

  async function unlink(person: AccountPersonDto) {
    const ok = await confirm({
      title: `Ne plus suivre ${person.firstName} ?`,
      description: "Tu ne verras plus cet espace ni ses convocations. La fiche et les autres comptes ne changent pas.",
      confirmLabel: `Ne plus suivre ${person.firstName}`,
    });
    if (!ok) return;
    const done = await withToken("people", `unlink-${person.licencieId}`, async (t) => {
      await unlinkLicencie(clubSlug, t, person.licencieId);
      return true;
    });
    if (done) setToast(`Tu ne suis plus ${person.firstName}`);
    refresh();
  }

  async function leaveEverywhere() {
    const ok = await confirm({
      title: "Te déconnecter partout ?",
      description: (
        <>
          Tous tes appareils, celui-ci compris, et l&apos;application. Plus de notifications jusqu&apos;à ta prochaine connexion. Appareil volé ? Change aussi{" "}
          <Link href="/mot-de-passe-oublie" className="text-foreground underline underline-offset-4">
            ton mot de passe
          </Link>
          .
        </>
      ),
      confirmLabel: "Me déconnecter partout",
    });
    if (!ok) return;
    const done = await withToken("session", "everywhere", async (t) => {
      await closeEverySession(t);
      return true;
    });
    if (done) {
      await signOut();
      router.replace(`/public/${clubSlug}/connexion`);
    }
  }

  async function removeAccount() {
    const ok = await confirm({
      title: "Supprimer ton compte ?",
      description: "C'est définitif : ton compte et ses accès disparaissent. Les fiches sportives restent au club, et les comptes de ta famille ne changent pas.",
      confirmLabel: "Supprimer mon compte",
      destructive: true,
    });
    if (!ok) return;
    const done = await withToken("account", "delete", async (t) => {
      await deleteAccount(clubSlug, t);
      return true;
    });
    if (done) {
      await signOut();
      router.replace(`/public/${clubSlug}/accueil`);
    }
  }

  const name = viewer?.account?.name ?? null;
  // Les droits sont ceux de la fiche affichée, pas du compte. L'administration les ouvre tous : la nommer suffit.
  const roles = !identity ? "" : identity.isClubAdmin ? "Administration du club" : [identity.derogationRequests.canCreate ? "Coach" : null, identity.derogationRequests.canManage ? "Dérogations" : null, identity.tables.canManage ? "Tables de marque" : null].filter(Boolean).join(", ");
  const failure = (where: Block) =>
    error?.where === where ? (
      <Notice tone="danger" live>
        {error.message}
      </Notice>
    ) : null;

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-9 px-4 py-6 sm:px-6 lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start lg:gap-x-12">
      <header className="flex flex-col items-center text-center lg:sticky lg:top-24 lg:pt-4">
        <span aria-hidden className="flex size-24 items-center justify-center rounded-full bg-surface-raised text-3xl font-semibold tracking-[-0.03em] text-foreground lg:size-36 lg:text-5xl">
          {name ? monogram(name) : <UserRound strokeWidth={1.5} className="size-10 text-muted" />}
        </span>
        <h1 className="type-title text-reflow mt-4 text-foreground">{name ?? "Mon compte"}</h1>
        {account.email ? <p className="text-reflow mt-1 text-[17px] text-muted">{account.email}</p> : null}
      </header>

      <div className="flex min-w-0 flex-col gap-9">
        <AdoptLinksNotice />

        <section aria-labelledby="people-title" className="flex flex-col gap-3">
          <SectionHeader
            id="people-title"
            title="Licenciés suivis"
            description="Tu reçois leurs convocations et tu réponds pour eux"
            action={
              <Button variant="primary" icon={<UserPlus />} className="max-sm:hidden" onClick={() => setAdding(true)}>
                Ajouter un licencié
              </Button>
            }
          />
          {failure("people")}
          {account.people.length === 0 ? (
            <p className="surface-card p-5 text-[15px] text-muted">Ton compte ne suit encore personne dans ce club : ajoute-toi, ou ajoute ton enfant</p>
          ) : (
            <ul className="surface-card @container divide-y divide-border px-4 sm:px-5">
              {account.people.map((person) => {
                const shown = identity?.licencie.id === person.licencieId;
                return (
                  <li key={person.licencieId} className="flex flex-col gap-3 py-4 @2xl:flex-row @2xl:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <PersonAvatar name={`${person.firstName} ${person.lastName}`} size="md" />
                      <p className="text-reflow min-w-0 flex-1 text-base font-semibold text-foreground">
                        {person.firstName} {person.lastName}
                        {shown && roles ? <span className="block text-[13px] font-normal text-muted">{roles}</span> : null}
                      </p>
                      {person.status === "pending" ? (
                        <StatusBadge size="sm" tone="warning">
                          En attente du club
                        </StatusBadge>
                      ) : person.status === "refused" ? (
                        <StatusBadge size="sm" tone="danger">
                          Refusé par le club
                        </StatusBadge>
                      ) : shown ? (
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-foreground">
                          <Check aria-hidden className="size-4" /> Affiché
                        </span>
                      ) : identity === undefined ? null : (
                        <button type="button" onClick={() => switchTo(accountToken(person.licencieId))} aria-label={`Afficher l'espace de ${person.firstName}`} className="min-h-11 px-1 text-sm font-medium text-muted hover:text-foreground">
                          Afficher
                        </button>
                      )}
                    </div>
                    <div className="flex gap-2">
                      {person.status === "active" ? (
                        <Button className="flex-1 max-sm:px-3 @2xl:flex-none" loading={busy === `invite-${person.licencieId}`} onClick={() => void openInvite(person)}>
                          Inviter un proche
                        </Button>
                      ) : null}
                      <Button className="flex-1 max-sm:px-3 @2xl:flex-none" loading={busy === `unlink-${person.licencieId}`} onClick={() => void unlink(person)}>
                        Ne plus suivre
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <Button variant="primary" size="lg" icon={<UserPlus />} className="sm:hidden" onClick={() => setAdding(true)}>
            Ajouter un licencié
          </Button>
        </section>

        {viewer?.clubAccess ? (
          <section aria-labelledby="club-title" className="flex flex-col gap-3">
            <SectionHeader id="club-title" title="Mon club" />
            <div className="surface-card px-4 sm:px-5">
              <ClubSpaceEntry viewer={viewer} clubSlug={clubSlug} className="row-link flex min-h-16 w-full items-center gap-3 py-3 text-left">
                <ClubLogo name={club.name} src={club.logoUrl} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-foreground">Espace club</span>
                  <span className="block text-[13px] text-muted">{club.name}</span>
                </span>
                <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
              </ClubSpaceEntry>
            </div>
          </section>
        ) : null}

        <section aria-labelledby="session-title" className="flex flex-col gap-3">
          <SectionHeader id="session-title" title="Connexion" />
          {failure("session")}
          <ul className="surface-card divide-y divide-border px-4 sm:px-5">
            <ActionRow icon={<LogOut />} title="Cet appareil" detail="La connexion y reste mémorisée">
              <Button onClick={() => void signOut().then(() => router.replace(`/public/${clubSlug}/connexion`))}>Me déconnecter</Button>
            </ActionRow>
            <ActionRow icon={<MonitorSmartphone />} title="Tous mes appareils" detail="Téléphone perdu ou prêté, application comprise">
              <Button loading={busy === "everywhere"} onClick={() => void leaveEverywhere()}>
                Me déconnecter partout
              </Button>
            </ActionRow>
          </ul>
        </section>

        <section aria-labelledby="delete-title" className="flex flex-col gap-3">
          <SectionHeader id="delete-title" title="Compte" />
          {failure("account")}
          <ul className="surface-card px-4 sm:px-5">
            <ActionRow icon={<Trash2 />} title="Supprimer mon compte" detail="Les fiches sportives restent au club, les comptes de ta famille ne changent pas">
              <Button variant="danger-ghost" loading={busy === "delete"} onClick={() => void removeAccount()}>
                Supprimer
              </Button>
            </ActionRow>
          </ul>
        </section>
      </div>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Ajouter un licencié" description="Retrouve le nom de ton enfant (ou le tien) pour l'ajouter à ton compte" side="bottom">
        <LicensedSearchCard clubSlug={clubSlug} clubName={club.name} returnTo="accueil" variant="bare" />
      </Sheet>

      <Sheet open={invite !== null} onClose={() => setInvite(null)} title={invite ? `Inviter un proche de ${invite.person.firstName}` : "Inviter un proche"} description={invite ? `L'autre parent, ou ${invite.person.firstName}, crée son propre compte avec ce lien et suit cet espace tout de suite` : undefined} side="bottom">
        {invite ? (
          <div className="flex flex-col gap-4">
            <p className="break-all rounded-[var(--radius-md)] bg-surface-muted px-4 py-3 text-[15px] text-foreground">{invite.invite.url}</p>
            <p className="px-1 text-sm text-muted">Valable 7 jours, pour une seule personne</p>
            <Button variant="primary" size="lg" icon={copied ? <Check /> : typeof navigator !== "undefined" && "share" in navigator ? <Share2 /> : <Copy />} onClick={() => void shareInvite()}>
              {copied ? "Lien copié" : "Partager le lien"}
            </Button>
          </div>
        ) : null}
      </Sheet>
      {confirmDialog}
      {toast ? <Toast message={toast} /> : null}
    </div>
  );
}

/** Une action du compte : ce qu'elle touche à gauche, le bouton à droite (dessous sur un petit écran). */
function ActionRow({ icon, title, detail, children }: { icon: ReactNode; title: string; detail: string; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-3 py-4">
      <span aria-hidden className="inline-flex shrink-0 text-muted [&_svg]:size-5 [&_svg]:stroke-[1.6]">
        {icon}
      </span>
      <span className="min-w-0 flex-1 basis-48">
        <span className="block text-[15px] font-semibold text-foreground">{title}</span>
        <span className="text-reflow block text-[13px] text-muted">{detail}</span>
      </span>
      <span className="max-sm:w-full max-sm:[&>*]:w-full">{children}</span>
    </li>
  );
}
