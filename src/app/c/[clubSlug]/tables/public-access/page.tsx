import { redirect } from "next/navigation";

/** Ancienne adresse (emails, liens gardés) : les accès sont avec les joueurs depuis le plan 38. */
export default async function PublicAccessPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  redirect(`/c/${clubSlug}/joueurs/acces`);
}
