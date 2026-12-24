import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { showError } from "../net.ts";

interface Props {
  onClick: () => Promise<unknown>;
  children: ComponentChildren;
  class?: string;
  disabled?: boolean;
}

/** A button for something that takes a moment. It can't be pressed twice, and shows what went wrong. */
export function ActionButton({ onClick, children, disabled, ...rest }: Props) {
  const [busy, setBusy] = useState(false);
  const run = () => {
    setBusy(true);
    onClick().catch((error: Error) => showError(error.message)).finally(() => setBusy(false));
  };
  return <button type="button" class={rest.class} disabled={disabled || busy} onClick={run}>{children}</button>;
}
