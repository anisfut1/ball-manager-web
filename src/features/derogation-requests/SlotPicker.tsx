"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useLatestRef } from "@/components/ui/useLatestRef";
import { cn } from "@/components/ui/cn";
import { displayName } from "@/lib/ui/display-name";
import { ApiError } from "@/lib/api/client";
import type { ClubVenueDto, DerogationAvailabilityDto } from "@/lib/api/derogationRequests";
import { derogationClient, type DerogationSource } from "./client";
import { formatDayLongCapitalized, formatTime, localDateKey, upcomingWeekendDays, zonedIso } from "./labels";
import { AwaySlots, VenuePlanning, type SlotSelection } from "./VenuePlanning";
import { useSay } from "@/lib/ui/tone";

export const AWAY_NOTICE = "Match à l'extérieur, le créneau devra être confirmé avec le club adverse.";
export const PENDING_WARNING = "Une autre demande en cours vise ce créneau.";

/**
 * Choix de la DATE (étape « Date ») : samedis et dimanches à venir en
 * puces, puis « Autre date » (jour de semaine possible). Toutes les dates
 * sont des jours du calendrier du club (`timezone`).
 */
export function DateChooser({ timezone, value, onChange }: { timezone: string; value: string | null; /** `null` : « Autre date » ouverte, rien de choisi encore. */ onChange: (date: string | null) => void }) {
  const days = useMemo(() => upcomingWeekendDays(new Date(), timezone, 6), [timezone]);
  const isOther = value !== null && !days.some((d) => d.date === value);
  const [showOther, setShowOther] = useState(isOther);
  const tomorrow = useMemo(() => {
    const [y, m, d] = localDateKey(new Date(), timezone).split("-").map(Number) as [number, number, number];
    return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  }, [timezone]);

  const tile = "flex h-[74px] w-[66px] shrink-0 flex-col items-center justify-center rounded-[var(--radius-md)] transition-colors duration-150 lg:w-full";
  const other = showOther || isOther;
  return (
    <div className="flex flex-col gap-4">
      <ul aria-label="Week-ends à venir" className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 lg:mx-0 lg:grid lg:grid-cols-7 lg:px-0">
        {days.map((d) => {
          const active = value === d.date && !showOther;
          return (
            <li key={d.date} className="shrink-0">
              <button
                type="button"
                aria-pressed={active}
                aria-label={d.label}
                onClick={() => {
                  setShowOther(false);
                  onChange(d.date);
                }}
                className={cn(tile, active ? "bg-foreground text-surface-raised" : "bg-surface-raised text-foreground hover:bg-surface-hover")}
              >
                <span className={cn("text-xs", active ? "text-white/80" : "text-muted")}>{d.weekday === "SAM" ? "Sam." : "Dim."}</span>
                <span className="type-numeric text-[21px] font-semibold leading-tight tracking-[-0.03em]">{d.day}</span>
                <span className={cn("text-xs", active ? "text-white/80" : "text-muted")}>{d.month.toLowerCase()}</span>
              </button>
            </li>
          );
        })}
        <li className="shrink-0 lg:col-span-2">
          <button type="button" aria-pressed={other} onClick={() => {
              setShowOther(true);
              if (!showOther && !isOther) onChange(null);
            }} className={cn(tile, "w-[92px] text-[15px] font-semibold tracking-[-0.02em]", other ? "bg-foreground text-surface-raised" : "bg-surface-raised text-foreground hover:bg-surface-hover")}>
            Autre date
          </button>
        </li>
      </ul>
      {other ? (
        <Field label="Autre date" hint="Un jour de semaine reste possible : la plage horaire n'est alors pas imposée">
          {(props) => <Input {...props} type="date" min={tomorrow} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className="max-w-xs" />}
        </Field>
      ) : null}
    </div>
  );
}

/**
 * Choix du CRÉNEAU pour une date : planning des gymnases (domicile) ou
 * heures (extérieur), puis « Choisir une autre heure » validée par l'API
 * (`derogation-slot-check`, mêmes règles que l'envoi — le serveur revalide
 * de toute façon à l'envoi).
 */
export function SlotChooser({
  source,
  matchId,
  date,
  timezone,
  venues,
  value,
  onChange,
}: {
  source: DerogationSource;
  matchId: string;
  date: string;
  timezone: string;
  venues: ClubVenueDto[];
  value: SlotSelection | null;
  onChange: (selection: SlotSelection | null) => void;
}) {
  const say = useSay();
  const [reload, setReload] = useState(0);
  // Résultat indexé par requête : un changement de date affiche le squelette sans setState synchrone dans l'effet.
  const requestKey = `${matchId}|${date}|${reload}`;
  const [loaded, setLoaded] = useState<{ key: string; availability: DerogationAvailabilityDto | null; error: string | null } | null>(null);
  const localTime = (iso: string) => formatTime(iso, timezone);

  useEffect(() => {
    let cancelled = false;
    derogationClient(source)
      .availability(matchId, date)
      .then((result) => {
        if (!cancelled) setLoaded({ key: requestKey, availability: result, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoaded({ key: requestKey, availability: null, error: err instanceof ApiError ? err.message : "À réessayer dans un instant." });
      });
    return () => {
      cancelled = true;
    };
  }, [source, matchId, date, requestKey]);

  const current = loaded?.key === requestKey ? loaded : null;
  const availability = current?.availability ?? null;
  const error = current?.error ?? null;

  if (error) {
    return (
      <ErrorState
        title="Créneaux indisponibles"
        description={error}
        action={
          <Button variant="secondary" onClick={() => setReload((n) => n + 1)}>
            Réessayer
          </Button>
        }
      />
    );
  }

  if (!availability) {
    return (
      <div aria-busy className="flex flex-col gap-3" aria-label="Chargement des disponibilités">
        <Skeleton className="h-5 w-64" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-80" />
          <Skeleton className="hidden h-80 md:block" />
        </div>
      </div>
    );
  }

  const home = availability.matchType === "HOME";
  const noRule = availability.rules.earliestStart === null;

  return (
    <div className="flex flex-col gap-4">
      <h2 className="type-section px-1 text-foreground">{formatDayLongCapitalized(`${date}T12:00:00Z`, "UTC")}</h2>
      {home ? null : <Notice tone="info">{AWAY_NOTICE}</Notice>}
      {home && noRule ? <Notice tone="neutral">{say("Aucune plage horaire n'est définie par le club pour ce jour : choisis l'heure qui convient, les conflits restent vérifiés.", "Aucune plage horaire n'est définie par le club pour ce jour : choisissez l'heure qui convient, les conflits restent vérifiés.")}</Notice> : null}
      {home && !noRule ? (
        <p className="px-1 text-sm text-muted">
          Le club fait débuter les matchs entre {availability.rules.earliestStart} et {availability.rules.latestStart} ce jour-là. On compte {availability.rules.durationMinutes / 60} h par match.
        </p>
      ) : null}

      {home ? (
        availability.venues.length === 0 ? (
          <EmptyState compact title="Aucun gymnase actif" description="L'administrateur du club doit activer au moins un gymnase (Réglages, Gymnases)" />
        ) : (
          <VenuePlanning availability={availability} selected={value} onSelect={onChange} localTime={localTime} />
        )
      ) : availability.awayCandidateStartTimes.length === 0 ? (
        <p className="type-meta">{say("Aucune heure suggérée ce jour-là : choisis une heure précise ci-dessous.", "Aucune heure suggérée ce jour-là : choisissez une heure précise ci-dessous.")}</p>
      ) : (
        <AwaySlots slots={availability.awayCandidateStartTimes} selected={value} onSelect={onChange} localTime={localTime} />
      )}

      {value && value.warnings.length > 0 ? <Notice tone="warning">{PENDING_WARNING} Le coordinateur arbitrera.</Notice> : null}

      <CustomTime
        key={`${matchId}|${date}`}
        source={source}
        matchId={matchId}
        date={date}
        timezone={timezone}
        venues={home ? (availability.venues.length ? availability.venues.map((v) => v.venue) : venues) : []}
        home={home}
        current={value?.startAt ?? null}
        onSelect={onChange}
      />
    </div>
  );
}

function CustomTime({
  source,
  matchId,
  date,
  timezone,
  venues,
  home,
  current,
  onSelect,
}: {
  source: DerogationSource;
  matchId: string;
  date: string;
  timezone: string;
  venues: ClubVenueDto[];
  home: boolean;
  /** Heure choisie dans la liste. */
  current: string | null;
  onSelect: (selection: SlotSelection) => void;
}) {
  const [open, setOpen] = useState(false);
  const [time, setTime] = useState("");
  const [venueId, setVenueId] = useState(venues[0]?.id ?? "");
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<{ tone: "danger" | "success"; text: string } | null>(null);
  // Jour ou match changé pendant la vérification : cette réponse ne concerne plus ce qui est à l'écran.
  const chosen = useLatestRef(current);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  if (!open) {
    return (
      <Button size="lg" onClick={() => setOpen(true)}>
        Choisir une autre heure
      </Button>
    );
  }

  async function check() {
    if (!time) return;
    setChecking(true);
    setMessage(null);
    const before = chosen.current;
    try {
      const startAt = zonedIso(date, time, timezone);
      const result = await derogationClient(source).checkSlot(matchId, startAt, home ? venueId || null : null);
      // Une autre heure choisie dans la liste pendant ce temps : c'est elle qui compte.
      if (!alive.current || chosen.current !== before) return;
      if (!result.ok) {
        setMessage({ tone: "danger", text: result.message ?? "Créneau impossible." });
        return;
      }
      const venue = venues.find((v) => v.id === venueId) ?? null;
      onSelect({
        venueId: home ? (venue?.id ?? null) : null,
        venueName: home ? (venue?.name ?? null) : null,
        startAt: result.startAt,
        endAt: result.endAt,
        localStart: formatTime(result.startAt, timezone),
        localEnd: formatTime(result.endAt, timezone),
        warnings: result.warnings,
      });
      setMessage({ tone: "success", text: `Créneau disponible : ${formatTime(result.startAt, timezone)} à ${formatTime(result.endAt, timezone)}${venue && home ? `, ${displayName(venue.name)}` : ""}` });
    } catch (err) {
      setMessage({ tone: "danger", text: err instanceof ApiError ? err.message : "Vérification impossible pour le moment." });
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="surface-card flex flex-col gap-3 p-5">
      <p className="text-[17px] font-semibold tracking-[-0.025em] text-foreground">Choisir une autre heure</p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field label="Heure de début" className="sm:w-40">
          {(props) => <Input {...props} type="time" step={300} value={time} onChange={(e) => setTime(e.target.value)} />}
        </Field>
        {home && venues.length > 0 ? (
          <Field label="Gymnase" className="sm:min-w-56 sm:flex-1">
            {(props) => (
              <Select {...props} value={venueId} onChange={(e) => setVenueId(e.target.value)}>
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {displayName(v.name)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : null}
        <Button variant="secondary" onClick={check} disabled={!time} loading={checking}>
          Vérifier ce créneau
        </Button>
      </div>
      {message ? (
        <Notice tone={message.tone} live>
          {message.text}
        </Notice>
      ) : null}
    </div>
  );
}
