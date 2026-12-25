import { ActionButton } from "../components/ActionButton.tsx";
import { STARTER_NAMES, StarterPanel } from "../components/StarterPanel.tsx";
import { change } from "../net.ts";

export function StarterChoice() {
  return (
    <main class="page">
      <h1>Choose your first deck</h1>
      <p>You keep all of its cards. You can win and buy others later.</p>
      <div class="starters">
        {STARTER_NAMES.map((name) => (
          <StarterPanel key={name} name={name}>
            <ActionButton class="primary" onClick={() => change("POST", "/starter", { name })}>Take the {name} deck</ActionButton>
          </StarterPanel>
        ))}
      </div>
    </main>
  );
}
