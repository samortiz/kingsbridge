import { randomBytes, randomInt } from "node:crypto";
import {
  canFight, findOpponent, opponentOf, ROOM_CODE_LENGTH, ROOM_CODE_LETTERS,
  type BotDeck, type BotLevel, type Challenge, type ClientMessage, type LobbyMessage, type PlayerId, type ServerMessage,
} from "@kingsbridge/shared";
import { RateLimit } from "./auth.ts";
import { Match, type MatchHooks } from "./match.ts";
import type { Settings } from "./settings.ts";
import { Refused, type MatchSetup, type Store, type User } from "./store.ts";

/** One open browser tab. */
export interface Connection {
  send(message: ServerMessage): void;
}

interface Player extends User {
  hidden: boolean;
  connections: Set<Connection>;
  match: Match | null;
  room: string | null;
  /** Closes the room if its host stays away. */
  roomTimer: NodeJS.Timeout | null;
  outgoing: { to: number; deck: number; at: number; timer: NodeJS.Timeout } | null;
}

export type Think = NonNullable<MatchHooks["think"]>;

/** What the lobby needs for matches against the computer. */
export interface Computer {
  think: Think;
  /** Picks the deck it plays with. */
  botDeck: (kind: BotDeck) => string[];
}

const BOT_NAMES: Record<BotLevel, string> = { easy: "Easy computer", normal: "Normal computer", hard: "Hard computer" };

/** Everyone who is connected, and how they find each other. */
export class Lobby {
  readonly #store: Store;
  readonly #settings: Settings;
  readonly #computer: Computer;
  readonly #hooks: MatchHooks;
  readonly #players = new Map<number, Player>();
  readonly #rooms = new Map<string, { host: number; deck: number }>();
  readonly #matches = new Set<Match>();
  readonly #challengeLimit: RateLimit;
  #update: NodeJS.Timeout | null = null;

  constructor(store: Store, settings: Settings, computer: Computer) {
    this.#store = store;
    this.#settings = settings;
    this.#computer = computer;
    this.#challengeLimit = new RateLimit(settings.maxChallenges, 60_000);
    this.#hooks = {
      send: (match, player, message) => this.#sendTo(match.setup.seats[player].user!, message),
      onAction: (match, player, action) => store.addAction(match.id, match.version, player, action),
      onEnd: (match) => this.#onEnd(match),
      think: computer.think,
    };
  }

  // People

  #player(user: User): Player {
    let player = this.#players.get(user.id);
    if (!player) {
      const { hidden } = this.#store.me(user.id);
      player = { ...user, hidden, connections: new Set(), match: null, room: null, roomTimer: null, outgoing: null };
      this.#players.set(user.id, player);
    }
    return player;
  }

  connect(user: User, connection: Connection): void {
    const player = this.#player(user);
    player.connections.add(connection);
    if (player.roomTimer) clearTimeout(player.roomTimer);
    player.roomTimer = null;
    if (player.match) player.match.setConnected(seatOf(player.match, player.id), true);
    connection.send(player.match ? player.match.message(seatOf(player.match, player.id)) : { type: "noMatch" });
    this.#changed();
  }

  disconnect(user: User, connection: Connection): void {
    const player = this.#players.get(user.id);
    if (!player?.connections.delete(connection) || player.connections.size > 0) return;
    this.#cancelChallenge(player);
    player.match?.setConnected(seatOf(player.match, player.id), false);
    // Someone who shares their code may switch to another app for a while, so the room stays open.
    if (player.room) player.roomTimer = setTimeout(() => this.#closeRoom(player), this.#settings.awayTime);
    this.#forget(player);
    this.#changed();
  }

  /** Drops someone who isn't connected and has nothing to come back to. */
  #forget(player: Player): void {
    if (player.connections.size === 0 && !player.match && !player.room) this.#players.delete(player.id);
  }

  #sendTo(user: number, message: ServerMessage): void {
    for (const connection of this.#players.get(user)?.connections ?? []) connection.send(message);
  }

  /** Sends new coins and cards to a player. */
  sendMe(user: number): void {
    this.#sendTo(user, { type: "me", me: this.#store.me(user) });
  }

  /** Tells everyone about the lobby soon, once for many changes. */
  #changed(): void {
    this.#update ??= setTimeout(() => {
      this.#update = null;
      for (const player of this.#players.values()) this.#sendTo(player.id, this.#lobbyFor(player));
    }, 20);
  }

  #lobbyFor(player: Player): LobbyMessage {
    const now = Date.now();
    const others = [...this.#players.values()].filter((other) => other !== player && other.connections.size > 0);
    const challenge = (other: Player, at: number): Challenge => ({ id: other.id, name: other.name, remaining: Math.max(0, at - now) });
    const { outgoing } = player;
    const target = outgoing && this.#players.get(outgoing.to);
    return {
      type: "lobby",
      online: others.filter(({ hidden }) => !hidden)
        .map(({ id, name, match }) => ({ id, name, playing: isPlaying(match) }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      incoming: others.flatMap((other) => (other.outgoing?.to === player.id ? [challenge(other, other.outgoing.at)] : [])),
      outgoing: outgoing && target ? challenge(target, outgoing.at) : null,
      room: player.room,
      inMatch: player.match !== null,
    };
  }

  // Messages

  /** Does what a player asked. Throws Refused when it isn't possible. */
  handle(user: User, message: ClientMessage): void {
    const player = this.#player(user);
    switch (message.type) {
      case "createRoom":
        return this.#createRoom(player, message.deck);
      case "joinRoom":
        return this.#joinRoom(player, message.code, message.deck);
      case "leaveRoom":
        return this.#closeRoom(player);
      case "playBot":
        return this.#playBot(player, message.deck, message.level, message.botDeck);
      case "playLadder":
        return this.#playLadder(player, message.deck, message.opponent);
      case "challenge":
        return this.#challenge(player, message.player, message.deck);
      case "cancelChallenge":
        return this.#cancelChallenge(player);
      case "answerChallenge":
        return this.#answer(player, message.player, message.deck);
      case "hide":
        player.hidden = message.hidden;
        this.#store.setHidden(player.id, message.hidden);
        this.sendMe(player.id);
        return this.#changed();
      case "action": {
        const { match } = player;
        if (!match || match.id !== message.match) throw new Refused("That match is over");
        const error = match.act(seatOf(match, player.id), message.version, message.action);
        if (error) {
          // The browser may be behind, so show it where the game stands.
          this.#sendTo(player.id, match.message(seatOf(match, player.id)));
          throw new Refused(error);
        }
        return;
      }
      case "rematch":
        return this.#rematch(player);
      case "leaveMatch":
        return this.#leaveMatch(player);
    }
  }

  // Rooms

  #createRoom(player: Player, deck: number): void {
    this.#mustBeFree(player);
    this.#store.playableDeck(player.id, deck);
    this.#closeRoom(player);
    let code: string;
    do {
      code = Array.from({ length: ROOM_CODE_LENGTH }, () => ROOM_CODE_LETTERS[randomInt(ROOM_CODE_LETTERS.length)]).join("");
    } while (this.#rooms.has(code));
    this.#rooms.set(code, { host: player.id, deck });
    player.room = code;
    this.#changed();
  }

  #joinRoom(player: Player, code: string, deck: number): void {
    this.#mustBeFree(player);
    const room = this.#rooms.get(code);
    if (!room) throw new Refused("There is no open room with that code");
    if (room.host === player.id) throw new Refused("That's your own room. Send the code to a friend");
    const host = this.#players.get(room.host)!;
    this.#startMatch([host, room.deck], [player, deck]);
  }

  #closeRoom(player: Player): void {
    if (!player.room) return;
    if (player.roomTimer) clearTimeout(player.roomTimer);
    this.#rooms.delete(player.room);
    player.room = null;
    player.roomTimer = null;
    this.#forget(player);
    this.#changed();
  }

  // Challenges

  #challenge(player: Player, to: number, deck: number): void {
    this.#mustBeFree(player);
    this.#store.playableDeck(player.id, deck);
    const target = this.#players.get(to);
    if (!target || target === player || target.hidden || target.connections.size === 0) throw new Refused("That player isn't online");
    if (isPlaying(target.match)) throw new Refused(`${target.name} is in a match`);
    if (!this.#challengeLimit.allows(String(player.id))) throw new Refused("Too many challenges. Wait a minute");
    this.#cancelChallenge(player);
    const time = this.#settings.challengeTime;
    player.outgoing = { to, deck, at: Date.now() + time, timer: setTimeout(() => this.#cancelChallenge(player), time) };
    this.#changed();
  }

  #cancelChallenge(player: Player): void {
    if (!player.outgoing) return;
    clearTimeout(player.outgoing.timer);
    player.outgoing = null;
    this.#changed();
  }

  #answer(player: Player, from: number, deck: number | null): void {
    const challenger = this.#players.get(from);
    if (challenger?.outgoing?.to !== player.id) throw new Refused("That challenge is gone");
    if (deck === null) {
      this.#cancelChallenge(challenger);
      this.#sendTo(from, { type: "error", message: `${player.name} declined your challenge` });
      return;
    }
    this.#mustBeFree(player);
    this.#startMatch([challenger, challenger.outgoing.deck], [player, deck]);
  }

  // Matches

  #mustBeFree(player: Player): void {
    if (isPlaying(player.match)) throw new Refused("Finish your current match first");
  }

  #startMatch(first: [Player, number], second: [Player, number]): void {
    const seat = ([player, deck]: [Player, number]) => ({ user: player.id, name: player.name, deck: this.#store.playableDeck(player.id, deck) });
    this.#begin({ id: newId(), seed: newId(), seats: { A: seat(first), B: seat(second) }, bot: null });
  }

  #playBot(player: Player, deck: number, level: BotLevel, botDeck: BotDeck): void {
    this.#mustBeFree(player);
    const mine = { user: player.id, name: player.name, deck: this.#store.playableDeck(player.id, deck) };
    const bot = { user: null, name: BOT_NAMES[level], deck: this.#computer.botDeck(botDeck) };
    this.#begin({ id: newId(), seed: newId(), seats: { A: mine, B: bot }, bot: level, botDeck });
  }

  #playLadder(player: Player, deck: number, id: string): void {
    this.#mustBeFree(player);
    const found = findOpponent(id);
    if (!found) throw new Refused("There is no such opponent");
    if (!canFight(id, this.#store.ladderWins(player.id))) throw new Refused("Beat everyone before them first");
    const { tier, opponent } = found;
    const mine = { user: player.id, name: player.name, deck: this.#store.playableDeck(player.id, deck) };
    const bot = { user: null, name: opponent.name, deck: [...opponent.deck] };
    this.#begin({
      id: newId(), seed: newId(), seats: { A: mine, B: bot }, bot: tier.level, botDeck: tier.level === "easy" ? "starter" : "strong", ladder: id,
    });
  }

  #begin(setup: MatchSetup): void {
    this.#store.addMatch(setup);
    this.#place(new Match(setup, this.#hooks, this.#settings));
  }

  /** Puts a new or restored match in play. */
  #place(match: Match): void {
    this.#matches.add(match);
    const seated = (["A", "B"] as const).flatMap((seat) => {
      const { user, name } = match.setup.seats[seat];
      return user === null ? [] : [{ seat, player: this.#player({ id: user, name }) }];
    });
    for (const { player } of seated) this.#leaveMatch(player);
    for (const { seat, player } of seated) {
      // An absent host may have been forgotten when their room or last match closed.
      this.#players.set(player.id, player);
      player.match = match;
      this.#closeRoom(player);
      this.#cancelChallenge(player);
      if (player.connections.size > 0) match.setConnected(seat, true);
    }
    match.start();
    for (const { seat, player } of seated) this.#sendTo(player.id, match.message(seat));
    this.#changed();
  }

  #onEnd(match: Match): void {
    Object.assign(match.coins, this.#store.endMatch(match.setup, match.state.winner, match.ended!, match.state.round));
    for (const { user } of Object.values(match.setup.seats)) if (user !== null) this.sendMe(user);
    // Leave the result up for a while, then let go of whoever hasn't left.
    setTimeout(() => {
      for (const { user } of Object.values(match.setup.seats)) {
        const player = user === null ? undefined : this.#players.get(user);
        if (player?.match === match) this.#leaveMatch(player);
      }
    }, this.#settings.resultTime).unref();
    this.#changed();
  }

  #leaveMatch(player: Player): void {
    const { match } = player;
    if (!match) return;
    if (isPlaying(match)) throw new Refused("Finish your current match first");
    player.match = null;
    match.left[seatOf(match, player.id)] = true;
    this.#sendTo(player.id, { type: "noMatch" });
    match.refresh();
    if (Object.values(match.setup.seats).every(({ user }) => user === null || this.#players.get(user)?.match !== match)) {
      this.#matches.delete(match);
    }
    this.#forget(player);
    this.#changed();
  }

  #rematch(player: Player): void {
    const { match } = player;
    if (!match?.ended) throw new Refused("There is no match to play again");
    const { setup } = match;
    const seat = seatOf(match, player.id);
    const other = setup.seats[opponentOf(seat)];
    const opponent = other.user === null ? null : this.#players.get(other.user);
    if (other.user !== null && (opponent?.match !== match || opponent.connections.size === 0)) {
      throw new Refused("Your opponent has left");
    }
    match.rematch[seat] = true;
    if (opponent && !match.rematch[opponentOf(seat)]) return match.refresh();
    this.#begin({ ...setup, id: newId(), seed: newId() });
  }

  /** Continues the matches that were being played when the server stopped. */
  restore(): void {
    for (const { setup, actions } of this.#store.openMatches()) {
      let match: Match | undefined;
      try {
        match = new Match(setup, this.#hooks, this.#settings);
        match.replay(actions);
        this.#place(match);
      } catch (error) {
        // The rules or cards changed since, or someone is already in another match.
        console.error(`Could not continue match ${setup.id}: ${String(error)}`);
        if (match) {
          this.#matches.delete(match);
          match.stop();
        }
        this.#store.endMatch(setup, null, "abandoned", 0);
      }
    }
  }

  close(): void {
    if (this.#update) clearTimeout(this.#update);
    for (const match of this.#matches) match.stop();
    for (const { outgoing, roomTimer } of this.#players.values()) {
      if (outgoing) clearTimeout(outgoing.timer);
      if (roomTimer) clearTimeout(roomTimer);
    }
  }
}

const newId = () => randomBytes(12).toString("base64url");
const isPlaying = (match: Match | null): boolean => match !== null && match.ended === null;
const seatOf = (match: Match, user: number): PlayerId => (match.setup.seats.A.user === user ? "A" : "B");
