import type { Metadata } from "next";
import { IdCard } from "lucide-react";
import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { part } from "@/lib/api/part";
import { StatusBadge } from "@/components/ui/Badge";
import { Notice } from "@/components/ui/Notice";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { RetryButton } from "@/components/ui/RetryButton";
import { RowLine } from "@/components/ui/RowLine";
import { ErrorState } from "@/components/ui/States";
import { connections, fbiUnchecked, since } from "@/features/admin/connections";
import { FbiActions } from "@/features/admin/FbiActions";
import { FbiCredentials } from "@/features/admin/FbiCredentials";
import { getServicesStatus } from "@/features/admin/suivi";

export const metadata: Metadata = { title: "FBI" };

/** Libellé lisible par type d'opération FBI (`FbiActiveJobDto`). */
const JOB_LABELS: Record<string, string> = {
  test_connection: "Test de connexion",
  discover_emarque: "Téléchargement d'une feuille de match",
  reconcile_schedule: "Comparaison du calendrier",
  check_derogation: "Vérification d'une dérogation",
  check_all_derogations: "Vérification de toutes les dérogations",
  import_licences: "Mise à jour des licences",
  create_derogation: "Envoi d'une dérogation",
  respond_derogation: "Réponse à une dérogation",
};

/** FBI : ce qui tourne, ce qu'on peut lancer, et les identifiants. */
export default async function FbiPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubAdminContext(clubSlug);
  const back = { href: `/c/${clubSlug}/admin/integrations`, label: "Connexions" };
  const integrations = await part(api.integrations.get(club.id));
  if (!integrations) {
    return (
      <PageContainer className="gap-6">
        <PageHeader back={back} title="FBI" />
        <ErrorState title="État de FBI indisponible" description="Réessayez dans un instant." action={<RetryButton />} />
      </PageContainer>
    );
  }
  const { fbi } = integrations;
  const services = fbi.configured ? await part(getServicesStatus(club.id)) : null;
  const now = new Date().toISOString();
  const rows = connections({ integrations, services, tracking: null, now });
  const badge = rows.find((row) => row.key === "fbi")!.badge!;
  const computer = services ? rows.find((row) => row.key === "computer") : undefined;
  const failing = fbi.configured && !fbi.connected && !fbiUnchecked(fbi);

  return (
    <PageContainer className="gap-6">
      <PageHeader
        back={back}
        title="FBI"
        meta={
          <>
            <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
            {fbi.lastLoginAt ? <span className="type-meta">Dernier accès {since(fbi.lastLoginAt, now)}</span> : null}
          </>
        }
      />

      {failing ? (
        <Notice tone="danger" title={fbi.lastError ? "Dernière erreur" : "La connexion à FBI ne fonctionne plus"}>
          {fbi.lastError?.replace(/dans (Intégrations|Connexions)/, "ci-dessous") ?? "Vérifiez les identifiants ci-dessous, puis testez la connexion."} Le calendrier et les résultats restent disponibles.
        </Notice>
      ) : null}
      {fbi.activeJob ? (
        <div role="status" className="surface-card p-5 sm:p-6">
          <p className="text-base font-semibold tracking-[-0.02em] text-foreground">{JOB_LABELS[fbi.activeJob.type] ?? "Opération FBI"} en cours</p>
          <p className="text-[15px] text-muted">Commencée {since(fbi.activeJob.startedAt, now)}. Les autres demandes à FBI attendent qu&apos;elle se termine.</p>
        </div>
      ) : null}
      {fbi.configured && !services ? <Notice tone="warning">L&apos;état de l&apos;ordinateur du club n&apos;a pas pu être lu.</Notice> : null}
      {computer && computer.badge && computer.badge.tone !== "success" ? (
        <div className="surface-card flex flex-wrap items-start justify-between gap-x-4 gap-y-2 p-5 sm:p-6">
          <div className="text-reflow min-w-0 flex-1 basis-56">
            <p className="text-base font-semibold tracking-[-0.02em] text-foreground">{computer.title}</p>
            <p className="text-[15px] text-muted">{computer.detail}</p>
            {computer.action ? <p className="text-[15px] text-foreground">{computer.action}</p> : null}
          </div>
          <StatusBadge size="sm" tone={computer.badge.tone}>
            {computer.badge.label}
          </StatusBadge>
        </div>
      ) : null}

      {fbi.configured ? (
        <section aria-labelledby="fbi-actions" className="flex flex-col gap-3">
          <div className="px-1">
            <h2 id="fbi-actions" className="type-section text-foreground">
              Lancer maintenant
            </h2>
            <p className="type-meta">L&apos;ordinateur du club s&apos;en charge quand il est allumé. La lecture des feuilles se fait tout de suite, sans lui.</p>
          </div>
          <FbiActions clubId={club.id} adminHref={`/c/${clubSlug}/admin`} sheetsOff={!fbi.autoImportEmarque} />
          <ul className="surface-card px-5 sm:px-6">
            <RowLine icon={<IdCard />} title="Licences" detail="Se mettent à jour depuis la page Joueurs" href={`/c/${clubSlug}/joueurs`} />
          </ul>
        </section>
      ) : (
        <div className="surface-card p-5 sm:p-6">
          <p className="text-base font-semibold tracking-[-0.02em] text-foreground">Facultatif</p>
          <p className="text-reflow mt-1 text-[15px] text-muted">{club.name} fonctionne sans FBI : calendrier, résultats et classements viennent de la FFBB. Le connecter ajoute les licences, les feuilles de match, les compositions, les officiels, les statistiques et les dérogations.</p>
        </div>
      )}
      <FbiCredentials clubId={club.id} configured={fbi.configured} username={fbi.username ?? null} />
    </PageContainer>
  );
}
