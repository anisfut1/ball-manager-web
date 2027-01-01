import Link from "next/link";
import { ArrowLeftRight, ChevronRight, ClipboardList, FileSearch, FileText, MonitorSmartphone, TriangleAlert, UserRoundPlus } from "lucide-react";
import type { ReactNode } from "react";
import { SectionHeader } from "@/components/ui/PageHeader";
import { RetryButton } from "@/components/ui/RetryButton";
import { todoRows, type TodoKey, type TodoParts } from "./todo";

const ICONS: Record<TodoKey, ReactNode> = {
  derogations: <ArrowLeftRight />,
  issues: <TriangleAlert />,
  access: <UserRoundPlus />,
  collect: <FileText />,
  check: <FileSearch />,
  tables: <ClipboardList />,
  services: <MonitorSmartphone />,
};

/** « À traiter » : une ligne par sujet, qui ouvre la bonne page. Une partie en panne le dit, sans cacher les autres. */
export function TodoList({ base, parts }: { base: string; parts: TodoParts }) {
  const { rows, failed } = todoRows(base, parts);
  return (
    <section aria-labelledby="todo" className="flex flex-col gap-3">
      <SectionHeader id="todo" title="À traiter" className="px-1" action={rows.length ? <span className="text-sm text-muted">{`${rows.length} sujet${rows.length > 1 ? "s" : ""}`}</span> : undefined} />
      {rows.length ? (
        <ul className="surface-card divide-y divide-border px-5">
          {rows.map((row) => (
            <li key={row.key}>
              <Link href={row.href} className="row-link flex min-h-16 items-center gap-4 py-3">
                <span aria-hidden className="inline-flex shrink-0 text-foreground [&_svg]:size-5 [&_svg]:stroke-[1.8]">
                  {ICONS[row.key]}
                </span>
                <span className="text-reflow min-w-0 flex-1">
                  <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{row.title}</span>
                  {row.detail ? <span className="block text-sm text-muted">{row.detail}</span> : null}
                </span>
                <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-[18px] shrink-0 text-subtle" />
              </Link>
            </li>
          ))}
        </ul>
      ) : failed ? null : (
        <p className="surface-card p-5 text-base text-muted">Tout est à jour, rien ne vous attend.</p>
      )}
      {failed ? (
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <p className="text-[15px] text-muted">{rows.length ? "Une partie de la liste n'a pas pu être lue." : "La liste n'a pas pu être lue."}</p>
          <RetryButton />
        </div>
      ) : null}
    </section>
  );
}
