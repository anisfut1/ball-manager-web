"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Photo d'une personne, avec repli si elle ne se charge pas (URL signée
 * expirée, accès refusé). `src` est affichée telle quelle, jamais construite
 * ni modifiée. `fallback` sert aussi quand il n'y a pas de photo.
 */
export function PhotoWithFallback({ src, alt, className, loading, fallback }: { src?: string | null; alt: string; className?: string; loading?: "lazy"; fallback: ReactNode }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  // Une image en échec AVANT l'hydratation (rendu serveur) ne déclenche
  // jamais `onError` côté React : on vérifie son état réel au montage (comme Logo.tsx).
  useEffect(() => {
    const img = imgRef.current;
    if (src && img && img.complete && img.naturalWidth === 0) setFailedSrc(src);
  }, [src]);

  if (!src || failedSrc === src) return <>{fallback}</>;
  // eslint-disable-next-line @next/next/no-img-element -- URL signée par le back, hors domaines Next configurés
  return <img ref={imgRef} src={src} alt={alt} loading={loading} onError={() => setFailedSrc(src)} className={className} />;
}
