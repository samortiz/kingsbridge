import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useState } from "preact/hooks";

type Go = () => unknown;

/** Set while something on the page would be lost by leaving. It gets what to do once the player agrees. */
let guard: ((go: Go) => void) | null = null;

/** Does something that takes the player off the page, after asking if there are unsaved changes. */
export function leave(go: Go): unknown {
  return guard ? guard(go) : go();
}

/** While `isActive`, `ask` decides about leaving the page. Closing or reloading the tab brings up the browser's own question. */
export function useLeaveGuard(isActive: boolean, ask: (go: Go) => void): void {
  // Not useEffect, which runs a moment later: someone quick could leave before it.
  useLayoutEffect(() => {
    if (!isActive) return;
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    guard = ask;
    window.addEventListener("beforeunload", onUnload);
    return () => {
      guard = null;
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [isActive]);
}

/** Changes the address without loading the page again. */
export function navigate(path: string): void {
  // A link to the page that is already open leaves nothing.
  if (path === location.pathname) return;
  leave(() => {
    guard = null;
    history.pushState(null, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
}

export function usePath(): string {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    let shown = location.pathname;
    const onChange = () => {
      if (guard && location.pathname !== shown) {
        // The browser's back or forward button: the address has already changed, so put it back until the player agrees.
        history.pushState(null, "", shown);
        guard(() => {
          guard = null;
          history.back();
        });
        return;
      }
      shown = location.pathname;
      setPath(shown);
    };
    window.addEventListener("popstate", onChange);
    return () => window.removeEventListener("popstate", onChange);
  }, []);
  return path;
}

export function Link({ to, children, current }: { to: string; children: ComponentChildren; current?: boolean }) {
  return (
    <a
      href={to}
      aria-current={current ? "page" : undefined}
      onClick={(event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}
