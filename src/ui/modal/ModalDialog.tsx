import { CircleAlert, CircleCheck, CircleHelp, Info, Trash2, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import type { ModalRequest, ModalResult, ModalVariant } from "./types";

const ICONS: Record<Exclude<ModalVariant, "prompt" | "choose">, LucideIcon> = {
  info: Info,
  success: CircleCheck,
  error: CircleAlert,
  confirm: CircleHelp,
  destructive: Trash2,
};

const ICON_COLORS: Record<Exclude<ModalVariant, "prompt" | "choose">, string> = {
  info: "text-sky",
  success: "text-success",
  error: "text-danger",
  confirm: "text-gold",
  destructive: "text-danger",
};

const DEFAULT_CONFIRM: Record<ModalVariant, string> = {
  info: "Compris",
  success: "Compris",
  error: "Compris",
  confirm: "Confirmer",
  destructive: "Supprimer",
  prompt: "Valider",
  choose: "Choisir",
};

const BUTTON = "min-h-12 rounded-xl px-5 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold";

export function ModalDialog({ request, onSettled }: { request: ModalRequest; onSettled: (result: ModalResult) => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const safeButtonRef = useRef<HTMLButtonElement>(null);
  const primaryButtonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const settled = useRef<ModalResult>({ kind: "cancel" });
  const titleId = useId();
  const bodyId = useId();
  const [text, setText] = useState(request.content.defaultValue ?? "");
  const { variant, content, needsChoice } = request;
  const isDangerous = variant === "destructive";
  const Icon = variant === "prompt" || variant === "choose" ? CircleHelp : ICONS[variant];
  const iconColor = variant === "prompt" || variant === "choose" ? "text-gold" : ICON_COLORS[variant];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    if (variant === "prompt") inputRef.current?.focus();
    else (isDangerous ? safeButtonRef : primaryButtonRef).current?.focus();
  }, [isDangerous, variant]);

  const closeWith = (result: ModalResult) => {
    settled.current = result;
    dialogRef.current?.close();
  };

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === dialogRef.current) closeWith({ kind: "cancel" });
  };

  const confirm = () => {
    if (variant === "prompt") closeWith(text.trim() ? { kind: "text", value: text.trim() } : { kind: "cancel" });
    else closeWith({ kind: "ok" });
  };

  return (
    <dialog
      ref={dialogRef}
      role={variant === "error" || isDangerous ? "alertdialog" : "dialog"}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onClose={() => onSettled(settled.current)}
      onClick={handleBackdropClick}
      className="modal m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl"
    >
      <div className="flex flex-col gap-4 p-6">
        <Icon aria-hidden className={`size-9 ${iconColor}`} />
        <h2 id={titleId} className="font-display text-2xl font-semibold">
          {content.title}
        </h2>
        <p id={bodyId} className="text-ink-soft">
          {content.body}
        </p>
        {variant === "prompt" && (
          <label className="flex flex-col gap-1">
            <span className="text-sm font-semibold">{content.label}</span>
            <input
              ref={inputRef}
              className="min-h-12 w-full rounded-xl border border-line bg-abyss px-4 text-ink focus-visible:outline-2 focus-visible:outline-gold"
              value={text}
              placeholder={content.placeholder}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  confirm();
                }
              }}
            />
          </label>
        )}
        {variant === "choose" && (
          <div className="flex flex-col gap-2">
            {content.options?.map((option) => (
              <button
                key={option.value}
                type="button"
                className="flex min-h-12 flex-col items-start justify-center rounded-xl border border-line px-4 py-2 text-left hover:bg-gold-soft focus-visible:outline-2 focus-visible:outline-gold"
                onClick={() => closeWith({ kind: "choice", value: option.value })}
              >
                <span className="font-semibold">{option.label}</span>
                {option.hint && <span className="text-sm text-ink-soft">{option.hint}</span>}
              </button>
            ))}
          </div>
        )}
        <div className="mt-2 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {needsChoice && (
            <button ref={safeButtonRef} type="button" onClick={() => closeWith({ kind: "cancel" })} className={`${BUTTON} border border-line hover:bg-surface-light`}>
              {content.cancelLabel ?? "Annuler"}
            </button>
          )}
          {variant !== "choose" && (
            <button
              ref={primaryButtonRef}
              type="button"
              onClick={confirm}
              className={`${BUTTON} ${isDangerous ? "bg-danger-solid text-white hover:opacity-90" : "bg-gold-solid text-on-gold hover:bg-gold-hover"}`}
            >
              {content.confirmLabel ?? DEFAULT_CONFIRM[variant]}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
