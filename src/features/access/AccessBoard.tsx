"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CloudOff, UserCheck } from "lucide-react";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { RetryButton } from "@/components/ui/RetryButton";
import { EmptyState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import { AccountLinkQueue } from "@/features/accounts/AccountLinkQueue";
import { ClaimRequestsPanel } from "@/features/tables/ClaimRequestsPanel";
import type { AccountLinkQueueItemDto, AdminAccountLinkDto } from "@/lib/api/accounts";
import type { ClaimRequestDto, PublicAccessEntryDto } from "@/lib/api/tables";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { SignupLink } from "./SignupLink";
import { ToInvite } from "./ToInvite";
import { WithAccount } from "./WithAccount";

type View = "requests" | "invite" | "accounts";

/** Ce que seul un administrateur lit. `null` : lecture en panne. */
export interface AdminAccess {
  claims: ClaimRequestDto[] | null;
  access: { entries: readonly PublicAccessEntryDto[]; linksEndOn: string | null } | null;
  links: readonly AdminAccountLinkDto[] | null;
}

/**
 * « Qui a son espace ? » (plan 38) : tout ce qui concerne les accès, au même endroit. Un correspondant du club n'a que les
 * rattachements (`admin` absent), un administrateur les trois vues.
 */
export function AccessBoard({ clubId, clubSlug, queue, admin }: { clubId: string; clubSlug: string; queue: readonly AccountLinkQueueItemDto[] | null; admin?: AdminAccess }) {
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);
  const param = useSearchParams().get("vue");
  const view: View = admin && param === "inviter" ? "invite" : admin && param === "comptes" ? "accounts" : "requests";
  const claims = admin ? admin.claims : [];
  const access = admin?.access ?? null;
  return (
    <div className="flex flex-col gap-6">
      {admin ? (
        <ChoiceSegments
          label="Accès affichés"
          value={view}
          onChange={(next) => rememberInUrl({ vue: next === "invite" ? "inviter" : next === "accounts" ? "comptes" : null })}
          className="md:w-[27rem]"
          items={[
            { value: "requests", label: "Demandes" },
            { value: "invite", label: "À inviter" },
            { value: "accounts", label: "Avec un compte" },
          ]}
        />
      ) : null}
      {view === "requests" ? (
        <>
          {claims === null || queue === null ? <Unreadable text={claims === null && queue === null ? "Demandes indisponibles" : "Une partie des demandes est indisponible"} /> : null}
          {claims?.length === 0 && queue?.length === 0 ? <EmptyState icon={<UserCheck />} title="Aucune demande" description="Une personne qui demande son accès arrive ici." /> : null}
          {claims ? <ClaimRequestsPanel clubId={clubId} clubSlug={clubSlug} requests={claims} onDone={setToast} /> : null}
          {queue ? <AccountLinkQueue clubId={clubId} clubSlug={clubSlug} items={queue} onDone={setToast} /> : null}
        </>
      ) : access === null ? (
        <Unreadable text="Liste des accès indisponible" />
      ) : view === "invite" ? (
        <ToInvite clubId={clubId} clubSlug={clubSlug} entries={access.entries} linksEndOn={access.linksEndOn} />
      ) : (
        <WithAccount clubId={clubId} clubSlug={clubSlug} entries={access.entries} links={admin!.links} />
      )}
      {admin ? <SignupLink clubSlug={clubSlug} /> : null}
      {toast ? <Toast message={toast} /> : null}
    </div>
  );
}

function Unreadable({ text }: { text: string }) {
  return <EmptyState compact icon={<CloudOff />} title={text} description="Réessayez dans un instant." action={<RetryButton />} />;
}
