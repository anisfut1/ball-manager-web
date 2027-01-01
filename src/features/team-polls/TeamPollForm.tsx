"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Switch } from "@/components/ui/Switch";
import { autoReminderText } from "@/features/polls/auto-reminder";
import { ArrowLeft, Plus, X } from "lucide-react";
import type { CreateTeamPollDto, PollDto } from "@/lib/api/polls";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { Field, FormMessage, Input, Textarea } from "@/components/ui/Field";
import { BackButton } from "@/components/ui/PageHeader";
import { StepFoot } from "@/components/ui/Steps";
import { cn } from "@/components/ui/cn";
import { isAdultTeam } from "@/features/teams/team-groups";
import { TeamGrid } from "@/features/teams/TeamGrid";
import { joinNames } from "@/features/team-life/reach";
import { useLeaveGuard } from "@/lib/ui/use-leave-guard";
import { useSteps } from "@/lib/ui/use-steps";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { formatDateTime } from "@/features/polls/format";
import { PhonePreview } from "@/features/polls/PhonePreview";
import { ChoiceChip } from "@/features/polls/ChoiceChip";
import { publicTeamPolls } from "@/lib/api/polls";
import { CoachGate } from "./CoachGate";
import { teamPollError } from "./errors";
import type { ManagedTeam } from "./managed-teams";
import { CLOSE_PRESETS, closesAtOf, DETAILS_MAX, draftErrors, initialDraft, OPTION_MAX, OPTIONS_LIMIT, OPTIONS_MIN, QUESTION_MAX, teamPollsHref, TITLE_MAX, toCreateBody, type DraftField, type TeamPollDraft } from "./model";

/** « Nouveau sondage » : l'équipe de la page d'où l'on vient est déjà choisie. */
export function NewTeamPollApp({ clubSlug, timezone, initialTeamId }: { clubSlug: string; timezone: string; initialTeamId: string | null }) {
  const router = useRouter();
  return (
    <CoachGate clubSlug={clubSlug}>
      {({ teams, tokens }) => (
        <TeamPollForm
          backHref={teamPollsHref(clubSlug)}
          teams={teams}
          timezone={timezone}
          initialTeamId={initialTeamId}
          create={(body) => publicTeamPolls.create(clubSlug, tokens, body)}
          // `replace` : le retour arrière ne ramène jamais au formulaire d'un sondage déjà envoyé.
          onSent={(poll) => router.replace(teamPollsHref(clubSlug, `/${poll.id}/resultats?envoye=1`))}
        />
      )}
    </CoachGate>
  );
}

/** Deux étapes sur téléphone : écrire, puis l'aperçu d'où part l'envoi. Côte à côte sur ordinateur. */
export function TeamPollForm({ backHref, teams, timezone, initialTeamId, create, onSent }: { backHref: string; teams: ManagedTeam[]; timezone: string; initialTeamId: string | null; create: (body: Omit<CreateTeamPollDto, "tokens">) => Promise<PollDto>; onSent: (poll: PollDto) => void }) {
  const [start] = useState<TeamPollDraft>(() => {
    const known = teams.find((t) => t.id === initialTeamId) ?? (teams.length === 1 ? teams[0] : undefined);
    return initialDraft(known ? [known.id] : []);
  });
  const [draft, setDraft] = useState(start);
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
  const valid = Object.keys(errors).length === 0;
  const title = useRef<HTMLHeadingElement>(null);
  const { step, go, back, rewind } = useSteps(2, valid || sending ? 2 : 1, title);
  const [sent, setSent] = useState(false);
  useLeaveGuard(!sent && draft !== start, () => confirm({ title: "Quitter sans envoyer ?", description: "Ce que tu as écrit sera perdu.", confirmLabel: "Quitter", cancelLabel: "Continuer à écrire" }));

  /** Le premier champ en erreur reçoit le focus, une fois marqué `aria-invalid`. */
  function check(): boolean {
    setSubmitted(true);
    setFailure(null);
    if (valid) return true;
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"] button')?.focus());
    return false;
  }

  async function submit() {
    if (sending || !check()) return;
    const body = toCreateBody(draft, new Date(), timezone);
    if (!body) {
      setFailure("La date de fin est passée entre-temps : choisis-en une autre.");
      return;
    }
    setSending(true);
    try {
      const poll = await create(body);
      setSent(true);
      await rewind();
      onSent(poll);
    } catch (error) {
      setFailure(teamPollError(error, "Le sondage n'est pas parti."));
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {step === 2 ? (
          <button type="button" onClick={back} className="-ml-2 inline-flex min-h-11 w-fit items-center gap-1.5 px-2 text-[15px] font-medium text-muted hover:text-foreground lg:hidden">
            <ArrowLeft aria-hidden strokeWidth={1.5} className="size-4" />
            Le sondage
          </button>
        ) : null}
        <BackButton href={backHref} label="Sondages" className={step === 2 ? "max-lg:hidden" : undefined} />
        <h1 ref={title} tabIndex={-1} className="type-title scroll-mt-24 text-foreground outline-none">
          <span className={step === 2 ? "max-lg:hidden" : undefined}>Nouveau sondage</span>
          {step === 2 ? <span className="lg:hidden">Tout est bon ?</span> : null}
        </h1>
      </div>
      <fieldset disabled={sending} className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <form
          ref={formRef}
          noValidate
          aria-label="Nouveau sondage"
          className={cn("flex min-w-0 flex-col gap-4", step === 2 && "max-lg:hidden")}
          onSubmit={(e) => {
            e.preventDefault();
            // Ordinateur : l'aperçu est déjà à côté, Entrée ne fait que vérifier.
            if (check() && !window.matchMedia("(min-width: 1024px)").matches) go(2);
          }}
        >
          <div className="surface-card flex flex-col gap-5 p-5">
            <Field label="Titre" required error={shown("title")} hint={counter(draft.title, TITLE_MAX) ?? "Court, comme « Tournoi de Noël »"}>
              {(props) => <Input {...props} variant="soft" value={draft.title} onBlur={() => draft.title && touch("title")} onChange={(e) => change({ title: e.target.value })} />}
            </Field>
            <Field label="Question" required error={shown("question")} hint={counter(draft.question, QUESTION_MAX)}>
              {(props) => <Input {...props} variant="soft" value={draft.question} onBlur={() => draft.question && touch("question")} onChange={(e) => change({ question: e.target.value })} />}
            </Field>
            <Field label="Précisions" optional error={shown("details")} hint={counter(draft.details, DETAILS_MAX)}>
              {(props) => <Textarea {...props} variant="soft" value={draft.details} onChange={(e) => (touch("details"), change({ details: e.target.value }))} />}
            </Field>
          </div>

          <section aria-labelledby="answers-title" className="surface-card flex flex-col gap-4 p-5">
            <h2 id="answers-title" className="type-section text-foreground">
              Réponse
            </h2>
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
              <p className="text-sm text-muted">Chacun répond par un court texte. Aucun choix à prévoir.</p>
            ) : (
              <div className="flex flex-col gap-2">
                <ul className="flex flex-col gap-2">
                  {draft.options.map((option, index) => (
                    <li key={index} className="relative">
                      <Input
                        variant="soft"
                        className={draft.options.length > OPTIONS_MIN ? "pr-14" : undefined}
                        aria-label={`Choix ${index + 1}`}
                        placeholder={`Choix ${index + 1}`}
                        aria-invalid={shown("options") ? true : undefined}
                        maxLength={OPTION_MAX}
                        value={option}
                        onChange={(e) => change({ options: draft.options.map((o, i) => (i === index ? e.target.value : o)) })}
                      />
                      {draft.options.length > OPTIONS_MIN ? (
                        <button type="button" aria-label={`Retirer le choix ${index + 1}`} onClick={() => change({ options: draft.options.filter((_, i) => i !== index) })} className="absolute right-1 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:text-foreground">
                          <X aria-hidden className="size-[18px]" />
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
                <FieldError message={shown("options")} />
                <Button variant="ghost" className="-ml-2 self-start" icon={<Plus />} disabled={draft.options.length >= OPTIONS_LIMIT} onClick={() => change({ options: [...draft.options, ""] })}>
                  Ajouter un choix
                </Button>
              </div>
            )}
          </section>

          <section aria-labelledby="teams-title" className="surface-card flex flex-col gap-4 p-5">
            <div className="text-reflow">
              <h2 id="teams-title" className="type-section text-foreground">
                Pour
              </h2>
              <p className="mt-0.5 text-sm text-muted">Les joueurs, leurs parents et les coachs de ces équipes</p>
            </div>
            <div data-invalid={shown("teams") ? true : undefined} className="flex flex-col gap-4">
              <TeamGrid
                teams={teams.map((t) => ({ id: t.id, label: t.name }))}
                selected={draft.teamIds}
                onToggle={(id) => {
                  touch("teams");
                  change({ teamIds: draft.teamIds.includes(id) ? draft.teamIds.filter((t) => t !== id) : [...draft.teamIds, id] });
                }}
              />
            </div>
            <FieldError message={shown("teams")} />
          </section>

          <section aria-labelledby="end-title" className="surface-card flex flex-col gap-4 p-5">
            <div className="text-reflow">
              <h2 id="end-title" className="type-section text-foreground">
                Fin du sondage
              </h2>
              {closesLabel ? <p className="mt-0.5 text-sm text-muted">Jusqu&apos;au {closesLabel}</p> : null}
            </div>
            <div role="group" aria-label="Fin du sondage" className="flex flex-wrap gap-2 [&>button]:h-11 [&>button]:px-4 [&>button]:text-[15px]">
              {CLOSE_PRESETS.map((preset) => (
                <ChoiceChip key={preset.id} on={draft.close === preset.id} label={preset.label} onClick={() => change({ close: preset.id })} />
              ))}
              <ChoiceChip on={draft.close === "custom"} label="Autre date" onClick={() => change({ close: "custom" })} />
            </div>
            {draft.close === "custom" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Date de fin" required error={shown("closesAt")}>
                  {(props) => <Input {...props} variant="soft" type="date" value={draft.closeDate} onChange={(e) => (e.target.value && draft.closeTime && touch("closesAt"), change({ closeDate: e.target.value }))} />}
                </Field>
                <Field label="Heure de fin" required>
                  {(props) => <Input {...props} variant="soft" type="time" value={draft.closeTime} onChange={(e) => (e.target.value && draft.closeDate && touch("closesAt"), change({ closeTime: e.target.value }))} />}
                </Field>
              </div>
            ) : null}
            <Switch label="Relance automatique" description={reminder.text} disabled={reminder.tooShort} checked={draft.autoRemind && !reminder.tooShort} onChange={(autoRemind) => change({ autoRemind })} />
            <Switch label="Montrer les résultats à ceux qui ont répondu" description="Les totaux seulement, jamais les noms. Désactivé : seuls les coachs et le club les voient." checked={draft.playersSeeResults} onChange={(playersSeeResults) => change({ playersSeeResults })} />
          </section>

          <div className="lg:hidden">{submitted && !valid ? <FormMessage tone="danger">Corrige les champs en rouge.</FormMessage> : null}</div>
          <StepFoot>
            <Button type="submit" variant="primary" size="lg">
              Voir l&apos;aperçu
            </Button>
          </StepFoot>
        </form>

        <div className={cn("flex min-w-0 flex-col gap-4 lg:sticky lg:top-24", step === 1 && "max-lg:hidden")}>
          <PhonePreview title={draft.title} question={draft.question} answerType={draft.answerType} options={draft.options} closesLabel={closesLabel} teamLabel={names.join(", ")} />
          <p className="text-reflow px-1 text-sm text-muted">{names.length ? `Les ${names.every(isAdultTeam) ? "joueurs et coachs" : "joueurs, parents et coachs"} de ${joinNames(names)} le recevront. Tu ne pourras plus le modifier.` : "Choisis au moins une équipe."}</p>
          {failure ? <FormMessage tone="danger">{failure}</FormMessage> : submitted && !valid ? <FormMessage tone="danger">Corrige les champs en rouge avant d&apos;envoyer.</FormMessage> : null}
          <StepFoot always>
            <Button variant="primary" size="lg" loading={sending} onClick={() => void submit()}>
              {sending ? "Envoi…" : "Envoyer le sondage"}
            </Button>
          </StepFoot>
        </div>
      </fieldset>
      {confirmDialog}
    </div>
  );
}

/** Le compteur n'apparaît qu'à l'approche de la limite. */
const counter = (value: string, max: number): string | undefined => (value.length > max * 0.8 ? `${value.length} sur ${max}` : undefined);

function FieldError({ message }: { message: string | undefined }) {
  return message ? (
    <p role="alert" className="text-[13px] font-medium text-danger">
      {message}
    </p>
  ) : null;
}
