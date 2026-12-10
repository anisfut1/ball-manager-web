"use client";

import { useEffect } from "react";
import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/Button";

/** Export PDF : impression du navigateur (« Enregistrer en PDF »), feuille A4 paysage. */
export function PrintBookingButton() {
  return (
    <Button variant="primary" icon={<FileDown />} onClick={() => window.print()}>
      Exporter en PDF
    </Button>
  );
}

/**
 * `?pdf=1` (bouton « Exporter en PDF » de l'app, ouvert dans Safari) : la
 * feuille d'impression s'ouvre tout de suite, « Enregistrer en PDF » ou
 * partager, sans chercher le bouton.
 */
export function AutoPrintBooking() {
  useEffect(() => {
    const timer = window.setTimeout(() => window.print(), 400);
    return () => window.clearTimeout(timer);
  }, []);
  return null;
}
