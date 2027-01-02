import { useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { Button } from "./button.jsx";
import { useFlash } from "../hooks/FlashContext.jsx";
import { cn } from "../lib/utils.js";

export function Modal({ open, onClose, title, description, className, children }) {
  return (
    <AnimatePresence>
      {open && (
        <ModalDialog
          onClose={onClose}
          title={title}
          description={description}
          className={className}
        >
          {children}
        </ModalDialog>
      )}
    </AnimatePresence>
  );
}

let openDialogs = 0;
let initialOverflow;

function ModalDialog({ onClose, title, description, className, children }) {
  const dialog = useRef(null);
  const opener = useRef(null);
  const reduced = useReducedMotion();
  const present = useIsPresent();
  const { setDialogs } = useFlash();

  useLayoutEffect(() => {
    const element = dialog.current;
    opener.current = document.activeElement;
    const root = document.documentElement;
    element.showModal();
    setDialogs((current) => [...current, element]);
    if (openDialogs++ === 0) initialOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      setDialogs((current) => current.filter((dialog) => dialog !== element));
      if (--openDialogs === 0) root.style.overflow = initialOverflow;
      if (element.open) element.close();
      opener.current?.focus?.({ preventScroll: true });
    };
  }, [setDialogs]);

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      className={cn(
        "fixed inset-0 z-50 m-0 grid h-dvh max-h-none w-full max-w-none place-items-center bg-transparent p-4 text-ink backdrop:bg-transparent",
        !present && "pointer-events-none",
      )}
    >
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 bg-black/40 will-change-[opacity]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.12, ease: "easeIn" } }}
        transition={{ duration: 0.16, ease: "easeOut" }}
        onClick={onClose}
      />
      <motion.div
        role="document"
        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={
          reduced
            ? { opacity: 0, transition: { duration: 0.1 } }
            : {
                opacity: 0,
                scale: 0.98,
                y: 4,
                transition: { duration: 0.12, ease: "easeIn" },
              }
        }
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className={cn(
          "relative z-10 grid max-h-[calc(100dvh-2rem)] w-full max-w-lg gap-4 overflow-y-auto overscroll-contain rounded-hero border border-divider bg-canvas p-6 max-tablet:p-4 shadow-overlay will-change-[transform,opacity]",
          className,
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="grid min-w-0 gap-1 [overflow-wrap:anywhere]">
            {title && <h2 className="m-0 text-section font-bold">{title}</h2>}
            {description && (
              <p className="text-meta text-muted-foreground">{description}</p>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close"
            title="Close"
            disabled={!onClose}
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
        {children}
      </motion.div>
    </dialog>
  );
}

export function useConfirmation() {
  const [options, setOptions] = useState(null);
  const pending = useRef(null);
  useLayoutEffect(
    () => () => {
      pending.current?.(false);
      pending.current = null;
    },
    [],
  );

  function ask(title, message, confirmLabel, destructive = false) {
    if (pending.current) return Promise.resolve(false);
    return new Promise((resolve) => {
      pending.current = resolve;
      setOptions({ title, message, confirmLabel, destructive });
    });
  }

  function finish(answer) {
    pending.current?.(answer);
    pending.current = null;
    setOptions(null);
  }

  return [
    ask,
    <ConfirmModal
      {...options}
      open={!!options}
      onClose={() => finish(false)}
      onConfirm={() => finish(true)}
    />,
  ];
}

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title = "Confirm deletion",
  message = "Are you sure you want to delete this item? This action cannot be undone.",
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  busy = false,
  destructive = true,
}) {
  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      title={title}
      className="max-w-md"
    >
      <p className="text-meta text-ink-soft">{message}</p>
      <div className="flex flex-wrap justify-end gap-2 pt-2">
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button
          type="button"
          variant={destructive ? "destructive" : "primary"}
          busy={busy}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
