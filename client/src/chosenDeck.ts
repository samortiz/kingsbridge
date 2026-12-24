import { useState } from "preact/hooks";
import type { Me } from "@last-liege/shared";

const KEY = "last-liege.deck";

/** The deck this player plays with, remembered in the browser. Falls back to their first. */
export function chosenDeck(me: Me): number {
  const saved = Number(localStorage.getItem(KEY));
  return (me.decks.find(({ id }) => id === saved) ?? me.decks[0])?.id ?? 0;
}

export function useChosenDeck(me: Me): [number, (id: number) => void] {
  const [, refresh] = useState(0);
  return [chosenDeck(me), (id) => {
    localStorage.setItem(KEY, String(id));
    refresh((n) => n + 1);
  }];
}
