export interface TeamCalendarLinks {
  /** URL publique du flux .ics (à copier). */
  httpsUrl: string;
  /** Même URL en `webcal://` : ouvre l'abonnement natif (Apple / iCal). */
  webcalUrl: string;
  googleUrl: string;
  outlookUrl: string;
}

/**
 * Liens d'abonnement au calendrier d'une équipe (flux public du back,
 * `GET /v1/public/clubs/:clubSlug/teams/:teamId/calendar.ics`). Fonction pure :
 * aucun appel réseau, le bouton ne fait que construire des liens.
 * `calendarName` s'affiche dans Outlook (même valeur que `X-WR-CALNAME`).
 */
export function buildTeamCalendarLinks({
  apiBaseUrl,
  clubSlug,
  teamId,
  calendarName,
}: {
  apiBaseUrl: string;
  clubSlug: string;
  teamId: string;
  calendarName: string;
}): TeamCalendarLinks {
  const base = apiBaseUrl.replace(/\/+$/, "");
  const httpsUrl = `${base}/v1/public/clubs/${encodeURIComponent(clubSlug)}/teams/${encodeURIComponent(teamId)}/calendar.ics`;
  const webcalUrl = httpsUrl.replace(/^https?:\/\//, "webcal://");
  return {
    httpsUrl,
    webcalUrl,
    googleUrl: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcalUrl)}`,
    outlookUrl: `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(httpsUrl)}&name=${encodeURIComponent(calendarName)}`,
  };
}
