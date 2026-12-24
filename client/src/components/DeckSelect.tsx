import type { Me } from "@kingsbridge/shared";
import { isPlayable } from "../chosenDeck.ts";

/** Picks one of a player's decks. Unfinished ones are listed, but can't be chosen. */
export function DeckSelect({ me, deck, onChange }: { me: Me; deck: number; onChange: (id: number) => void }) {
  return (
    <select value={deck} onChange={(e) => onChange(Number(e.currentTarget.value))}>
      {me.decks.map((one) => {
        const ready = isPlayable(me, one);
        return <option key={one.id} value={one.id} disabled={!ready}>{one.name}{ready ? "" : " (unfinished)"}</option>;
      })}
    </select>
  );
}
