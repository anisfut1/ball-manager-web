import { AlertTriangle, ArrowRight, CalendarRange, CheckCircle2, CircleOff, KeyRound, PlugZap } from "lucide-react";
import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { PageContainer } from "@/components/ui/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { AdminSection } from "@/features/admin/AdminSection";
import { IntegrationCard } from "@/features/admin/IntegrationCard";
import { since } from "@/features/admin/ServicesStatus";
import { syncStatusLabel } from "@/features/admin/sync-status";
import { TriggerFfbbSyncButton } from "@/features/admin/TriggerFfbbSyncButton";

/** D'où viennent les données du club : FFBB et FBI (feuilles e-Marque comprises). Statuts lus tels quels dans l'API. */
export default async function IntegrationsPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubAdminContext(clubSlug);

  const { ffbb, fbi } = await api.integrations.get(club.id);
  const fbiHref = `/c/${clubSlug}/admin/integrations/fbi`;
  const now = new Date().toISOString();

  return (
    <PageContainer width="default">
      <AdminSection clubSlug={clubSlug} section="reglages" active="integrations" description={`D'où viennent les données de ${club.name}. Tout est automatique.`} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <IntegrationCard
          icon={<CalendarRange />}
          name="FFBB"
          role="Calendrier, résultats, classements"
          status={ffbb.enabled ? { label: "Connecté", tone: "success", icon: <CheckCircle2 /> } : { label: "Désactivé", tone: "neutral", icon: <CircleOff /> }}
          footer={<TriggerFfbbSyncButton clubId={club.id} />}
        >
          <p className="text-sm text-muted">
            {ffbb.lastSyncAt
              ? `Dernière synchronisation ${since(ffbb.lastSyncAt, now)}${ffbb.lastSyncStatus ? ` : ${syncStatusLabel(ffbb.lastSyncStatus).toLowerCase()}` : ""}. Vérifiée environ toutes les heures en journée.`
              : "Aucune synchronisation pour l'instant."}
          </p>
        </IntegrationCard>

        <IntegrationCard
          icon={<KeyRound />}
          name="FBI"
          role="Feuilles e-Marque, stats, dérogations"
          highlight={Boolean(fbi.activeJob)}
          status={
            !fbi.configured
              ? { label: "Non connecté", tone: "neutral", icon: <PlugZap /> }
              : fbi.connected
                ? { label: "Connecté", tone: "success", icon: <CheckCircle2 /> }
                : { label: "En erreur", tone: "danger", icon: <AlertTriangle /> }
          }
          footer={
            <ButtonLink href={fbiHref} variant={fbi.configured ? "secondary" : "primary"} iconRight={<ArrowRight />} className="self-start">
              {fbi.configured ? "Ouvrir FBI" : "Connecter FBI"}
            </ButtonLink>
          }
        >
          {fbi.configured ? (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-muted">
                {fbi.lastLoginAt ? `Dernier accès ${since(fbi.lastLoginAt, now)}.` : "Aucun accès pour l'instant."}
                {fbi.activeJob ? " Une opération est en cours." : null}
              </p>
              {fbi.lastError ? (
                <Notice tone="danger" title="Dernière erreur">
                  {fbi.lastError}
                </Notice>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-muted">
              Optionnel : {club.name} fonctionne sans FBI. Le connecter ajoute les feuilles de match, les compositions, les officiels, les statistiques et les dérogations.
            </p>
          )}
        </IntegrationCard>
      </div>
    </PageContainer>
  );
}
