"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "./Button";
import { Portal } from "./Portal";
import { useLatestRef } from "./useLatestRef";

/**
 * LA confirmation (REGLES_UI.md §3), la même partout : une question avec le nom, une phrase, un bouton qui répète
 * l'action (rouge si c'est définitif, noir sinon), puis « Annuler ». Panneau du bas sur téléphone, fenêtre sur ordinateur.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Annuler",
  destructive,
  confirmDisabled,
  confirmLoading,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  /** Répète l'action : « Supprimer Noa », jamais « Oui » ni « Confirmer ». */
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  confirmDisabled?: boolean;
  confirmLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const descId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const onCancelRef = useLatestRef(onCancel);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCancelRef.current();
    }
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open, onCancelRef]);

  if (!open) return null;

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[70] flex items-end justify-center p-2 pb-[calc(env(safe-area-inset-bottom)+8px)] sm:items-center sm:p-6"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
      >
        <button
          type="button"
          tabIndex={-1}
          aria-label={cancelLabel}
          onClick={onCancel}
          className="absolute inset-0 cursor-default bg-[rgb(20_20_22/0.34)] [animation:fade-in_var(--duration-base)_var(--ease-out)]"
        />
        <div className="relative w-full max-w-md rounded-[var(--radius-xl)] bg-surface-raised p-6 shadow-4 [animation:rise-in_var(--duration-slow)_var(--ease-out)] sm:p-6">
          <div className="text-reflow flex flex-col gap-2">
            <h2 id={titleId} className="type-section text-foreground">
              {title}
            </h2>
            {description ? (
              <div id={descId} className="text-base leading-relaxed text-muted">
                {description}
              </div>
            ) : null}
          </div>
          <div className="mt-6 flex flex-col gap-2">
            <Button size="lg" variant={destructive ? "danger" : "primary"} disabled={confirmDisabled} loading={confirmLoading} onClick={onConfirm}>
              {confirmLabel}
            </Button>
            <Button size="lg" ref={cancelRef} variant="secondary" onClick={onCancel}>
              {cancelLabel}
            </Button>
          </div>
        </div>
      </div>
    </Portal>
  );
}

export interface ConfirmOptions {
  title: string;
  description?: ReactNode;
  /** Répète l'action : « Supprimer Noa », jamais « Oui » ni « Confirmer ». */
  confirmLabel: string;
  /** « Annuler » par défaut. */
  cancelLabel?: string;
  destructive?: boolean;
}

/**
 * `const [confirm, confirmDialog] = useConfirm();` puis
 * `if (!(await confirm({...}))) return;` et rendre `{confirmDialog}`.
 */
export function useConfirm(): [
  (options: ConfirmOptions) => Promise<boolean>,
  ReactNode,
] {
  const [state, setState] = useState<
    (ConfirmOptions & { resolve: (value: boolean) => void }) | null
  >(null);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setState({ ...options, resolve });
      }),
    [],
  );

  const close = useCallback((value: boolean) => {
    setState((current) => {
      current?.resolve(value);
      return null;
    });
  }, []);

  const onCancel = useCallback(() => close(false), [close]);
  const onConfirm = useCallback(() => close(true), [close]);

  const dialog = (
    <ConfirmDialog
      open={state !== null}
      title={state?.title ?? ""}
      description={state?.description}
      confirmLabel={state?.confirmLabel ?? ""}
      cancelLabel={state?.cancelLabel}
      destructive={state?.destructive}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );

  return [confirm, dialog];
}
