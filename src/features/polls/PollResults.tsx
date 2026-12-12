"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { PollResultsDto } from "@/lib/api/polls";
import { categoriesParam } from "@/lib/api/polls";
import { CategoryFilter } from "./CategoryFilter";
import { parseCategories, toggleCategory } from "./results";
import { ResultsChart } from "./ResultsChart";
import { ResultsStrip } from "./ResultsStrip";

/**
 * Chiffres, filtre par catégories et graphique. Le filtre vit dans l'URL
 * (`?categories=U11,_none`) : la page serveur recharge les résultats filtrés.
 */
export function PollResults({ results, categoryOptions, timezone }: { results: PollResultsDto; categoryOptions: { category: string | null; label: string }[]; timezone: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selection = parseCategories(searchParams.get("categories"));

  function go(next: readonly (string | null)[]) {
    const params = new URLSearchParams(searchParams.toString());
    if (next.length) params.set("categories", categoriesParam(next));
    else params.delete("categories");
    // Une autre sélection repart de la première page de la liste.
    params.delete("cursor");
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const onToggle = (category: string | null) => go(toggleCategory(selection, category));
  const onClear = () => go([]);

  return (
    <div className="flex flex-col gap-6">
      <CategoryFilter options={categoryOptions} selection={selection} onToggle={onToggle} onClear={onClear} />
      <ResultsStrip results={results} timezone={timezone} />
      <ResultsChart results={results} selection={selection} onToggleCategory={onToggle} onClearSelection={onClear} />
    </div>
  );
}
