"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Switch } from "@/components/ui/Switch";
import { autoReminderText } from "@/features/polls/auto-reminder";
import { Plus, X } from "lucide-react";
import type { CreateTeamPollDto, PollDto } from "@/lib/api/polls";
import { Button, IconButton } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { Checkbox, Field, FormMessage, Input, Textarea } from "@/components/ui/Field";
import { PageHeader, SectionHeader } from "@/components/ui/PageHeader";
import { ChoiceSegments } from "@/features/polls/ChoiceSegments";
import { formatDateTime } from "@/features/polls/format";
import { PhonePreview } from "@/features/polls/PhonePreview";
import { ChoiceChip } from "@/features/polls/PickerDisclosure";
import { publicTeamPolls } from "@/lib/api/polls";
import { CoachGate } from "./CoachGate";
import { teamPollError } from "./errors";
import type { ManagedTeam } from "./managed-teams";
import { CLOSE_PRESETS, closesAtOf, DETAILS_MAX, draftErrors, initialDraft, OPTION_MAX, OPTIONS_LIMIT, OPTIONS_MIN, QUESTION_MAX, teamPollsHref, TITLE_MAX, toCreateBody, type DraftField, type TeamPollDraft } from "./model";

/** « Nouveau sondage » : l'équipe de la page d'où l'on vient est déjà cochée. */
export function NewTeamPollApp({ clubSlug, timezone, initialTeamId }: { clubSlug: string; timezone: string; initialTeamId: string | null }) {
  const router = useRouter();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader back={{ href: teamPollsHref(clubSlug), label: "Sondages" }} title="Nouveau sondage" description="Pose une question à tes équipes. Chaque famille reçoit une notification." />
      <CoachGate clubSlug={clubSlug}>
        {({ teams, tokens }) => (
          <TeamPollForm
            teams={teams}
            timezone={timezone}
            initialTeamId={initialTeamId}
            create={(body) => publicTeamPolls.create(clubSlug, tokens, body)}
            // `replace` : le retour arrière ne ramène jamais au formulaire d'un sondage déjà envoyé.
            onSent={(poll) => router.replace(teamPollsHref(clubSlug, `/${poll.id}/resultats?envoye=1`))}
          />
        )}
      </CoachGate>
    </div>
  );
}

export function TeamPollForm({ teams, timezone, initialTeamId, create, onSent }: { teams: ManagedTeam[]; timezone: string; initialTeamId: string | null; create: (body: Omit<CreateTeamPollDto, "tokens">) => Promise<PollDto>; onSent: (poll: PollDto) => void }) {
  const [draft, setDraft] = useState<TeamPollDraft>(() => {
    const known = teams.find((t) => t.id === initialTeamId) ?? (teams.length === 1 ? teams[0] : undefined);
    return initialDraft(known ? [known.id] : []);
  });
  // Rien en rouge à l'ouverture : une erreur apparaît dès qu'on a touché au champ, ou toutes à l'envoi.
  const [touched, setTouched] = useState<ReadonlySet<DraftField>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const formRef = useRef<HTMLFormElement>(null);

  const now = new Date();
  const errors = draftErrors(draft, now, timezone);
  const shown = (field: DraftField): string | undefined => (submitted || touched.has(field) ? errors[field] : undefined);
  const change = (patch: Partial<TeamPollDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setFailure(null);
  };
  const touch = (field: DraftField) => setTouched((t) => (t.has(field) ? t : new Set(t).add(field)));
  const closesAt = closesAtOf(draft, now, timezone);
  const closesLabel = closesAt && !errors.closesAt ? formatDateTime(closesAt, timezone) : null;
  const reminder = autoReminderText(closesAt, now, timezone, true);
  const names = teams.filter((t) => draft.teamIds.includes(t.id)).map((t) => t.name);

  async function submit() {
    if (sending) return;
    setSubmitted(true);
    setFailure(null);
    if (Object.keys(errors).length > 0) {
      // Le premier champ en erreur reçoit le focus, une fois marqué `aria-invalid`.
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    if (!(await confirm({ title: "Envoyer ce sondage ?", description: `Les joueurs, parents et coachs de ${names.join(", ")} recevront une notification. Tu ne pourras plus modifier le sondage.`, confirmLabel: "Envoyer" }))) return;
    const body = toCreateBody(draft, new Date(), timezone);
    if (!body) {
      setFailure("La date de fin est passée entre-temps : choisis-en une autre.");
      return;
    }
    setSending(true);
    try {
      onSent(await create(body));
    } catch (error) {
      setFailure(teamPollError(error, "Le sondage n'est pas parti."));
      setSending(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <form
        ref={formRef}
        noValidate
        aria-label="Nouveau sondage"
        className="surface-card flex min-w-0 flex-col divide-y divide-border"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <section className="flex flex-col gap-4 p-4 sm:p-6">
          <SectionHeader title="Question" />
          <Field label="Titre" required error={shown("title")} hint={`${draft.title.length}/${TITLE_MAX} · Court, visible sur la carte du sondage (ex. Tournoi de Noël).`}>
            {(props) => <Input {...props} value={draft.title} onBlur={() => draft.title && touch("title")} onChange={(e) => change({ title: e.target.value })} />}
          </Field>
          <Field label="Question" required error={shown("question")} hint={`${draft.question.length}/${QUESTION_MAX}`}>
            {(props) => <Input {...props} value={draft.question} onBlur={() => draft.question && touch("question")} onChange={(e) => change({ question: e.target.value })} />}
          </Field>
          <Field label="Précisions" optional error={shown("details")} hint={`${draft.details.length}/${DETAILS_MAX}`}>
            {(props) => <Textarea {...props} value={draft.details} onChange={(e) => (touch("details"), change({ details: e.target.value }))} />}
          </Field>
        </section>

        <section className="flex flex-col gap-4 p-4 sm:p-6">
          <SectionHeader title="Réponses" />
          <ChoiceSegments
            label="Type de réponse"
            value={draft.answerType}
            onChange={(answerType) => change({ answerType })}
            items={[
              { value: "single", label: "Un choix" },
              { value: "multiple", label: "Plusieurs" },
              { value: "text", label: "Texte libre" },
            ]}
          />
          {draft.answerType === "text" ? (
            <p className="type-meta">Chacun répond par un court texte. Aucun choix à prévoir.</p>
          ) : (
            <div className="flex flex-col gap-2">
              <ul className="flex flex-col gap-2">
                {draft.options.map((option, index) => (
                  <li key={index} className="flex items-center gap-2">
                    <Input
                      aria-label={`Choix ${index + 1}`}
                      aria-invalid={shown("options") ? true : undefined}
                      maxLength={OPTION_MAX}
                      value={option}
                      onChange={(e) => change({ options: draft.options.map((o, i) => (i === index ? e.target.value : o)) })}
                    />
                    {draft.options.length > OPTIONS_MIN ? (
                      <IconButton label={`Retirer le choix ${index + 1}`} onClick={() => change({ options: draft.options.filter((_, i) => i !== index) })}>
                        <X strokeWidth={1.5} />
                      </IconButton>
                    ) : null}
                  </li>
                ))}
              </ul>
              <FieldError message={shown("options")} />
              <Button variant="ghost" size="sm" className="self-start" icon={<Plus />} disabled={draft.options.length >= OPTIONS_LIMIT} onClick={() => change({ options: [...draft.options, ""] })}>
                Ajouter un choix
              </Button>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-3 p-4 sm:p-6">
          <SectionHeader title="Équipes" description="Les joueurs, leurs parents et les coachs de ces équipes reçoivent le sondage." />
          <div role="group" aria-label="Équipes" className="grid gap-x-4 sm:grid-cols-2">
            {teams.map((team) => (
              <Checkbox
                key={team.id}
                label={team.name}
                checked={draft.teamIds.includes(team.id)}
                aria-invalid={shown("teams") ? true : undefined}
                onChange={(e) => {
                  touch("teams");
                  change({ teamIds: e.target.checked ? [...draft.teamIds, team.id] : draft.teamIds.filter((id) => id !== team.id) });
                }}
              />
            ))}
          </div>
          <FieldError message={shown("teams")} />
        </section>

        <section className="flex flex-col gap-4 p-4 sm:p-6">
          <SectionHeader title="Clôture" />
          <div role="group" aria-label="Fin du sondage" className="flex flex-wrap gap-2">
            {CLOSE_PRESETS.map((preset) => (
              <ChoiceChip key={preset.id} on={draft.close === preset.id} label={preset.label} onClick={() => change({ close: preset.id })} />
            ))}
            <ChoiceChip on={draft.close === "custom"} label="Autre date…" onClick={() => change({ close: "custom" })} />
          </div>
          {draft.close === "custom" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Date de fin" required error={shown("closesAt")}>
                {(props) => <Input {...props} type="date" value={draft.closeDate} onChange={(e) => (e.target.value && draft.closeTime && touch("closesAt"), change({ closeDate: e.target.value }))} />}
              </Field>
              <Field label="Heure de fin" required>
                {(props) => <Input {...props} type="time" value={draft.closeTime} onChange={(e) => (e.target.value && draft.closeDate && touch("closesAt"), change({ closeTime: e.target.value }))} />}
              </Field>
            </div>
          ) : null}
          {closesLabel ? <p className="type-meta">Jusqu&apos;au {closesLabel}</p> : null}
          <Switch label="Relance automatique" description={reminder.text} disabled={reminder.tooShort} checked={draft.autoRemind && !reminder.tooShort} onChange={(autoRemind) => change({ autoRemind })} />
          <Switch label="Montrer les résultats aux joueurs" description="Les totaux seulement, jamais les noms. Désactivé : seuls les coachs et le club les voient." checked={draft.playersSeeResults} onChange={(playersSeeResults) => change({ playersSeeResults })} />
        </section>

        <footer className="flex flex-col gap-3 p-4 sm:p-6">
          {failure ? <FormMessage tone="danger">{failure}</FormMessage> : submitted && Object.keys(errors).length > 0 ? <FormMessage tone="danger">Corrige les champs en rouge avant d&apos;envoyer.</FormMessage> : null}
          <Button type="submit" variant="primary" loading={sending} className="w-full sm:w-auto sm:self-end">
            Envoyer le sondage
          </Button>
        </footer>
      </form>
      <aside className="min-w-0 lg:sticky lg:top-6">
        <PhonePreview title={draft.title} question={draft.question} answerType={draft.answerType} options={draft.options} closesLabel={closesLabel} teamLabel={names.join(", ")} />
      </aside>
      {confirmDialog}
    </div>
  );
}

function FieldError({ message }: { message: string | undefined }) {
  return message ? (
    <p role="alert" className="text-[13px] font-medium text-danger">
      {message}
    </p>
  ) : null;
}
