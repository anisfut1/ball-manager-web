"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BellOff, Building2, Globe, KeyRound, Palette, UserCog } from "lucide-react";
import { ClubLogo } from "@/components/ui/Logo";
import { RetryButton } from "@/components/ui/RetryButton";
import { RowLine } from "@/components/ui/RowLine";
import { Toast } from "@/components/ui/Toast";
import type { ReminderPauseDto } from "@/lib/api/reminderPause";
import { FALLBACK_ACCENT } from "@/lib/ui/accent";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { useToast } from "@/lib/ui/use-toast";
import { ClubLookSheet, type ClubLook } from "./ClubLookSheet";
import { ClubNameSheet, type ClubIdentity } from "./ClubNameSheet";
import { pauseText } from "./reminder-pause";
import { ReminderPauseSheet } from "./ReminderPauseSheet";
import { timezoneCity } from "./timezones";

export type ClubPanel = "nom" | "logo" | "pause";

/** Dernière valeur enregistrée ici, tant que la page relue ne l'apporte pas : jamais l'ancienne juste après un envoi. */
function useSaved<T>(read: T) {
  const [saved, setSaved] = useState<{ over: T; value: T } | null>(null);
  return [saved && saved.over === read ? saved.value : read, (value: T) => setSaved({ over: read, value })] as const;
}

/**
 * Réglages du club (plan 38) : la page se lit, chaque ligne ouvre son panneau. `pause` et les phrases de « Personnes »
 * absentes : lecture en panne, le reste fonctionne.
 */
export function ClubBoard({ clubId, clubSlug, club, pause: readPause, today, roles, access, open }: { clubId: string; clubSlug: string; club: ClubIdentity & ClubLook; pause: { value: ReminderPauseDto | null } | null; today: string; roles: string | null; access: string | null; open: ClubPanel | null }) {
  const router = useRouter();
  const [panel, setPanel] = useState<ClubPanel | null>(open);
  const [toast, setToast] = useToast();
  const [current, setCurrent] = useSaved(club);
  const [pause, setPause] = useSaved(readPause);

  function close() {
    setPanel(null);
    if (open) rememberInUrl({ ouvrir: null });
  }
  function saved(message: string) {
    close();
    setToast(message);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="surface-card flex items-center gap-4 p-5 sm:p-6">
        <ClubLogo name={current.name} src={current.logoUrl} size="xl" />
        <div className="text-reflow min-w-0">
          <p className="text-[19px] font-semibold tracking-[-0.03em] text-foreground">{current.name}</p>
          <p className="text-[15px] text-muted">{[current.shortName, `heure de ${timezoneCity(current.timezone)}`].filter(Boolean).join(", ")}</p>
        </div>
      </div>

      <ul className="surface-card divide-y divide-border px-5 sm:px-6">
        <RowLine icon={<Building2 />} title="Nom et fuseau horaire" detail={current.name} onOpen={() => setPanel("nom")} />
        <RowLine
          icon={<Palette />}
          title="Logo et couleur"
          detail="La couleur habille le logo et ce qui attend une réponse"
          aside={<span role="img" aria-label={`Couleur ${current.accentColor ?? "par défaut"}`} className="size-7 shrink-0 rounded-full" style={{ backgroundColor: current.accentColor ?? FALLBACK_ACCENT }} />}
          onOpen={() => setPanel("logo")}
        />
        {pause ? (
          <RowLine icon={<BellOff />} title="Pause des rappels" detail={pauseText(pause.value)} onOpen={() => setPanel("pause")} />
        ) : (
          <li className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="text-base text-muted">Pause des rappels indisponible</span>
            <RetryButton />
          </li>
        )}
      </ul>

      <h2 className="type-section px-1 pt-3 text-foreground">Personnes</h2>
      <ul className="surface-card divide-y divide-border px-5 sm:px-6">
        <RowLine icon={<UserCog />} title="Rôles" detail={roles ?? "Coach, coordinateur, administrateur : dans la fiche de chacun"} href={`/c/${clubSlug}/joueurs`} />
        <RowLine icon={<KeyRound />} title="Accès" detail={access ?? "Qui a un compte, qui inviter, et les demandes"} href={`/c/${clubSlug}/joueurs/acces`} />
      </ul>
      <ul className="surface-card px-5 sm:px-6">
        <RowLine icon={<Globe />} title="Page publique du club" detail="Ce que voient les licenciés et les visiteurs" href={`/public/${clubSlug}/matchs`} external />
      </ul>

      {panel === "nom" ? (
        <ClubNameSheet
          clubId={clubId}
          club={current}
          onClose={close}
          onSaved={(identity) => {
            setCurrent({ ...current, ...identity });
            saved("Nom et fuseau horaire enregistrés");
          }}
        />
      ) : null}
      {panel === "logo" ? (
        <ClubLookSheet
          clubId={clubId}
          clubName={current.name}
          look={current}
          onClose={close}
          onSaved={(look) => {
            setCurrent({ ...current, ...look });
            saved("Logo et couleur enregistrés");
          }}
        />
      ) : null}
      {panel === "pause" && pause ? (
        <ReminderPauseSheet
          clubId={clubId}
          today={today}
          pause={pause.value}
          onClose={close}
          onChanged={(value, message) => {
            setPause({ value });
            saved(message);
          }}
        />
      ) : null}
      {toast ? <Toast message={toast} /> : null}
    </div>
  );
}
