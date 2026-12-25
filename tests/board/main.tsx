import { render } from "preact";
import { useLayoutEffect, useMemo, useState } from "preact/hooks";
import {
  applyAction, createGame, eventsFor, legalActions, logLines, playerToAct, randomDeck, STARTER_DECKS, viewFor, type Action, type GameState,
} from "@kingsbridge/shared";
import { floatingNumbers, type Floating } from "../../client/src/match/floating.ts";
import { MatchScreen } from "../../client/src/match/MatchScreen.tsx";
import "../../client/src/style.css";

// Only for the browser tests: a match without a server, seen by whoever has to choose. It is kept in the browser,
// where a test can change it and load the page again. The address says which decks to start with: /board/?a=fire&b=random

interface Saved {
  state: GameState;
  log: string[];
}

const KEY = "kingsbridge.test-match";
const NAMES = { A: "Ann", B: "Ben" };

function start(): Saved {
  const address = new URLSearchParams(location.search);
  const decks: Record<string, readonly string[]> = STARTER_DECKS;
  const cards = (player: string) => [...(decks[address.get(player) ?? ""] ?? randomDeck(Math.random))];
  const pair = { A: cards("a"), B: cards("b") };
  const seed = Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
  const state = createGame({ seed, decks: pair });
  return { state, log: [`Round 1: ${NAMES[state.active]} goes first`] };
}

function TestMatch() {
  const [{ state, log }, setSaved] = useState<Saved>(() => {
    const text = localStorage.getItem(KEY);
    return text ? (JSON.parse(text) as Saved) : start();
  });
  const [floating, setFloating] = useState<Floating[]>([]);
  // Before the screen is drawn, so that a reload right after a move keeps it.
  useLayoutEffect(() => localStorage.setItem(KEY, JSON.stringify({ state, log })), [state, log]);

  const player = playerToAct(state);
  const view = useMemo(() => viewFor(state, player), [state]);
  const legal = useMemo(() => legalActions(state, player), [state]);
  const onAction = (action: Action) => {
    const result = applyAction(state, player, action);
    if ("error" in result) return setSaved({ state, log: [...log, `Not possible: ${result.error}`] });
    const events = eventsFor(result.events, player === "A" ? "B" : "A");
    setFloating(floatingNumbers(events, view));
    setSaved({ state: result.state, log: [...log, ...logLines(events, view, NAMES)].slice(-200) });
  };
  const { winner } = state;
  return (
    <MatchScreen
      view={view}
      legal={legal}
      names={NAMES}
      bottom="A"
      log={log}
      floating={floating}
      onAction={onAction}
      result={winner && <p class="result" data-finish>{winner === "draw" ? "It's a draw." : `${NAMES[winner]} wins!`}</p>}
    />
  );
}

render(<TestMatch />, document.getElementById("app")!);
