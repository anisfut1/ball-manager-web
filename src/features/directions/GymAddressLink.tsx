"use client";

import { MapPin } from "lucide-react";
import { Popover, menuItemClass } from "@/components/ui/Popover";
import { cn } from "@/components/ui/cn";
import { buildDirectionsUrl, type DirectionsApp } from "@/lib/directions/build-directions-url";
import { resolveVenueLinkLabel } from "@/lib/directions/resolve-venue-link-label";

const CHOICES: Array<{ app: DirectionsApp; name: string }> = [
  { app: "apple", name: "Plans" },
  { app: "google", name: "Google Maps" },
];

/**
 * Lieu d'un match ou d'une séance, précédé d'une épingle. Avec une adresse : un
 * bouton ouvre un menu (Plans, Google Maps) vers l'itinéraire. Sans adresse :
 * texte non cliquable. Le libellé n'est jamais envoyé comme destination.
 * L'épingle fait 16 px ; un parent peut l'ajuster avec `[&_svg]:…`.
 */
export function GymAddressLink({
  address,
  label,
  className,
  side = "bottom",
}: {
  address: string | null | undefined;
  label?: string | null;
  className?: string;
  /** `top` quand un parent `overflow-hidden` rognerait le menu (ex. tableau d'affichage). */
  side?: "bottom" | "top";
}) {
  const text = resolveVenueLinkLabel(label, address);
  const pin = <MapPin aria-hidden="true" className="size-4 shrink-0" />;

  if (!text) {
    const plain = label?.trim();
    return plain ? (
      <span className="flex w-fit min-w-0 max-w-full items-center gap-1">
        {pin}
        <span className={cn("min-w-0", className)}>{plain}</span>
      </span>
    ) : null;
  }

  return (
    <Popover
      label={`Itinéraire vers ${text}`}
      className="min-w-0 max-w-full"
      side={side}
      panelClassName="w-max"
      trigger={({ toggle, "aria-expanded": expanded, "aria-haspopup": haspopup }) => (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={expanded}
          aria-haspopup={haspopup}
          aria-label={`Itinéraire vers ${text}`}
          className={cn("group flex w-fit max-w-full items-center gap-1 text-left", className)}
        >
          {pin}
          <span className="min-w-0 truncate underline decoration-current/40 underline-offset-2 transition-colors duration-150 group-hover:decoration-current">{text}</span>
        </button>
      )}
    >
      {(close) =>
        CHOICES.map(({ app, name }) => (
          <a
            key={app}
            role="menuitem"
            href={buildDirectionsUrl(app, address) ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            onClick={close}
            className={menuItemClass}
          >
            {name}
          </a>
        ))
      }
    </Popover>
  );
}
