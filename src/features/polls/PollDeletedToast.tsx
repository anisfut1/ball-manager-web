"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Toast } from "@/components/ui/Toast";

/** Toast « Sondage supprimé » après retour sur la liste (`?deleted=1`), puis nettoie l'URL. */
export function PollDeletedToast() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const deleted = searchParams.get("deleted") === "1";
  const [visible, setVisible] = useState(deleted);

  useEffect(() => {
    if (!deleted) return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete("deleted");
    const rest = params.toString();
    router.replace(rest ? `${pathname}?${rest}` : pathname);
  }, [deleted, pathname, router, searchParams]);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setVisible(false), 4000);
    return () => clearTimeout(timer);
  }, [visible]);

  return visible ? <Toast message="Sondage supprimé" /> : null;
}
