"use client";

import { useRouter } from "next/navigation";
import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

/** Une session existe, mais le compte n'a pas pu être lu : jamais « Se connecter » à quelqu'un qui l'est déjà. */
export function AccountUnreachable({ onRetry }: { onRetry: () => void }) {
  const router = useRouter();
  return (
    <div role="alert">
      <Notice tone="warning" title="Ton espace ne répond pas pour le moment">
        Tu es toujours connecté·e. Vérifie ta connexion internet, puis réessaie.
      </Notice>
      <Button className="mt-3" variant="secondary" icon={<RotateCw />} onClick={() => {
          onRetry();
          // L'en-tête est rendu par le serveur : il relit la session en même temps que la page.
          router.refresh();
        }}>
        Réessayer
      </Button>
    </div>
  );
}
