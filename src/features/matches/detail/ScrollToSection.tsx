"use client";

import { useEffect } from "react";

/** Amène à un bloc de la page ouverte par une ancienne adresse (`?tab=emarque`). */
export function ScrollToSection({ id }: { id: string }) {
  useEffect(() => {
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [id]);
  return null;
}
