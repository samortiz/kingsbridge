import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

interface Props {
  label: string;
  onClose: () => void;
  children: ComponentChildren;
  /** Buttons next to Close. */
  actions?: ComponentChildren;
}

/** Something on top of the page. Escape or a click outside closes it. */
export function Dialog({ label, onClose, children, actions }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog ref={dialog} class="dialog" aria-label={label} onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()}>
      <div class="content">{children}</div>
      <div class="actions">{actions}<button type="button" onClick={onClose}>Close</button></div>
    </dialog>
  );
}
