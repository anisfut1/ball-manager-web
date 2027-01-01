import { AlertTriangle, ArrowRight, CalendarRange, CheckCircle2, CircleOff, FileText, KeyRound, PlugZap } from "lucide-react";
import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { PageContainer } from "@/components/ui/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { DataList } from "@/components/ui/DataList";
import { Notice } from "@/components/ui/Notice";
import { AdminSection } from "@/features/admin/AdminSection";
import { settingsTabCounts } from "@/features/admin/suivi-tab-counts";
import { IntegrationCard } from "@/features/admin/IntegrationCard";
import { since } from "@/features/admin/ServicesStatus";
import { syncStatusLabel } from "@/features/admin/sync-status";
import { TriggerFfbbSyncButton } from "@/features/admin/TriggerFfbbSyncButton";

/** « 25/12/2026 09:00 (il y a 40 min) » */
function exactDate(iso: string | null, now: string): string {
  if (!iso) return "—";
  const at = new Date(iso);
  const time = at.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
  return `${at.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })} ${time} (${since(iso, now)})`;
}

/** D'où viennent les données du club : FFBB, FBI et e-Marque. Statuts lus tels quels dans l'API. */
export default async function IntegrationsPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubAdminContext(clubSlug);

  const { ffbb, fbi } = await api.integrations.get(club.id);
  const fbiHref = `/c/${clubSlug}/admin/integrations/fbi`;
  const now = new Date().toISOString();

  return (
    <PageContainer width="default">
      <AdminSection clubSlug={clubSlug} section="reglages" active="integrations" counts={settingsTabCounts(club.id)} description={`D'où viennent les données de ${club.name}. Tout est automatique.`} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <IntegrationCard
          icon={<CalendarRange />}
          name="FFBB"
          role="Calendrier, résultats, classements"
          status={ffbb.enabled ? { label: "Connecté", tone: "success", icon: <CheckCircle2 /> } : { label: "Désactivé", tone: "neutral", icon: <CircleOff /> }}
          footer={<TriggerFfbbSyncButton clubId={club.id} />}
        >
          <DataList
            items={[
              { label: "Dernière synchro", value: exactDate(ffbb.lastSyncAt, now) },
              { label: "Résultat", value: ffbb.lastSyncStatus ? syncStatusLabel(ffbb.lastSyncStatus) : "—" },
            ]}
          />
          <p className="type-meta mt-4">Vérifiée environ toutes les heures en journée.</p>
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
              <DataList
                items={[
                  { label: "Identifiant", value: fbi.username ?? "—" },
                  { label: "Dernier accès", value: exactDate(fbi.lastLoginAt, now) },
                ]}
              />
              {fbi.activeJob ? <p className="text-sm text-muted">Une opération est en cours.</p> : null}
              {!fbi.connected ? <p className="type-meta">Le calendrier reste disponible.</p> : null}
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

        <IntegrationCard
          icon={<FileText />}
          name="e-Marque"
          role="Composition, officiels, statistiques par joueur"
          status={
            !fbi.configured
              ? { label: "Nécessite FBI", tone: "neutral", icon: <CircleOff /> }
              : fbi.autoImportEmarque
                ? { label: "Automatique", tone: "success", icon: <CheckCircle2 /> }
                : { label: "Désactivé", tone: "neutral", icon: <CircleOff /> }
          }
          footer={
            fbi.configured ? (
              <ButtonLink href={fbiHref} variant="ghost" iconRight={<ArrowRight />} className="self-start">
                Documents et traitement
              </ButtonLink>
            ) : undefined
          }
        >
          <p className="text-sm text-muted">
            {!fbi.configured
              ? "Les feuilles e-Marque sont récupérées via FBI : connectez FBI pour les activer."
              : fbi.autoImportEmarque
                ? "Les feuilles de match, compositions, officiels et statistiques sont récupérés automatiquement pour chaque match joué."
                : "Récupération automatique désactivée pour l'instant."}
          </p>
        </IntegrationCard>
      </div>
    </PageContainer>
  );
}
