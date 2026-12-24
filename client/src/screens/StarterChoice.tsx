import { getCard, STARTER_DECKS, type StarterName } from "@kingsbridge/shared";
import { ActionButton } from "../components/ActionButton.tsx";
import { PipIcon } from "../components/Symbols.tsx";
import { change } from "../net.ts";

const ABOUT: Record<StarterName, string> = {
  fire: "Quick creatures that hit hard, and a phoenix that comes back.",
  water: "Tough against fire, with strong late attacks.",
  food: "Healing, long walks and creatures that swallow others whole.",
  electric: "Fast attackers, power surges and a creature that jumps anywhere.",
};

export function StarterChoice() {
  return (
    <main class="page">
      <h1>Choose your first deck</h1>
      <p>You keep all of its cards. You can win and buy others later.</p>
      <div class="starters">
        {(Object.keys(STARTER_DECKS) as StarterName[]).map((name) => {
          const creatures = [...new Set(STARTER_DECKS[name])].map(getCard).filter(({ kind }) => kind === "creature");
          return (
            <section key={name} class="panel">
              <h2><PipIcon type={name} /> {name[0]!.toUpperCase() + name.slice(1)}</h2>
              <p>{ABOUT[name]}</p>
              <p class="muted">{creatures.map((card) => card.name).join(", ")}</p>
              <ActionButton class="primary" onClick={() => change("POST", "/starter", { name })}>Take the {name} deck</ActionButton>
            </section>
          );
        })}
      </div>
    </main>
  );
}
