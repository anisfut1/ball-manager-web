import { cn } from "@/components/ui/cn";

/** Les chiffres d'une séance ou d'un match, côte à côte : le nombre en grand, son mot dessous. */
export function CountsRow({ items, className }: { items: readonly { label: string; /** `null` : pas encore connu. */ value: number | null }[]; className?: string }) {
  return (
    <dl className={cn("flex text-center", className)}>
      {items.map(({ label, value }) => (
        <div key={label} className="flex min-w-0 grow flex-col-reverse justify-end gap-1 border-l border-border px-1 first:border-l-0">
          <dt className="text-[13px] leading-tight text-muted">{label}</dt>
          <dd className={cn("type-numeric text-[34px] font-semibold leading-none tracking-[-0.045em]", value ? "text-foreground" : "text-subtle")}>{value ?? "–"}</dd>
        </div>
      ))}
    </dl>
  );
}
