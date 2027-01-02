import { useEffect, useState } from "react";

/** Message flottant, parti de lui-même après 4 s. À rendre avec `Toast`. */
export function useToast() {
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);
  return [toast, setToast] as const;
}
