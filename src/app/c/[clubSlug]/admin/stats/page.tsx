import { redirect } from "next/navigation";

/** Ancienne adresse : les statistiques sont dans « Feuilles » depuis le plan 38. */
export default async function StatsTrackingPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  redirect(`/c/${clubSlug}/admin/feuilles?vue=toutes`);
}
