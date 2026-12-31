"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import type { PollAudiencePreviewDto, PollAudienceDto, PollCategoryDto, PollGroupDto, PollDto, CreatePollDto } from "@/lib/api/polls";
import { Button, IconButton } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Checkbox, Field, FormMessage, Input, Textarea } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Switch } from "@/components/ui/Switch";
import { SectionHeader } from "@/components/ui/PageHeader";
import { cn } from "@/components/ui/cn";
import { zonedIso } from "@/features/derogation-requests/labels";
import { autoReminderText } from "./auto-reminder";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { audienceOf, audienceSummary, emptyForm, formFromPoll, MAX_DETAILS, MAX_OPTIONS, MAX_QUESTION, MAX_TITLE, toFieldError, toPollBody, validate, type FieldErrors, type PollFormState } from "./form";
import { formatDateTime, plural } from "./format";
import { PhonePreview } from "./PhonePreview";
import { ChoiceChip, PickerDisclosure, TextAction } from "./PickerDisclosure";

/** Équipe proposée : celles de `GET /polls/teams` (actives, avec au moins un licencié actif), `reachable` = joignables dans l'app. */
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

export function PollForm({ client, clubSlug, timezone, categories, groups, teams, initial }: { client: PollFormClient; clubSlug: string; timezone: string; categories: PollCategoryDto[]; groups: PollGroupDto[]; teams: TeamChoice[]; initial?: PollDto }) {
  const router = useRouter();
  const [form, setForm] = useState<PollFormState>(() => (initial ? formFromPoll(initial, timezone) : emptyForm(new Date(), timezone)));
  const [pollId, setPollId] = useState<string | null>(initial?.id ?? null);
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  // Chiffres rattachés à l'audience qu'ils décrivent : périmés dès qu'elle change.
  const [previewed, setPreviewed] = useState<{ key: string; value: PollAudiencePreviewDto } | null>(null);
  const [busy, setBusy] = useState<"save" | "send" | null>(null);
  const [confirming, setConfirming] = useState(false);

  const errors: FieldErrors = { ...(submitted ? validate(form) : {}), ...serverErrors };
  const audience = useMemo(() => audienceOf(form), [form]);
  const audienceKey = JSON.stringify(audience);

  function change(patch: Partial<PollFormState>) {
    setForm((current) => ({ ...current, ...patch }));
    setServerErrors({});
  }

  // Chiffres de l'audience : rappelés à chaque changement, après 300 ms sans frappe.
  useEffect(() => {
    const target = audienceKey ? (JSON.parse(audienceKey) as PollAudienceDto | null) : null;
    if (!target) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      client.audiencePreview(target).then(
        (result) => {
          if (!cancelled) setPreviewed({ key: audienceKey, value: result });
        },
        (error: unknown) => {
          if (cancelled) return;
          setServerErrors((current) => ({ ...current, ...toFieldError(error) }));
        },
      );
    }, PREVIEW_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [audienceKey, client]);

  async function persist(): Promise<PollDto | null> {
    setSubmitted(true);
    if (Object.keys(validate(form)).length > 0) return null;
    try {
      const body = toPollBody(form, timezone);
      const saved = pollId ? await client.update(pollId, body) : await client.create(body);
      setPollId(saved.id);
      return saved;
    } catch (error) {
      setServerErrors(toFieldError(error));
      return null;
    }
  }

  async function saveDraft() {
    setBusy("save");
    const saved = await persist();
    setBusy(null);
    if (saved) router.push(`/c/${clubSlug}/sondages/${saved.id}`);
  }

  function askToSend() {
    setSubmitted(true);
    if (Object.keys(validate(form)).length > 0) return;
    setConfirming(true);
  }

  async function send() {
    setConfirming(false);
    setBusy("send");
    const saved = await persist();
    if (saved) {
      try {
        await client.send(saved.id);
        router.push(`/c/${clubSlug}/sondages/${saved.id}`);
        return;
      } catch (error) {
        setServerErrors(toFieldError(error));
      }
    }
    setBusy(null);
  }

  const preview = previewed && previewed.key === audienceKey ? previewed.value : null;
  const reachable = preview?.reachable ?? null;
  const closesAt = form.closeDate && form.closeTime ? zonedIso(form.closeDate, form.closeTime, timezone) : null;
  const closesLabel = closesAt ? formatDateTime(closesAt, timezone) : null;
  const reminder = autoReminderText(closesAt, new Date(), timezone);
  const summary = audienceSummary(form, categories, groups, teams);
  const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <form
        noValidate
        onSubmit={(event) => event.preventDefault()}
        className="surface-card flex flex-col divide-y divide-border"
        aria-label={initial ? "Modifier le sondage" : "Nouveau sondage"}
      >
        <section className="flex flex-col gap-4 p-4 sm:p-6">
          <SectionHeader title="Question" />
          <Field label="Titre" required error={errors.title} hint={`${form.title.length}/${MAX_TITLE} · Court, visible sur la carte du sondage (ex. Tournoi de Noël).`}>
            {(props) => <Input {...props} value={form.title} onChange={(e) => change({ title: e.target.value })} />}
          </Field>
          <Field label="Intitulé" required error={errors.question} hint={`${form.question.length} / ${MAX_QUESTION}`}>
            {(props) => <Input {...props} value={form.question} maxLength={MAX_QUESTION + 50} onChange={(e) => change({ question: e.target.value })} />}
          </Field>
          <Field label="Précisions" optional error={errors.details} hint={`${form.details.length} / ${MAX_DETAILS}`}>
            {(props) => <Textarea {...props} value={form.details} onChange={(e) => change({ details: e.target.value })} />}
          </Field>
        </section>

        <section className="flex flex-col gap-4 p-4 sm:p-6">
          <SectionHeader title="Réponses" />
          <ChoiceSegments
            label="Type de réponse"
            value={form.answerType}
            onChange={(answerType) => change({ answerType })}
            items={[
              { value: "single", label: "Choix unique" },
              { value: "multiple", label: "Choix multiple" },
              { value: "text", label: "Texte libre" },
            ]}
          />
          {form.answerType === "text" ? (
            <p className="type-meta">Chaque licencié répond par un court texte. Aucun choix à prévoir.</p>
          ) : (
            <div className="flex flex-col gap-2">
              <ul className="flex flex-col gap-2">
                {form.options.map((option, index) => (
                  <li key={index} className="flex items-center gap-2">
                    <Input aria-label={`Choix ${index + 1}`} aria-invalid={errors.options ? true : undefined} value={option} onChange={(e) => change({ options: form.options.map((o, i) => (i === index ? e.target.value : o)) })} />
                    {form.options.length > 2 ? (
                      <IconButton label={`Retirer le choix ${index + 1}`} onClick={() => change({ options: form.options.filter((_, i) => i !== index) })}>
                        <X strokeWidth={1.5} />
                      </IconButton>
                    ) : null}
                  </li>
                ))}
              </ul>
              {errors.options ? (
                <p role="alert" className="text-[13px] font-medium text-danger">
                  {errors.options}
                </p>
              ) : null}
              <Button variant="ghost" size="sm" className="self-start" icon={<Plus />} disabled={form.options.length >= MAX_OPTIONS} onClick={() => change({ options: [...form.options, ""] })}>
                Ajouter un choix
              </Button>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-4 p-4 sm:p-6">
          <SectionHeader title="Destinataires" />
          <ChoiceSegments
            label="Destinataires"
            value={form.audienceType}
            onChange={(audienceType) => change({ audienceType })}
            items={[
              { value: "all", label: "Tous les licenciés" },
              { value: "categories", label: "Par catégorie" },
              { value: "teams", label: "Certaines équipes" },
            ]}
          />
          {form.convertedFromStaff ? <Notice tone="info">Ce brouillon visait l&apos;ancien groupe Staff : il est converti en Staff + Coachs.</Notice> : null}
          {form.audienceType === "categories" ? (
            <PickerDisclosure title="Catégories visées" count={summary.count} summary={summary.label}>
              <div role="group" aria-label="Encadrement" className="flex flex-col gap-2">
                <p className="type-meta">Encadrement</p>
                <div className="flex flex-wrap gap-2">
                  {groups.map((g) => (
                    <ChoiceChip key={g.group} on={form.groups.includes(g.group)} label={g.label} count={g.count} onClick={() => change({ groups: toggle(form.groups, g.group) })} />
                  ))}
                </div>
                <p className="type-meta">Staff : admins et coordinateurs. Coachs : licenciés qui coachent au moins une équipe.</p>
              </div>
              <div role="group" aria-label="Catégories d'âge" className="flex flex-col gap-2">
                <p className="type-meta">Catégories d&apos;âge</p>
                <div className="flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <ChoiceChip key={String(c.category)} on={form.categories.includes(c.category)} label={c.label} count={c.count} onClick={() => change({ categories: toggle(form.categories, c.category) })} />
                  ))}
                </div>
              </div>
              <div className="flex gap-4">
                <TextAction onClick={() => change({ categories: categories.map((c) => c.category), groups: groups.map((g) => g.group) })}>Tout sélectionner</TextAction>
                <TextAction onClick={() => change({ categories: [], groups: [] })}>Effacer</TextAction>
              </div>
            </PickerDisclosure>
          ) : null}
          {form.audienceType === "teams" ? (
            <PickerDisclosure title="Équipes visées" count={summary.count} summary={summary.label}>
              <div role="group" aria-label="Équipes" className="grid gap-x-4 sm:grid-cols-2">
                {teams.length === 0 ? <p className="type-meta sm:col-span-2">Aucune équipe n&apos;a de licencié actif pour l&apos;instant.</p> : null}
                {teams.map((team) => (
                  <Checkbox
                    key={team.id}
                    label={
                      <>
                        {team.name}
                        {team.reachable !== undefined ? <span className="ml-2 text-xs font-normal text-muted">{plural(team.reachable, "joignable")}</span> : null}
                      </>
                    }
                    checked={form.teamIds.includes(team.id)} onChange={() => change({ teamIds: toggle(form.teamIds, team.id) })} />
                ))}
              </div>
            </PickerDisclosure>
          ) : null}
          {form.audienceType === "teams" ? <p className="type-meta">Les joueurs, leurs parents et tous les coachs de ces équipes reçoivent le sondage.</p> : null}
          {errors.audience ? (
            <p role="alert" className="text-[13px] font-medium text-danger">
              {errors.audience}
            </p>
          ) : null}
          <dl aria-label="Effectifs de l'audience" className="grid grid-cols-3 divide-x divide-border rounded-[var(--radius-md)] border border-border">
            <Count label="Licenciés ciblés" value={preview?.targeted ?? null} />
            <Count label="Joignables dans l'app" value={preview?.reachable ?? null} />
            <Count label="Sans compte rattaché" value={preview?.unreachable ?? null} warning />
          </dl>
          {form.audienceType === "categories" ? <p className="type-meta">Une personne présente dans plusieurs choix (un coach qui joue en U18, par exemple) ne reçoit le sondage qu&apos;une fois.</p> : null}
          <Notice tone="info">Un licencié mineur reçoit le sondage via les comptes de ses parents. Les licenciés sans compte apparaîtront dans « Non joignables ».</Notice>
        </section>

        <section className="flex flex-col gap-4 p-4 sm:p-6">
          <SectionHeader title="Clôture et relances" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date de fin" required error={errors.closesAt} hint={`Heure de ${timezone}`}>
              {(props) => <Input {...props} type="date" value={form.closeDate} onChange={(e) => change({ closeDate: e.target.value })} />}
            </Field>
            <Field label="Heure de fin" required>
              {(props) => <Input {...props} type="time" value={form.closeTime} onChange={(e) => change({ closeTime: e.target.value })} />}
            </Field>
          </div>
          <Switch label="Relance automatique" description={reminder.text} disabled={reminder.tooShort} checked={form.autoRemind && !reminder.tooShort} onChange={(autoRemind) => change({ autoRemind })} />
          <Switch label="Montrer les résultats aux répondants" description="Les totaux seulement, jamais les noms. Désactivé : seuls les responsables du club les voient." checked={form.resultsVisibility === "respondents"} onChange={(on) => change({ resultsVisibility: on ? "respondents" : "staff" })} />
        </section>

        <footer className="flex flex-col gap-3 p-4 sm:p-6">
          {errors.action ? <FormMessage tone="danger">{errors.action}</FormMessage> : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" loading={busy === "save"} disabled={busy !== null} onClick={saveDraft}>
              Enregistrer le brouillon
            </Button>
            <Button variant="primary" loading={busy === "send"} disabled={busy !== null} onClick={askToSend}>
              {reachable === null ? "Envoyer" : `Envoyer pour ${plural(reachable, "licencié")}`}
            </Button>
          </div>
        </footer>
      </form>

      <aside className="lg:sticky lg:top-6">
        <PhonePreview title={form.title} question={form.question} answerType={form.answerType} options={form.options} closesLabel={closesLabel} />
      </aside>

      <ConfirmDialog
        open={confirming}
        title="Envoyer ce sondage ?"
        description={`${reachable === null ? "Les licenciés joignables" : `${plural(reachable, "licencié joignable", "licenciés joignables")}`} recevront une notification. Il ne pourra plus être modifié.`}
        confirmLabel="Envoyer"
        onConfirm={send}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}

function Count({ label, value, warning }: { label: string; value: number | null; warning?: boolean }) {
  return (
    <div className="flex flex-col gap-1 p-3 sm:p-4">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className={cn("type-numeric text-[28px] leading-none", warning ? "text-warning" : "text-foreground")}>{value ?? "—"}</dd>
    </div>
  );
}
