import { redirect } from "next/navigation";

/** Ancienne page « Synchronisation » : réunie avec les intégrations dans « Connexions » (plan 38). */
export default async function SyncPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  redirect(`/c/${clubSlug}/admin/integrations`);
}
