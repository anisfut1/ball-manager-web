import { Notice } from "@/components/ui/Notice";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/Table";
import type { SheetScoreDto } from "@/lib/api/matches";

const OVERTIME = 5;
const periodLabel = (period: number) => (period === OVERTIME ? "Prolongations" : `Période ${period}`);
const value = (score: number | null) => (score === null ? <span className="text-muted">Non lu</span> : score);

/** Ce qui n'a pas pu être lu, en toutes lettres : « Période 2 (Agde) ». */
function unreadScores(score: SheetScoreDto, home: string, away: string): string[] {
  const rows = [{ label: "Score final", home: score.home, away: score.away }, ...score.periods.map((p) => ({ label: periodLabel(p.period), home: p.home, away: p.away }))];
  const unread = rows.flatMap((row) => [row.home === null ? `${row.label} (${home})` : null, row.away === null ? `${row.label} (${away})` : null]).filter((text) => text !== null);
  return score.periods.length === 0 ? [...unread, "Score de chaque période"] : unread;
}

/** Scores inscrits sur la feuille e-Marque (US-05), distincts du score FFBB affiché en haut de la fiche. */
export function SheetScores({ score, home, away, canDownload = false }: { score: SheetScoreDto; home: string; away: string; canDownload?: boolean }) {
  const unread = unreadScores(score, home, away);
  return (
    <section aria-label="Scores de la feuille" className="mt-6 flex flex-col gap-3">
      <p className="type-eyebrow">Scores de la feuille</p>
      <Table>
        <THead>
          <Tr>
            <Th>Période</Th>
            <Th align="right">{home}</Th>
            <Th align="right">{away}</Th>
          </Tr>
        </THead>
        <TBody>
          {score.periods.map((p) => (
            <Tr key={p.period}>
              <Td>{periodLabel(p.period)}</Td>
              <Td align="right" numeric>{value(p.home)}</Td>
              <Td align="right" numeric>{value(p.away)}</Td>
            </Tr>
          ))}
          <Tr>
            <Td className="font-medium">Score final</Td>
            <Td align="right" numeric className="font-medium">{value(score.home)}</Td>
            <Td align="right" numeric className="font-medium">{value(score.away)}</Td>
          </Tr>
        </TBody>
      </Table>
      {unread.length > 0 ? (
        <Notice tone="warning" title="Certains scores n'ont pas pu être lus">
          {unread.join(", ")}.{canDownload ? " Téléchargez la feuille pour les vérifier." : ""}
        </Notice>
      ) : null}
    </section>
  );
}
