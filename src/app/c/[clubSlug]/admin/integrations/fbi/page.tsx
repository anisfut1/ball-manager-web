import { CalendarClock, CalendarSearch, FileText, KeyRound, Laptop, Loader2, Zap } from "lucide-react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import type { ReactNode } from "react";
import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import type { ServicesStatusDto } from "@/lib/api/servicesStatus";
import { logError } from "@/lib/logger";
import { StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { FbiActions } from "@/features/admin/FbiActions";
import { FbiCredentialsForm } from "@/features/admin/FbiCredentialsForm";
import { Fold } from "@/features/admin/Fold";
import { ServiceBadge, serviceRows, since } from "@/features/admin/ServicesStatus";
import { getServicesStatus } from "@/features/admin/suivi";

/** Libellé lisible par type de job FBI (`FbiActiveJobDto`). */
const FBI_JOB_TYPE_LABELS: Record<string, string> = {
  test_connection: "Test de connexion",
  discover_emarque: "Téléchargement d'une feuille e-Marque",
  reconcile_schedule: "Comparaison du calendrier",
  check_derogation: "Vérification d'une dérogation",
  check_all_derogations: "Vérification de toutes les dérogations",
  import_licences: "Import des licences",
  create_derogation: "Envoi d'une dérogation",
  respond_derogation: "Réponse à une dérogation",
};

function AutomaticRow({ icon, title, detail, href, link }: { icon: ReactNode; title: string; detail: string; href: string; link: string }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 sm:px-5">
      <span aria-hidden className="inline-flex text-accent-text [&_svg]:size-4">
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 basis-52 flex-col">
        <span className="text-sm font-medium text-foreground">{title}</span>
        <span className="type-meta">{detail}</span>
      </span>
      <Link href={href} className="text-sm font-medium text-accent-text underline-offset-4 hover:underline">
        {link}
      </Link>
    </li>
  );
}

/** État lu en base ; illisible, la carte est simplement absente. */
async function readServices(clubId: string): Promise<ServicesStatusDto | null> {
  try {
    return await getServicesStatus(clubId);
  } catch (error) {
    unstable_rethrow(error); // redirection /login sur 401 : ne jamais l'avaler
    logError("Lecture de l'état de l'ordinateur du club échouée", error, { clubId });
    return null;
  }
}

/** FBI : ce qui tourne, ce qui se fait seul, puis identifiants et actions à la demande, repliés tant que tout va bien. */
export default async function FbiIntegrationPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubAdminContext(clubSlug);

  const { fbi } = await api.integrations.get(club.id);
  const services = fbi.configured ? await readServices(club.id) : null;
  const computer = services ? serviceRows(services).find((row) => row.key === "clubComputer") : undefined;
  const failing = fbi.configured && !fbi.connected;
  const now = new Date().toISOString();
  const suivi = `/c/${clubSlug}/admin`;

  return (
    <PageContainer width="default">
      <PageHeader
        back={{ href: `/c/${clubSlug}/admin/integrations`, label: "Intégrations" }}
        title="FBI"
        description={
          fbi.configured
            ? "Ajoute les feuilles de match, les statistiques et les dérogations. Tout se fait seul."
            : "Optionnel : ajoute les feuilles de match, les statistiques et les dérogations. Sans FBI, le calendrier et les résultats fonctionnent normalement."
        }
        meta={
          <>
            <StatusBadge tone={!fbi.configured ? "neutral" : failing ? "danger" : "success"}>{!fbi.configured ? "Non configuré" : failing ? "En erreur" : "Connecté"}</StatusBadge>
            {fbi.lastLoginAt ? <span className="type-meta">Dernier accès {since(fbi.lastLoginAt, now)}</span> : null}
          </>
        }
      />

      {failing && fbi.lastError ? (
        <Notice tone="danger" title="Dernière erreur">
          {fbi.lastError}
        </Notice>
      ) : null}
      {fbi.activeJob ? (
        <Notice tone="info" icon={<Loader2 className="animate-spin" />} title={`En cours : ${FBI_JOB_TYPE_LABELS[fbi.activeJob.type] ?? "opération FBI"}, commencée ${since(fbi.activeJob.startedAt, now)}`}>
          Les autres actions FBI attendent qu&apos;elle se termine.
        </Notice>
      ) : null}

      {computer ? (
        <Card className="flex flex-wrap items-center gap-3">
          <span aria-hidden className="inline-flex text-accent-text [&_svg]:size-5">
            <Laptop />
          </span>
          <div className="flex min-w-0 flex-1 basis-52 flex-col">
            <h2 className="type-card text-foreground">{computer.title}</h2>
            <p className="type-meta">{computer.detail}</p>
            {computer.state === "warning" ? <p className="text-sm text-foreground">{computer.action}</p> : null}
          </div>
          <ServiceBadge row={computer} />
        </Card>
      ) : null}

      {fbi.configured ? (
        <Card padded={false}>
          <h2 className="type-card px-4 pt-4 text-foreground sm:px-5">Ce qui se fait tout seul</h2>
          <ul className="mt-2 divide-y divide-border">
            <AutomaticRow
              icon={<FileText />}
              title="Feuilles e-Marque et stats"
              detail={fbi.autoImportEmarque ? "Cherchées après chaque match joué, pendant 7 jours" : "Désactivé. Pour changer ce réglage, contactez l'équipe Ball Manager"}
              href={`${suivi}/stats`}
              link="Voir Stats"
            />
            <AutomaticRow icon={<CalendarSearch />} title="Calendrier" detail="Comparé à la FFBB une fois par jour" href={`${suivi}/issues`} link="Voir Anomalies" />
            <AutomaticRow icon={<CalendarClock />} title="Dérogations" detail="Vérifiées une fois par jour" href={`${suivi}/derogations`} link="Voir Dérogations FBI" />
          </ul>
        </Card>
      ) : null}

      <div className="flex flex-col gap-3">
        <Fold open={!fbi.configured || failing} icon={<KeyRound className="text-accent-text" />} title="Identifiants FBI" hint={fbi.username ? `${fbi.username}, mot de passe enregistré` : "Jamais partagés avec un autre club"}>
          <div className="p-4 sm:p-5">
            <FbiCredentialsForm clubId={club.id} />
          </div>
        </Fold>
        {fbi.configured ? (
          <Fold open={failing} icon={<Zap className="text-accent-text" />} title="Lancer une action maintenant" hint="Exécutée par l'ordinateur du club quand il est allumé">
            <FbiActions clubId={club.id} />
          </Fold>
        ) : null}
      </div>
    </PageContainer>
  );
}
