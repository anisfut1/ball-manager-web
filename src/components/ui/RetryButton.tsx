"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { Button } from "./Button";

/** « Réessayer » d'un bloc rendu par le serveur : recharge ses données, sans quitter la page (REGLES_UI.md §5). */
export function RetryButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button variant="secondary" icon={<RotateCcw />} loading={pending} onClick={() => startTransition(() => router.refresh())}>
      Réessayer
    </Button>
  );
}
