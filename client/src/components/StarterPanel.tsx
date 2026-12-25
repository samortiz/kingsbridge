import type { ComponentChildren } from "preact";
import { getCard, STARTER_DECKS, type StarterName } from "@kingsbridge/shared";
import { typeName } from "./DeckTools.tsx";
import { PipIcon } from "./Symbols.tsx";

const ABOUT: Record<StarterName, string> = {
  fire: "Quick creatures that hit hard, and a phoenix that comes back.",
  water: "Tough against fire, with strong late attacks.",
  food: "Healing, long walks and creatures that swallow others whole.",
  electric: "Fast attackers, power surges and a creature that jumps anywhere.",
};

export const STARTER_NAMES = Object.keys(STARTER_DECKS) as StarterName[];

/** A starter deck to choose or buy, with its creatures. */
export function StarterPanel({ name, children }: { name: StarterName; children: ComponentChildren }) {
  const creatures = [...new Set(STARTER_DECKS[name])].map(getCard).filter(({ kind }) => kind === "creature");
  return (
    <section class="panel">
      <h2><PipIcon type={name} /> {typeName(name)}</h2>
      <p>{ABOUT[name]}</p>
      <p class="muted">{creatures.map((card) => card.name).join(", ")}</p>
      {children}
    </section>
  );
}
