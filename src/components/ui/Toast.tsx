import type { ReactNode } from "react";
import { CheckCircle2, Info, OctagonAlert } from "lucide-react";
import { cn } from "./cn";
import { Portal } from "./Portal";

/**
 * Toast flottant (confirmation d'action) — au-dessus de la barre du
 * bas, `role=status` (annoncé sans voler le focus). Dit ce qui a été fait, pas « Succès » (REGLES_UI.md §4).
 */
export function Toast({ message, tone = "success" }: { message: ReactNode; tone?: "success" | "info" | "danger" }) {
  const icons = { success: <CheckCircle2 className="text-success" />, info: <Info className="text-info" />, danger: <OctagonAlert className="text-danger" /> };
  // Hors du bloc qui l'annonce : il se voit même si ce bloc est caché par un changement de vue.
  return (
    <Portal>
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom)+10px)] z-[65] flex justify-center px-4 lg:bottom-6 lg:pl-[var(--sidebar-width)]">
        <p
          role={tone === "danger" ? "alert" : "status"}
          className={cn(
            "surface-glass surface-floating pointer-events-auto flex min-h-[54px] max-w-md items-center gap-3 rounded-[27px] px-5 py-3 text-[15px] font-semibold text-foreground [animation:rise-in_var(--duration-slow)_var(--ease-out)] [&_svg]:size-5 [&_svg]:shrink-0",
          )}
        >
          <span aria-hidden className="inline-flex">{icons[tone]}</span>
          <span className="text-reflow">{message}</span>
        </p>
      </div>
    </Portal>
  );
}
