"use client";

import { useState } from "react";
import { CalendarPlus, Check, Link2 } from "lucide-react";
import { Popover, menuItemClass } from "@/components/ui/Popover";
import { buttonClasses } from "@/components/ui/Button";
import { CLUB_MANAGER_API_URL } from "@/lib/api/config";
import { buildTeamCalendarLinks } from "@/lib/calendar/build-team-calendar-links";

type CopyState = "idle" | "copied" | "failed";

/**
 * Abonnement de l'agenda personnel aux matchs d'une équipe (flux .ics public du
 * back). Aucun appel réseau : le menu ne fait que construire des liens
 * (Google Agenda, Apple / iCal, Outlook) ou copier l'URL du flux.
 */
export function AddToCalendarMenu({ clubSlug, clubName, teamId, teamName }: { clubSlug: string; clubName: string; teamId: string; teamName: string }) {
  const [copy, setCopy] = useState<CopyState>("idle");
  const { httpsUrl, webcalUrl, googleUrl, outlookUrl } = buildTeamCalendarLinks({
    apiBaseUrl: CLUB_MANAGER_API_URL,
    clubSlug,
    teamId,
    calendarName: `${clubName} — ${teamName}`,
  });

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(httpsUrl);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  }

  return (
    <Popover
      label="Ajouter à mon agenda"
      className="w-fit"
      panelClassName="w-72"
      trigger={({ toggle, "aria-expanded": expanded, "aria-haspopup": haspopup }) => (
        <button
          type="button"
          onClick={() => {
            setCopy("idle");
            toggle();
          }}
          aria-expanded={expanded}
          aria-haspopup={haspopup}
          className={buttonClasses({ variant: "secondary", size: "sm" })}
        >
          <CalendarPlus aria-hidden="true" />
          Ajouter à mon agenda
        </button>
      )}
    >
      {(close) => (
        <>
          <a role="menuitem" href={googleUrl} target="_blank" rel="noopener noreferrer" onClick={close} className={menuItemClass}>
            Google Agenda
          </a>
          <a role="menuitem" href={webcalUrl} onClick={close} className={menuItemClass}>
            Apple / iCal
          </a>
          <a role="menuitem" href={outlookUrl} target="_blank" rel="noopener noreferrer" onClick={close} className={menuItemClass}>
            Outlook
          </a>
          <button type="button" role="menuitem" onClick={() => void copyLink()} className={menuItemClass}>
            {copy === "copied" ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
            Copier le lien
          </button>
          <p role="status" className={copy === "failed" ? "px-2.5 pt-1 text-[13px] text-danger" : "px-2.5 pt-1 text-[13px] text-success"}>
            {copy === "copied" ? "Lien copié" : copy === "failed" ? "Copie impossible : le presse-papiers est refusé." : ""}
          </p>
          <p className="type-meta px-2.5 pb-1 pt-1">La mise à jour peut prendre quelques heures selon votre agenda.</p>
        </>
      )}
    </Popover>
  );
}
