"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import type { CoachBoardDto } from "@/lib/api/teamLife";
import { decimal, shortNames, type Mark } from "./coach-board";
import { dayOf } from "./labels";

/** Séances montrées d'abord : lisibles sur un petit téléphone. */
const SHOWN = 5;

const MARK: Record<"PRESENT" | "LATE" | "ABSENT", { cell: string; word: string }> = {
  PRESENT: { cell: "bg-foreground text-surface-raised", word: "présent" },
  LATE: { cell: "bg-warning-soft text-warning", word: "en retard" },
  ABSENT: { cell: "bg-danger-soft text-danger", word: "absent" },
};

/** Assiduité : joueur par joueur, les plus absents d'abord. Une date ouvre la séance. */
export function AttendanceHistory({ history, timezone, onOpenTraining }: { history: CoachBoardDto["history"]; timezone: string; onOpenTraining: (occurrenceId: string) => void }) {
  const [all, setAll] = useState(false);
  const { players, average } = history;
  const names = shortNames(players.map((p) => p.licencie));
  const total = history.sessions.length;
  const from = all ? 0 : Math.max(0, total - SHOWN);
  const sessions = history.sessions.slice(from);
  const shortDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { timeZone: timezone, day: "numeric", month: "numeric" });

  return (
    <section aria-labelledby="attendance-title" className="surface-card flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="attendance-title" className="type-card text-foreground">
            Assiduité
          </h2>
          {total ? <p className="text-sm text-muted">{sessions.length > 1 ? `${sessions.length} dernières séances` : "Dernière séance"}, les plus absents d&apos;abord</p> : null}
        </div>
        {total && average !== null ? (
          <p className="shrink-0 text-right">
            <span className="type-numeric block text-3xl font-semibold leading-none tracking-[-0.045em] text-foreground">{decimal(average)}</span>
            <span className="whitespace-nowrap text-[13px] text-muted">en moyenne, sur {players.length}</span>
          </p>
        ) : null}
      </div>
      {total === 0 || average === null ? (
        <p className="text-[15px] text-muted">Les présences d&apos;une séance, une fois validées, donneront ce bilan.</p>
      ) : (
        <>
          <table className="w-full table-fixed border-collapse">
            <caption className="sr-only">Présences, joueur par joueur</caption>
            <thead>
              <tr>
                <th scope="col" className={cn("sm:w-auto", all ? "w-16" : "w-[6.5rem]")}>
                  <span className="sr-only">Joueur</span>
                </th>
                {sessions.map((s) => (
                  <th key={s.id} scope="col" className="p-0 font-normal sm:w-12">
                    <button type="button" aria-label={`Ouvrir la séance du ${dayOf(s.startsAt, timezone)}, ${s.present} présents`} onClick={() => onOpenTraining(s.id)} className="type-numeric min-h-11 w-full rounded-[var(--radius-sm)] text-center text-xs text-muted underline-offset-2 hover:text-foreground hover:underline">
                      {/* Téléphone : le mois passe sous le jour. */}
                      {shortDate(s.startsAt).split("/").map((part, i) => (
                        <span key={i} className={cn("block leading-tight sm:inline", i === 0 && "font-semibold text-foreground sm:font-normal sm:text-inherit")}>
                          {i ? <span className="max-sm:hidden">/</span> : null}
                          {part}
                        </span>
                      ))}
                    </button>
                  </th>
                ))}
                <th scope="col" className="w-10 text-right text-xs font-normal text-muted">
                  <abbr title={`absences sur ${total} séances`} className="no-underline">
                    abs.
                  </abbr>
                </th>
              </tr>
            </thead>
            <tbody>
              {players.map((p) => (
                <tr key={p.licencie.id} className="border-t border-border">
                  <th scope="row" className="truncate py-2 text-left text-[15px] font-semibold tracking-[-0.02em] text-foreground">
                    {names.get(p.licencie.id)}
                  </th>
                  {p.marks.slice(from).map((m, i) => (
                    <Cell key={sessions[i]!.id} mark={m} small={all} />
                  ))}
                  <td className={cn("type-numeric text-right text-[15px]", p.absent ? "font-semibold text-foreground" : "text-subtle")}>{p.absent}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border">
                <th scope="row" className="py-2 text-left text-[13px] font-normal text-muted">
                  Présents
                </th>
                {sessions.map((s) => (
                  <td key={s.id} className="type-numeric text-center text-[15px] font-semibold text-foreground">
                    {s.present}
                  </td>
                ))}
                <td />
              </tr>
            </tfoot>
          </table>
          <p className="text-[13px] text-muted">R en retard, A absent, ? non relevé. À droite, les absences{total > 1 ? ` sur ${total} séances` : ""}</p>
          {total > SHOWN ? (
            <Button className="self-start" aria-expanded={all} onClick={() => setAll(!all)}>
              {all ? `Voir les ${SHOWN} dernières` : `Voir les ${total} séances`}
            </Button>
          ) : null}
        </>
      )}
    </section>
  );
}

function Cell({ mark, small }: { mark: Mark; small: boolean }) {
  const m = mark ? MARK[mark] : null;
  return (
    <td className="p-0">
      <span aria-hidden className={cn("mx-auto flex aspect-square w-[calc(100%-3px)] max-w-7 items-center justify-center rounded-full text-xs font-semibold", small && "max-sm:text-[10px]", m ? m.cell : "text-muted shadow-[inset_0_0_0_1.5px_var(--border-strong)]")}>
        {mark === "PRESENT" ? <Check className="size-3.5 max-w-[70%]" /> : mark === "LATE" ? "R" : mark === "ABSENT" ? "A" : "?"}
      </span>
      <span className="sr-only">{m?.word ?? "non relevé"}</span>
    </td>
  );
}
