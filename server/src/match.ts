import {
  applyAction, createGame, eventsFor, legalActions, logLines, opponentOf, playerToAct, viewFor,
  type Action, type EndReason, type GameEvent, type GameState, type MatchMessage, type PlayerId,
} from "@kingsbridge/shared";
import type { Settings } from "./settings.ts";
import type { MatchSetup } from "./store.ts";

const PLAYERS = ["A", "B"] as const;
const LOG_LENGTH = 200;

export interface MatchHooks {
  /** Something changed: tell a player. */
  send(match: Match, player: PlayerId, message: MatchMessage): void;
  /** Save an accepted action. */
  onAction(match: Match, player: PlayerId, action: Action): void;
  onEnd(match: Match): void;
  /** The computer has to choose. It answers with `act`. */
  think(match: Match, player: PlayerId): void;
}

/** One running match: the rules, plus everything about time and connections. */
export class Match {
  readonly setup: MatchSetup;
  state: GameState;
  /** The number of actions so far. */
  version = 0;
  ended: EndReason | null = null;
  readonly coins: Record<PlayerId, number> = { A: 0, B: 0 };
  readonly rematch: Record<PlayerId, boolean> = { A: false, B: false };
  readonly left: Record<PlayerId, boolean> = { A: false, B: false };

  readonly #hooks: MatchHooks;
  readonly #settings: Settings;
  readonly #names: Record<PlayerId, string>;
  #log: string[] = [];
  readonly #connected: Record<PlayerId, boolean> = { A: false, B: false };
  /** Choices in a row that the clock made. */
  readonly #timeouts: Record<PlayerId, number> = { A: 0, B: 0 };
  #clock: { timer: NodeJS.Timeout; at: number } | null = null;
  readonly #away: Record<PlayerId, { timer: NodeJS.Timeout; at: number } | null> = { A: null, B: null };

  constructor(setup: MatchSetup, hooks: MatchHooks, settings: Settings) {
    this.setup = setup;
    this.#hooks = hooks;
    this.#settings = settings;
    this.#names = { A: setup.seats.A.name, B: setup.seats.B.name };
    this.state = createGame({ seed: setup.seed, decks: { A: setup.seats.A.deck, B: setup.seats.B.deck } });
    this.#log.push(`Round 1: ${this.#names[this.state.active]} goes first`);
  }

  get id(): string {
    return this.setup.id;
  }

  /** Repeats saved actions, without telling or saving anything. Throws if the rules no longer allow them. */
  replay(actions: readonly { player: PlayerId; action: Action }[]): void {
    for (const { player, action } of actions) {
      const result = applyAction(this.state, player, action);
      if ("error" in result) throw new Error(result.error);
      this.#advance(player, result);
    }
  }

  /** Starts the clocks, and the computer if it goes first. */
  start(): void {
    for (const player of PLAYERS) if (!this.#connected[player]) this.#startAway(player);
    this.#next();
  }

  #isBot(player: PlayerId): boolean {
    return this.setup.seats[player].user === null;
  }

  #advance(player: PlayerId, { state, events }: { state: GameState; events: GameEvent[] }): string[] {
    // Told as the other player sees it, so nobody's log names hidden cards.
    const lines = logLines(eventsFor(events, opponentOf(player)), viewFor(this.state, player), this.#names);
    this.state = state;
    this.version++;
    this.#log = [...this.#log, ...lines].slice(-LOG_LENGTH);
    return lines;
  }

  /** Carries out an action. Returns why not, or null. */
  act(player: PlayerId, version: number, action: Action): string | null {
    if (this.ended) return "The match is over";
    // An action chosen for an earlier position, such as the second half of a double click.
    if (version !== this.version && action.type !== "concede") return "The game had already moved on";
    const error = this.#apply(player, action, "concede");
    if (!error) this.#timeouts[player] = 0;
    return error;
  }

  #apply(player: PlayerId, action: Action, concedeReason: EndReason): string | null {
    const result = applyAction(this.state, player, action);
    if ("error" in result) return result.error;
    const lines = this.#advance(player, result);
    this.#hooks.onAction(this, player, action);
    if (this.state.winner) this.#finish(action.type === "concede" ? concedeReason : "king");
    this.#next();
    this.#tell(result.events, lines);
    return null;
  }

  #finish(reason: EndReason): void {
    this.ended = reason;
    for (const player of PLAYERS) this.#stopAway(player);
    this.#hooks.onEnd(this);
  }

  /** Ends a match that nobody came back to. */
  abandon(): void {
    if (this.ended) return;
    this.#finish("abandoned");
    this.#next();
    this.#tell([], []);
  }

  // Time

  /** Sets the clock for whoever has to choose now. */
  #next(): void {
    if (this.#clock) clearTimeout(this.#clock.timer);
    this.#clock = null;
    if (this.ended) return;
    const player = playerToAct(this.state);
    if (this.#isBot(player)) return this.#hooks.think(this, player);
    // There's no hurry against the computer, or while nobody is there.
    if (this.setup.bot || !(this.#connected.A || this.#connected.B)) return;
    const { pending } = this.state;
    const { turnTime, responseTime, choiceTime } = this.#settings;
    const time = !pending ? turnTime : pending.type === "attack" ? responseTime : choiceTime;
    this.#clock = { at: Date.now() + time, timer: setTimeout(() => this.#timeUp(player), time) };
  }

  #timeUp(player: PlayerId): void {
    this.#clock = null;
    if (++this.#timeouts[player] >= this.#settings.maxTimeouts) {
      this.#apply(player, { type: "concede" }, "idle");
      return;
    }
    const { pending } = this.state;
    const action: Action =
      !pending ? { type: "draw" }
      : pending.type === "salvage" ? { type: "keep", card: pending.cards[0]!.id }
      : { type: "pass" };
    const error = this.#apply(player, action, "idle");
    if (error) throw new Error(`The clock couldn't choose: ${error}`);
  }

  // Connections

  setConnected(player: PlayerId, connected: boolean): void {
    if (this.#connected[player] === connected) return;
    const wasEmpty = !this.#connected.A && !this.#connected.B;
    this.#connected[player] = connected;
    if (this.ended) return this.#tell([], []);
    if (connected) this.#stopAway(player);
    else this.#startAway(player);
    const isEmpty = !this.#connected.A && !this.#connected.B;
    if (wasEmpty !== isEmpty && !this.#isBot(playerToAct(this.state))) this.#next();
    this.#tell([], [], opponentOf(player));
  }

  #startAway(player: PlayerId): void {
    // A match against the computer simply waits.
    if (this.setup.bot || this.#away[player]) return;
    const { awayTime } = this.#settings;
    const timer = setTimeout(() => {
      this.#away[player] = null;
      if (this.#connected[opponentOf(player)]) this.#apply(player, { type: "concede" }, "away");
      else this.abandon();
    }, awayTime);
    this.#away[player] = { at: Date.now() + awayTime, timer };
  }

  #stopAway(player: PlayerId): void {
    if (this.#away[player]) clearTimeout(this.#away[player].timer);
    this.#away[player] = null;
  }

  /** Stops all timers, when the server closes. */
  stop(): void {
    if (this.#clock) clearTimeout(this.#clock.timer);
    for (const player of PLAYERS) this.#stopAway(player);
  }

  // Telling the players

  #tell(events: readonly GameEvent[], lines: string[], only?: PlayerId): void {
    for (const player of PLAYERS) {
      if (this.#isBot(player) || this.left[player] || (only && only !== player)) continue;
      this.#hooks.send(this, player, this.message(player, events, lines));
    }
  }

  /** Sends both players the result again, after its details changed. */
  refresh(): void {
    this.#tell([], []);
  }

  /** What a player may know. Without `lines`, the whole recent log is included. */
  message(player: PlayerId, events: readonly GameEvent[] = [], lines?: string[]): MatchMessage {
    const opponent = opponentOf(player);
    const away = this.#away[opponent];
    const now = Date.now();
    return {
      type: "match",
      id: this.id,
      names: this.#names,
      bot: this.setup.bot,
      ladder: this.setup.ladder ?? null,
      version: this.version,
      view: viewFor(this.state, player),
      legal: !this.ended && playerToAct(this.state) === player ? legalActions(this.state, player) : [],
      events: eventsFor(events, player),
      log: lines ?? this.#log,
      fresh: lines === undefined,
      clock: this.#clock && Math.max(0, this.#clock.at - now),
      opponentAway: away && Math.max(0, away.at - now),
      result: this.ended && {
        reason: this.ended,
        coins: this.coins[player],
        rematch: this.rematch,
        opponentLeft: !this.#isBot(opponent) && (this.left[opponent] || !this.#connected[opponent]),
      },
    };
  }
}
