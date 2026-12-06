"use client";

import { Popover, menuItemClass } from "@/components/ui/Popover";
import { cn } from "@/components/ui/cn";
import { buildDirectionsUrl, type DirectionsApp } from "@/lib/directions/build-directions-url";
import { resolveVenueLinkLabel } from "@/lib/directions/resolve-venue-link-label";

const CHOICES: Array<{ app: DirectionsApp; name: string }> = [
  { app: "apple", name: "Plans" },
  { app: "google", name: "Google Maps" },
  { app: "waze", name: "Waze" },
];

/**
 * Lieu d'un match ou d'une séance. Avec une adresse : un bouton ouvre un menu
 * (Plans, Google Maps, Waze) vers l'itinéraire. Sans adresse : texte simple,
 * non cliquable. Le libellé n'est jamais envoyé comme destination.
 */
export function GymAddressLink({ address, label, className }: { address: string | null | undefined; label?: string | null; className?: string }) {
  const text = resolveVenueLinkLabel(label, address);

  if (!text) {
    const plain = label?.trim();
    return plain ? <span className={className}>{plain}</span> : null;
  }

  return (
    <Popover
      label={`Itinéraire vers ${text}`}
      className="min-w-0 max-w-full"
      panelClassName="w-max"
      trigger={({ toggle, "aria-expanded": expanded, "aria-haspopup": haspopup }) => (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={expanded}
          aria-haspopup={haspopup}
          aria-label={`Itinéraire vers ${text}`}
          className={cn("max-w-full truncate text-left underline decoration-border-strong underline-offset-2 transition-colors duration-150 hover:text-accent focus-visible:text-accent", className)}
        >
          {text}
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
