import { useState } from "preact/hooks";
import { findDeckProblemsFor, type Deck, type Me } from "@kingsbridge/shared";

const KEY = "kingsbridge.deck";

/** Decks can be unfinished, or miss cards that were sold. */
export const isPlayable = (me: Me, deck: Deck): boolean => findDeckProblemsFor(deck.cards, me.collection).length === 0;

/** The deck this player plays with, remembered in the browser. Falls back to their first complete one. */
export function chosenDeck(me: Me): number {
  const saved = Number(localStorage.getItem(KEY));
  const decks = me.decks.filter((deck) => isPlayable(me, deck));
  return (decks.find(({ id }) => id === saved) ?? decks[0])?.id ?? 0;
}

export function useChosenDeck(me: Me): [number, (id: number) => void] {
  const [, refresh] = useState(0);
  return [chosenDeck(me), (id) => {
    localStorage.setItem(KEY, String(id));
    refresh((n) => n + 1);
  }];
}
