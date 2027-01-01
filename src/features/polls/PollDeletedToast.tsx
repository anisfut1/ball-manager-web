"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Toast } from "@/components/ui/Toast";
import { rememberInUrl } from "@/lib/ui/remember-in-url";

/** Toast « Sondage supprimé » après retour sur la liste (`?deleted=1`), puis nettoie l'URL. */
export function PollDeletedToast() {
  const deleted = useSearchParams().get("deleted") === "1";
  const [visible, setVisible] = useState(deleted);

  useEffect(() => {
    if (!deleted) return;
    // Sans naviguer : l'adresse nue peut être gardée 30 s, avec le sondage supprimé.
    rememberInUrl({ deleted: null });
  }, [deleted]);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setVisible(false), 4000);
    return () => clearTimeout(timer);
  }, [visible]);

  return visible ? <Toast message="Sondage supprimé" /> : null;
}
