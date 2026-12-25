import { useLayoutEffect, useMemo, useState } from "preact/hooks";
import {
  applyAction, createGame, eventsFor, legalActions, logLines, playerToAct, randomDeck, STARTER_DECKS, viewFor,
  type Action, type GameState, type PlayerId,
} from "@kingsbridge/shared";
import { floatingNumbers, type Floating } from "../match/floating.ts";
import { playSounds } from "../sound.tsx";
import { MatchScreen } from "../match/MatchScreen.tsx";

// Two players sharing one screen. The match is kept in the browser, so a reload doesn't lose it.

interface Saved {
  state: GameState;
  names: Record<PlayerId, string>;
  coverHands: boolean;
  log: string[];
}

const LOG_LENGTH = 200;
/** The number goes up when a saved match no longer fits the rules. */
const KEY = "kingsbridge.local-match.2";

function load(): Saved | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
  } catch {
    return null;
  }
}

function store(saved: Saved | null): void {
  try {
    if (saved) localStorage.setItem(KEY, JSON.stringify(saved));
    else localStorage.removeItem(KEY);
  } catch {
    // Without storage the match still works; it just doesn't survive a reload.
  }
}

const DECKS = { ...STARTER_DECKS, random: null };
type DeckName = keyof typeof DECKS;

const DECK_LABELS: Record<DeckName, string> = {
  fire: "Fire", water: "Water", food: "Food", electric: "Electric", random: "Surprise me (two random types)",
};

function Setup({ onStart }: { onStart: (saved: Saved) => void }) {
  const [names, setNames] = useState<Record<PlayerId, string>>({ A: "Player 1", B: "Player 2" });
  const [decks, setDecks] = useState<Record<PlayerId, DeckName>>({ A: "fire", B: "water" });
  const [coverHands, setCoverHands] = useState(false);

  const start = (event: Event) => {
    event.preventDefault();
    const cards = (player: PlayerId) => DECKS[decks[player]] ?? randomDeck(Math.random);
    const seed = Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
    const state = createGame({ seed, decks: { A: cards("A"), B: cards("B") } });
    const shown = { A: names.A.trim() || "Player 1", B: names.B.trim() || "Player 2" };
    onStart({ state, names: shown, coverHands, log: [`Round 1: ${shown[state.active]} goes first`] });
  };

  return (
    <main class="setup">
      <h1>Play on this screen</h1>
      <form onSubmit={start}>
        {(["A", "B"] as const).map((player) => (
          <fieldset key={player} class={`player-${player}`}>
            <legend>{player === "A" ? "Bottom of the board" : "Top of the board"}</legend>
            <label>
              Name
              <input value={names[player]} maxLength={20} onInput={(e) => setNames({ ...names, [player]: e.currentTarget.value })} />
            </label>
            <label>
              Deck
              <select value={decks[player]} onChange={(e) => setDecks({ ...decks, [player]: e.currentTarget.value as DeckName })}>
                {(Object.keys(DECKS) as DeckName[]).map((name) => <option key={name} value={name}>{DECK_LABELS[name]}</option>)}
              </select>
            </label>
          </fieldset>
        ))}
        <label>
          <input type="checkbox" checked={coverHands} onChange={(e) => setCoverHands(e.currentTarget.checked)} />
          Cover the hand whenever the other player has to choose
        </label>
        <button class="primary">Start</button>
        <a href="/">Back</a>
      </form>
    </main>
  );
}

export function LocalMatch() {
  const [saved, setSaved] = useState(load);
  const [floating, setFloating] = useState<Floating[]>([]);
  const [uncoveredFor, setUncoveredFor] = useState<PlayerId | null>(null);

  // Before the screen is drawn, so that a reload right after a move keeps it.
  useLayoutEffect(() => store(saved), [saved]);

  const state = saved?.state;
  const player = state && playerToAct(state);
  const view = useMemo(() => state && viewFor(state, playerToAct(state)), [state]);
  const legal = useMemo(() => (state ? legalActions(state, playerToAct(state)) : []), [state]);

  if (!saved || !state || !player || !view) return <Setup onStart={setSaved} />;

  const onAction = (action: Action) => {
    const result = applyAction(state, player, action);
    if ("error" in result) {
      setSaved({ ...saved, log: [...saved.log, `Not possible: ${result.error}`] });
      return;
    }
    // Both players read the log, so it uses the version without private cards.
    const events = eventsFor(result.events, player === "A" ? "B" : "A");
    playSounds(events);
    setFloating(floatingNumbers(events, view));
    setSaved({ ...saved, state: result.state, log: [...saved.log, ...logLines(events, view, saved.names)].slice(-LOG_LENGTH) });
    if (playerToAct(result.state) !== player) setUncoveredFor(null);
  };

  const covered = saved.coverHands && !state.winner && uncoveredFor !== player ? { onUncover: () => setUncoveredFor(player) } : undefined;
  return (
    <MatchScreen
      view={view}
      legal={legal}
      names={saved.names}
      bottom="A"
      oneScreen
      log={saved.log}
      floating={floating}
      onAction={onAction}
      onLeave={() => {
        if (state.winner || confirm("Leave this game? It will be lost.")) setSaved(null);
      }}
      covered={covered}
    />
  );
}
