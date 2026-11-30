"use client";

import { useEffect, useMemo, useState } from "react";
import { Lock } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { LicensedAccessGate } from "@/features/licensed-access/LicensedAccessGate";
import { usePublicIdentity, type PublicIdentity } from "@/features/public/PublicIdentityProvider";
import { ApiError } from "@/lib/api/client";
import { publicAdminCoachTasks, type CoachTaskListDto } from "@/lib/api/coachTasks";
import { CoachTasksManager } from "./CoachTasksManager";

/** Tâches coachs depuis l'espace licencié : licenciés « Admin » seulement (le serveur revérifie). */
export function PublicCoachTasksApp({ clubSlug, clubName, timeZone }: { clubSlug: string; clubName: string; timeZone: string }) {
  const { identity } = usePublicIdentity();
  if (identity === undefined) return <ListSkeleton rows={4} />;
  if (identity === null) return <LicensedAccessGate module="home" />;
  if (!identity.isClubAdmin) {
    return <EmptyState icon={<Lock />} title="Accès réservé" description="Les tâches coachs sont gérées par les admins du club." />;
  }
  return <Manager key={identity.token} clubSlug={clubSlug} clubName={clubName} timeZone={timeZone} identity={identity} />;
}

function Manager({ clubSlug, clubName, timeZone, identity }: { clubSlug: string; clubName: string; timeZone: string; identity: PublicIdentity }) {
  const client = useMemo(() => publicAdminCoachTasks(clubSlug, identity.token), [clubSlug, identity.token]);
  const [initial, setInitial] = useState<CoachTaskListDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    client
      .list()
      .then((data) => !cancelled && setInitial(data))
      .catch((err: unknown) => !cancelled && setError(err instanceof ApiError ? err.message : "Chargement impossible pour le moment."));
    return () => {
      cancelled = true;
    };
  }, [client]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ href: `/public/${clubSlug}/accueil`, label: "Accueil" }}
        eyebrow={clubName}
        title="Tâches coachs"
        description="La checklist de la semaine de chaque coach. Une tâche pour un coach ou pour tous les coachs, une seule fois ou récurrente. Les coachs la cochent depuis leur accueil."
      />
      {error ? <ErrorState title="Tâches indisponibles" description={error} /> : null}
      {!initial && !error ? <ListSkeleton rows={4} /> : null}
      {initial ? <CoachTasksManager client={client} playersHref={`/public/${clubSlug}/joueurs`} initial={initial} timeZone={timeZone} /> : null}
    </div>
  );
}
