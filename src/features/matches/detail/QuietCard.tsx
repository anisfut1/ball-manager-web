import type { ReactNode } from "react";

/** Un bloc qui n'a encore rien à montrer : une ligne, pas un grand cadre vide. */
export function QuietCard({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return (
    <div className="surface-card flex items-center gap-4 px-5 py-4 sm:px-6">
      <span aria-hidden className="inline-flex text-subtle [&_svg]:size-[21px] [&_svg]:stroke-[1.8]">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-foreground">{title}</p>
        <p className="text-sm text-muted">{description}</p>
      </div>
    </div>
  );
}
