/** Message écrit par le coach en relançant ; affiché tant que la personne n'a pas répondu (l'API et la carte décident). */
export function CoachReminder({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="rounded-[var(--radius-md)] border border-border bg-surface px-3.5 py-2.5">
      <p className="text-[13px] font-medium text-foreground">Relance de ton coach</p>
      <p className="text-reflow mt-0.5 whitespace-pre-line text-sm text-foreground">{message}</p>
    </div>
  );
}
