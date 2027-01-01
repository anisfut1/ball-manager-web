"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, X } from "lucide-react";
import type { CreatePollDto, PollAudienceDto, PollAudiencePreviewDto, PollCategoryDto, PollDto, PollGroupDto } from "@/lib/api/polls";
import { Button } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { cn } from "@/components/ui/cn";
import { useConfirm } from "@/components/ui/Dialog";
import { Field, FormMessage, Input, Textarea } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { BackButton } from "@/components/ui/PageHeader";
import { StepFoot } from "@/components/ui/Steps";
import { Switch } from "@/components/ui/Switch";
import { zonedIso } from "@/features/derogation-requests/labels";
import { TeamTiles } from "@/features/licencies/TeamTiles";
import { CountsRow } from "@/features/team-life/CountsRow";
import { dateKeyOf, timeOf } from "@/features/team-life/labels";
import { TeamGrid } from "@/features/teams/TeamGrid";
import { useClubTimeHint } from "@/lib/ui/club-time";
import { useLeaveGuard } from "@/lib/ui/use-leave-guard";
import { useSteps } from "@/lib/ui/use-steps";
import { autoReminderText } from "./auto-reminder";
import { audienceOf, audienceSummary, emptyForm, formFromPoll, MAX_DETAILS, MAX_OPTIONS, MAX_QUESTION, MAX_TITLE, MIN_OPTIONS, QUESTION_FIELDS, toFieldError, toPollBody, validate, type FieldErrors, type PollFormState } from "./form";
import { formatDateTime, plural } from "./format";
import { PhonePreview } from "./PhonePreview";
import { ChoiceChip, TextAction } from "./ChoiceChip";
import { closesAtFromPreset, REOPEN_PRESETS } from "./reopen";

/** Équipe proposée : celles de `GET /polls/teams` (actives, avec au moins une personne active), `reachable` = ont un compte. */
export interface TeamChoice {
  id: string;
  name: string;
  reachable?: number;
}

export interface PollFormClient {
  audiencePreview: (audience: PollAudienceDto) => Promise<PollAudiencePreviewDto>;
  create: (body: CreatePollDto) => Promise<PollDto>;
  update: (pollId: string, body: CreatePollDto) => Promise<PollDto>;
  send: (pollId: string) => Promise<PollDto>;
}

const PREVIEW_DEBOUNCE_MS = 300;
const NO_CATEGORY = "_none";
/** Le compteur n'apparaît qu'à l'approche de la limite. */
const counter = (value: string, max: number): string | undefined => (value.length > max * 0.8 ? `${value.length} sur ${max}` : undefined);
const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

/**
 * Nouveau sondage du club, ou brouillon repris (plan 38). Téléphone : écrire, « Pour qui ? », puis l'aperçu d'où part
 * l'envoi. Ordinateur : côte à côte. Rien ne part sans dire à combien de personnes.
 */
export function PollForm({ client, clubSlug, timezone, categories, groups, teams, initial }: { client: PollFormClient; clubSlug: string; timezone: string; categories: PollCategoryDto[]; groups: PollGroupDto[]; teams: TeamChoice[]; initial?: PollDto }) {
  const router = useRouter();
  const [start] = useState<PollFormState>(() => (initial ? formFromPoll(initial, timezone) : emptyForm(new Date(), timezone)));
  const [form, setForm] = useState(start);
  const [pollId, setPollId] = useState<string | null>(initial?.id ?? null);
  /** Champs dont on montre les erreurs : ceux de l'étape qu'on a voulu quitter, ou tous. */
  const [checked, setChecked] = useState<"none" | "question" | "all">("none");
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  // Chiffres rattachés à l'audience qu'ils décrivent : périmés dès qu'elle change.
  const [previewed, setPreviewed] = useState<{ key: string; value: PollAudiencePreviewDto | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState<"save" | "send" | null>(null);
  const [done, setDone] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const formRef = useRef<HTMLFormElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  const now = new Date();
  const closesAt = form.closeDate && form.closeTime ? zonedIso(form.closeDate, form.closeTime, timezone) : null;
  const local = validate(form);
  if (closesAt && Date.parse(closesAt) <= now.getTime()) local.closesAt = "La date de fin doit être à venir.";
  const questionValid = QUESTION_FIELDS.every((field) => !local[field]);
  const valid = Object.keys(local).length === 0;
  const errors: FieldErrors = { ...(checked === "all" ? local : checked === "question" ? Object.fromEntries(QUESTION_FIELDS.flatMap((f) => (local[f] ? [[f, local[f]]] : []))) : {}), ...serverErrors };
  const { step, go, back, rewind } = useSteps(3, busy ? 3 : !questionValid ? 1 : valid ? 3 : 2, title);

  const audience = useMemo(() => audienceOf(form), [form]);
  const audienceKey = JSON.stringify(audience);
  const previewKey = `${audienceKey}#${attempt}`;
  const current = previewed?.key === previewKey ? previewed : null;
  const preview = current?.value ?? null;

  useLeaveGuard(!done && form !== start, () => confirm({ title: "Quitter sans enregistrer ?", description: "Ce sondage n'est pas gardé. Vous pouvez aussi le garder en brouillon.", confirmLabel: "Quitter", cancelLabel: "Continuer à écrire" }));

  function change(patch: Partial<PollFormState>) {
    setForm((previous) => ({ ...previous, ...patch }));
    setServerErrors({});
  }

  // Chiffres de l'audience : rappelés à chaque changement, après 300 ms sans frappe.
  useEffect(() => {
    const target = JSON.parse(audienceKey) as PollAudienceDto | null;
    if (!target) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      client.audiencePreview(target).then(
        (value) => !cancelled && setPreviewed({ key: previewKey, value }),
        (error: unknown) => {
          if (cancelled) return;
          setPreviewed({ key: previewKey, value: null });
          const known = toFieldError(error).audience;
          if (known) setServerErrors((previous) => ({ ...previous, audience: known }));
        },
      );
    }, PREVIEW_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [audienceKey, previewKey, client]);

  /** Le premier champ en erreur reçoit le focus, une fois marqué `aria-invalid`. */
  function check(scope: "question" | "all"): boolean {
    setChecked((previous) => (previous === "all" ? previous : scope));
    if (scope === "question" ? questionValid : valid) return true;
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"] button')?.focus());
    return false;
  }

  async function finish(action: "save" | "send") {
    if (busy || !check("all")) return;
    setBusy(action);
    setServerErrors({});
    try {
      const body = toPollBody(form, timezone);
      const saved = pollId ? await client.update(pollId, body) : await client.create(body);
      // Enregistré : un nouvel essai le modifie, il ne le recrée pas.
      setPollId(saved.id);
      if (action === "send") await client.send(saved.id);
      setDone(true);
      await rewind();
      // `replace` : le retour arrière ne ramène jamais au formulaire d'un sondage déjà envoyé.
      router.replace(`/c/${clubSlug}/sondages/${saved.id}${action === "send" ? "?envoye=1" : ""}`);
      // Pages gardées 30 s : sans relecture, l'ancien brouillon reviendrait.
      router.refresh();
    } catch (error) {
      setServerErrors(toFieldError(error));
      setBusy(null);
    }
  }

  /** Refus de l'API sur un champ d'une autre étape : sur téléphone, ce champ est caché, la raison s'écrit donc aussi près du bouton. */
  const refused = (shown: readonly (keyof FieldErrors)[]) => Object.entries(serverErrors).find(([field, text]) => text && field !== "action" && !shown.includes(field as keyof FieldErrors))?.[1];
  const wideFailure = errors.action ?? ((checked === "all" && !valid) || refused([]) ? "Corrigez les champs en rouge." : undefined);
  /** Téléphone : dans la barre des boutons, qui recouvrirait un message placé au-dessus d'elle. */
  const phoneFailure = (text: string | undefined) =>
    text ? (
      <div className="px-2 pb-1 lg:hidden">
        <FormMessage tone="danger">{text}</FormMessage>
      </div>
    ) : null;
  const clubTime = useClubTimeHint(timezone);
  const closesLabel = closesAt ? formatDateTime(closesAt, timezone) : null;
  const reminder = autoReminderText(closesAt, now, timezone);
  const summary = form.audienceType === "all" ? "tout le club" : audienceSummary(form, categories, groups, teams).label;
  const heading = initial ? "Modifier le brouillon" : "Nouveau sondage";
  const onlyPhone = (shown: number) => (step === shown ? undefined : "max-lg:hidden");
  const draftButton = (
    <Button size="lg" loading={busy === "save"} disabled={busy !== null} onClick={() => void finish("save")}>
      Garder en brouillon
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {step > 1 ? (
          <button type="button" onClick={back} className="-ml-2 inline-flex min-h-11 w-fit items-center gap-1.5 px-2 text-[15px] font-medium text-muted hover:text-foreground lg:hidden">
            <ArrowLeft aria-hidden strokeWidth={1.5} className="size-4" />
            {step === 2 ? "Le sondage" : "Pour qui ?"}
          </button>
        ) : null}
        <BackButton href={initial ? `/c/${clubSlug}/sondages/${initial.id}` : `/c/${clubSlug}/sondages`} label={initial ? "Brouillon" : "Sondages"} className={step > 1 ? "max-lg:hidden" : undefined} />
        <h1 ref={title} tabIndex={-1} className="type-title scroll-mt-24 text-foreground outline-none">
          <span className={step > 1 ? "max-lg:hidden" : undefined}>{heading}</span>
          {step > 1 ? <span className="lg:hidden">{step === 2 ? "Pour qui ?" : "Tout est bon ?"}</span> : null}
        </h1>
      </div>
      <fieldset disabled={busy !== null} className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <form
          ref={formRef}
          noValidate
          aria-label={heading}
          className={cn("flex min-w-0 flex-col gap-4", step === 3 && "max-lg:hidden")}
          onSubmit={(event) => {
            event.preventDefault();
            // Ordinateur : l'aperçu est déjà à côté, Entrée ne fait que vérifier.
            if (window.matchMedia("(min-width: 1024px)").matches) check("all");
            else if (check(step === 1 ? "question" : "all")) go(step + 1);
          }}
        >
          <div className={cn("flex flex-col gap-4", onlyPhone(1))}>
            <div className="surface-card flex flex-col gap-5 p-5">
              <Field label="Titre" required error={errors.title} hint={counter(form.title, MAX_TITLE) ?? "Court, comme « Tournoi de Noël »"}>
                {(props) => <Input {...props} variant="soft" value={form.title} onChange={(e) => change({ title: e.target.value })} />}
              </Field>
              <Field label="Question" required error={errors.question} hint={counter(form.question, MAX_QUESTION)}>
                {(props) => <Input {...props} variant="soft" value={form.question} onChange={(e) => change({ question: e.target.value })} />}
              </Field>
              <Field label="Précisions" optional error={errors.details} hint={counter(form.details, MAX_DETAILS)}>
                {(props) => <Textarea {...props} variant="soft" value={form.details} onChange={(e) => change({ details: e.target.value })} />}
              </Field>
            </div>

            <section aria-labelledby="poll-answers" className="surface-card flex flex-col gap-4 p-5">
              <h2 id="poll-answers" className="type-section text-foreground">
                Réponse
              </h2>
              <ChoiceSegments
                label="Type de réponse"
                value={form.answerType}
                onChange={(answerType) => change({ answerType })}
                items={[
                  { value: "single", label: "Un choix" },
                  { value: "multiple", label: "Plusieurs" },
                  { value: "text", label: "Texte libre" },
                ]}
              />
              {form.answerType === "text" ? (
                <p className="text-sm text-muted">Chacun répond par un court texte. Aucun choix à prévoir.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  <ul className="flex flex-col gap-2">
                    {form.options.map((option, index) => (
                      <li key={index} className="relative">
                        <Input
                          variant="soft"
                          className={form.options.length > MIN_OPTIONS ? "pr-14" : undefined}
                          aria-label={`Choix ${index + 1}`}
                          placeholder={`Choix ${index + 1}`}
                          aria-invalid={errors.options ? true : undefined}
                          value={option}
                          onChange={(e) => change({ options: form.options.map((o, i) => (i === index ? e.target.value : o)) })}
                        />
                        {form.options.length > MIN_OPTIONS ? (
                          <button type="button" aria-label={`Retirer le choix ${index + 1}`} onClick={() => change({ options: form.options.filter((_, i) => i !== index) })} className="absolute right-1 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:text-foreground">
                            <X aria-hidden className="size-[18px]" />
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                  <FieldError message={errors.options} />
                  <Button variant="ghost" className="-ml-2 self-start" icon={<Plus />} disabled={form.options.length >= MAX_OPTIONS} onClick={() => change({ options: [...form.options, ""] })}>
                    Ajouter un choix
                  </Button>
                </div>
              )}
            </section>

            <section aria-labelledby="poll-end" className="surface-card flex flex-col gap-4 p-5">
              <h2 id="poll-end" className="type-section text-foreground">
                Fin du sondage
              </h2>
              <div role="group" aria-label="Raccourcis" className="flex flex-wrap gap-2 [&>button]:h-11 [&>button]:px-4 [&>button]:text-[15px]">
                {REOPEN_PRESETS.map((preset) => (
                  <ChoiceChip
                    key={preset.id}
                    on={false}
                    label={preset.label}
                    onClick={() => {
                      const iso = closesAtFromPreset(preset.id, new Date());
                      change({ closeDate: dateKeyOf(iso, timezone), closeTime: timeOf(iso, timezone) });
                    }}
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2">
                <Field label="Date de fin" required error={errors.closesAt} hint={clubTime}>
                  {(props) => <Input {...props} variant="soft" type="date" value={form.closeDate} onChange={(e) => change({ closeDate: e.target.value })} />}
                </Field>
                <Field label="Heure de fin" required>
                  {(props) => <Input {...props} variant="soft" type="time" value={form.closeTime} onChange={(e) => change({ closeTime: e.target.value })} />}
                </Field>
              </div>
              <Switch label="Relance automatique" description={reminder.text} disabled={reminder.tooShort} checked={form.autoRemind && !reminder.tooShort} onChange={(autoRemind) => change({ autoRemind })} />
              <Switch label="Montrer les résultats à ceux qui ont répondu" description="Les totaux seulement, jamais les noms. Désactivé : seuls les administrateurs et les coordinateurs les voient." checked={form.resultsVisibility === "respondents"} onChange={(on) => change({ resultsVisibility: on ? "respondents" : "staff" })} />
            </section>
          </div>

          <section aria-labelledby="poll-audience" className={cn("surface-card flex flex-col gap-5 p-5", onlyPhone(2))}>
            <h2 id="poll-audience" className="type-section text-foreground max-lg:sr-only">
              Pour qui ?
            </h2>
            <ChoiceSegments
              label="Destinataires"
              value={form.audienceType}
              onChange={(audienceType) => change({ audienceType })}
              items={[
                { value: "all", label: "Tout le club" },
                { value: "categories", label: "Catégories" },
                { value: "teams", label: "Équipes" },
              ]}
            />
            {form.convertedFromStaff ? <Notice tone="info">Ce brouillon visait l&apos;ancien groupe Staff : il est converti en Staff et Coachs.</Notice> : null}
            <div data-invalid={errors.audience ? true : undefined} className="flex flex-col gap-5 empty:hidden">
              {form.audienceType === "categories" ? (
                <>
                  <TeamTiles legend="Encadrement" description="Staff : administrateurs et coordinateurs. Coachs : ceux qui ont au moins une équipe." teams={groups.map((g) => ({ id: g.group, label: g.label, hint: String(g.count) }))} selected={form.groups} onToggle={(id) => change({ groups: toggle(form.groups, groups.find((g) => g.group === id)!.group) })} />
                  <TeamTiles legend="Catégories" teams={categories.map((c) => ({ id: c.category ?? NO_CATEGORY, label: c.label, hint: String(c.count) }))} selected={form.categories.map((c) => c ?? NO_CATEGORY)} onToggle={(id) => change({ categories: toggle(form.categories, id === NO_CATEGORY ? null : id) })} />
                  <div className="flex gap-5">
                    <TextAction onClick={() => change({ categories: categories.map((c) => c.category), groups: groups.map((g) => g.group) })}>Tout choisir</TextAction>
                    <TextAction onClick={() => change({ categories: [], groups: [] })}>Effacer</TextAction>
                  </div>
                </>
              ) : null}
              {form.audienceType === "teams" ? (
                teams.length ? (
                  <TeamGrid teams={teams.map((t) => ({ id: t.id, label: t.name, hint: t.reachable === undefined ? undefined : plural(t.reachable, "joignable") }))} selected={form.teamIds} onToggle={(id) => change({ teamIds: toggle(form.teamIds, id) })} />
                ) : (
                  <p className="text-[15px] text-muted">Aucune équipe n&apos;a de joueur pour l&apos;instant.</p>
                )
              ) : null}
            </div>
            <FieldError message={errors.audience} />
            {audience ? (
              <div className="flex flex-col gap-3 border-t border-border pt-5">
                <section aria-label="Combien de personnes">
                  <CountsRow
                    items={[
                      { value: preview?.targeted ?? null, label: "personnes" },
                      { value: preview?.reachable ?? null, label: "joignables" },
                      { value: preview?.unreachable ?? null, label: "sans compte" },
                    ]}
                  />
                </section>
                {current && !preview && !errors.audience ? <CountFailed onRetry={() => setAttempt((n) => n + 1)} /> : null}
                <p className="text-reflow text-sm text-muted">Les parents reçoivent pour leurs enfants{form.audienceType === "teams" ? ", et les coachs de ces équipes aussi" : ""}. Chacun ne le reçoit qu&apos;une fois.</p>
              </div>
            ) : null}
          </section>

          <StepFoot>
            {step === 2 ? phoneFailure(errors.action ?? refused(["audience"])) : null}
            <Button type="submit" variant="primary" size="lg">
              {step === 1 ? "Continuer" : "Voir l'aperçu"}
            </Button>
            {step === 2 ? draftButton : null}
          </StepFoot>
        </form>

        <div className={cn("flex min-w-0 flex-col gap-4 lg:sticky lg:top-24", step !== 3 && "max-lg:hidden")}>
          <PhonePreview title={form.title} question={form.question} answerType={form.answerType} options={form.options} closesLabel={closesLabel} />
          <div className="empty:hidden max-lg:hidden">{wideFailure ? <FormMessage tone="danger">{wideFailure}</FormMessage> : null}</div>
          <StepFoot always>
            <div className="text-reflow px-1 text-sm text-muted">
              {summary ? <p className="font-medium text-foreground">Pour {summary}</p> : null}
              {preview ? (
                `${plural(preview.reachable, "personne")} ${preview.reachable > 1 ? "recevront" : "recevra"} une notification. Vous ne pourrez plus modifier le sondage.`
              ) : current ? (
                <CountFailed onRetry={() => setAttempt((n) => n + 1)} />
              ) : audience ? (
                "On compte les personnes concernées…"
              ) : (
                "Choisissez à qui l'envoyer."
              )}
            </div>
            {step === 3 ? phoneFailure(errors.action ?? refused([])) : null}
            <Button variant="primary" size="lg" loading={busy === "send"} disabled={busy !== null || (valid && !preview)} onClick={() => void finish("send")}>
              {busy === "send" ? "Envoi…" : "Envoyer le sondage"}
            </Button>
            {draftButton}
          </StepFoot>
        </div>
      </fieldset>
      {confirmDialog}
    </div>
  );
}

function CountFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <p role="alert" className="text-sm text-danger">
      Le nombre de personnes n&apos;a pas pu être lu. <TextAction onClick={onRetry}>Réessayer</TextAction>
    </p>
  );
}

function FieldError({ message }: { message: string | undefined }) {
  return message ? (
    <p role="alert" className="text-[13px] font-medium text-danger">
      {message}
    </p>
  ) : null;
}
