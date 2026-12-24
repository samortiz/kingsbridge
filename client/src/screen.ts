import { useEffect } from "preact/hooks";
import { useSyncExternalStore } from "preact/compat";

/** Phones, and tablets held upright: no room for a panel next to the board. The same as in style.css. */
export const COMPACT = "(max-width: 900px), (max-height: 560px)";
/** Room for the panel, but not for all of it: the buttons move to the menu. */
export const LOW = "(max-height: 760px)";
/** Fingers can't point at something without pressing it. */
export const NO_HOVER = "(hover: none)";

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (changed) => {
      const media = matchMedia(query);
      media.addEventListener("change", changed);
      return () => media.removeEventListener("change", changed);
    },
    () => matchMedia(query).matches,
  );
}

/** Keeps the screen on while waiting for the opponent, where the browser allows it (it needs HTTPS). */
export function useWakeLock(): void {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let isOver = false;
    const ask = () => {
      if (document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
      navigator.wakeLock.request("screen").then((given) => {
        if (isOver) void given.release();
        else lock = given;
      }, () => undefined);
    };
    ask();
    // The browser takes it away when the page is hidden.
    document.addEventListener("visibilitychange", ask);
    return () => {
      isOver = true;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release();
    };
  }, []);
}
