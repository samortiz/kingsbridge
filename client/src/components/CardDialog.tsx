import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import type { Card } from "@last-liege/shared";
import { CardView } from "./CardView.tsx";

/** One card, large. Escape or a click outside closes it. */
export function CardDialog({ card, onClose, children }: { card: Card; onClose: () => void; children?: ComponentChildren }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog ref={dialog} class="card-dialog" aria-label={card.name} onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()}>
      <CardView card={card} />
      <div class="actions">{children}<button type="button" onClick={onClose}>Close</button></div>
    </dialog>
  );
}
