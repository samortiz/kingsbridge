import { SPACES, isKingSpace, type CreatureSpace } from "./board.ts";
import { BOT_DECKS, BOT_LEVELS, type BotDeck, type BotLevel, type Collection, type OpenedCard } from "./economy.ts";
import type { AbilityUse, Action, PlayerId, PlayerView, TargetRef, VisibleEvent } from "./engine/index.ts";
import { RESOURCE_TYPES, type DamageType } from "./types.ts";

// What the browser and the server say to each other.

export interface Deck {
  id: number;
  name: string;
  cards: string[];
}

/** The signed-in player's own data. Every change to it answers with the whole thing. */
export interface Me {
  id: number;
  name: string;
  coins: number;
  /** Null until they have picked a starter deck. */
  starter: string | null;
  /** Kept out of the online list. */
  hidden: boolean;
  collection: Collection;
  decks: Deck[];
  /** Ladder opponents this player has beaten. */
  ladder: string[];
}

export interface PackResult {
  me: Me;
  cards: OpenedCard[];
}

export const MAX_DECKS = 30;
export const DECK_NAME_LENGTH = 30;

export interface OnlinePlayer {
  id: number;
  name: string;
  playing: boolean;
}

export interface Challenge {
  id: number;
  name: string;
  /** Milliseconds left. Clocks differ between computers, so times are never sent as dates. */
  remaining: number;
}

export interface LobbyMessage {
  type: "lobby";
  online: OnlinePlayer[];
  /** Challenges from others, by their player id. */
  incoming: Challenge[];
  outgoing: Challenge | null;
  /** The code of the room this player waits in. */
  room: string | null;
  inMatch: boolean;
}

export type EndReason = "king" | "concede" | "away" | "idle" | "abandoned";

export interface MatchResult {
  reason: EndReason;
  coins: number;
  /** Who has asked for another match. */
  rematch: Record<PlayerId, boolean>;
  /** Nobody is there to accept a rematch. */
  opponentLeft: boolean;
}

export interface MatchMessage {
  type: "match";
  id: string;
  names: Record<PlayerId, string>;
  bot: BotLevel | null;
  /** The ladder opponent, by id. */
  ladder: string | null;
  /** Counts the changes; an action names the version it was chosen for. */
  version: number;
  view: PlayerView;
  legal: Action[];
  /** What just happened. Empty when joining. */
  events: VisibleEvent[];
  /** The whole recent log when `fresh`, otherwise only new lines. */
  log: string[];
  fresh: boolean;
  /** Milliseconds until the server chooses for whoever has to act. */
  clock: number | null;
  /** Milliseconds until an absent opponent loses. */
  opponentAway: number | null;
  result: MatchResult | null;
}

export type ServerMessage =
  | LobbyMessage
  | MatchMessage
  | { type: "noMatch" }
  /** Coins or cards changed. */
  | { type: "me"; me: Me }
  | { type: "error"; message: string };

export type ClientMessage =
  | { type: "createRoom"; deck: number }
  | { type: "joinRoom"; code: string; deck: number }
  | { type: "leaveRoom" }
  | { type: "playBot"; deck: number; level: BotLevel; botDeck: BotDeck }
  | { type: "playLadder"; deck: number; opponent: string }
  | { type: "challenge"; player: number; deck: number }
  | { type: "cancelChallenge" }
  | { type: "answerChallenge"; player: number; deck: number | null }
  | { type: "hide"; hidden: boolean }
  | { type: "action"; match: string; version: number; action: Action }
  | { type: "rematch" }
  | { type: "leaveMatch" };

export const ROOM_CODE_LENGTH = 5;
/** Without letters and digits that are easily confused. */
export const ROOM_CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

// Reading messages. Anything can arrive here, so every field is checked and copied one by one.

type Fields = Record<string, unknown>;

const isFields = (value: unknown): value is Fields => typeof value === "object" && value !== null && !Array.isArray(value);
const isId = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const isIds = (value: unknown): value is number[] => Array.isArray(value) && value.length <= 100 && value.every(isId);
const isSpace = (value: unknown): value is CreatureSpace =>
  typeof value === "string" && (SPACES as readonly string[]).includes(value) && !isKingSpace(value as CreatureSpace);
const isDamageType = (value: unknown): value is DamageType =>
  value === "untyped" || (RESOURCE_TYPES as readonly unknown[]).includes(value);

/** Thrown by the readers below, and never seen outside this file. */
class Malformed extends Error {}

function need<T>(value: unknown, check: (value: unknown) => value is T): T {
  if (!check(value)) throw new Malformed();
  return value;
}

function optional<T>(value: unknown, check: (value: unknown) => value is T): T | undefined {
  return value === undefined ? undefined : need(value, check);
}

const isFlag = (value: unknown): value is boolean => typeof value === "boolean";

function readTarget(value: unknown): TargetRef | undefined {
  if (value === undefined) return undefined;
  const fields = need(value, isFields);
  if (fields.kind === "creature") return { kind: "creature", id: need(fields.id, isId) };
  if (fields.kind === "king" && (fields.player === "A" || fields.player === "B")) return { kind: "king", player: fields.player };
  throw new Malformed();
}

function readAbility(value: unknown): AbilityUse | undefined {
  if (value === undefined) return undefined;
  const { index, target, enchantment, withBonus } = need(value, isFields);
  return {
    index: need(index, isId),
    target: readTarget(target),
    enchantment: optional(enchantment, isId),
    withBonus: optional(withBonus, isFlag),
  };
}

function readAction(value: unknown): Action {
  const fields = need(value, isFields);
  switch (fields.type) {
    case "draw":
    case "pass":
    case "concede":
      return { type: fields.type };
    case "keep":
      return { type: "keep", card: need(fields.card, isId) };
    case "playCreature":
      return { type: "playCreature", card: need(fields.card, isId), space: need(fields.space, isSpace), pay: need(fields.pay, isIds) };
    case "useCreature":
      return {
        type: "useCreature",
        creature: need(fields.creature, isId),
        moveTo: optional(fields.moveTo, isSpace),
        jump: optional(fields.jump, isFlag),
        ability: readAbility(fields.ability),
        pay: need(fields.pay, isIds),
      };
    case "playEnchantment":
      return { type: "playEnchantment", card: need(fields.card, isId), creature: need(fields.creature, isId), pay: need(fields.pay, isIds) };
    case "playEffect":
      return { type: "playEffect", card: need(fields.card, isId), choose: need(fields.choose, isIds), pay: need(fields.pay, isIds) };
    case "kingAttack":
      return {
        type: "kingAttack", damageType: need(fields.damageType, isDamageType), target: need(fields.target, isId), pay: need(fields.pay, isIds),
      };
    case "respond":
      return { type: "respond", card: need(fields.card, isId), protect: readTarget(fields.protect), pay: need(fields.pay, isIds) };
    case "raise":
      return { type: "raise", pay: need(fields.pay, isIds) };
    default:
      throw new Malformed();
  }
}

const isText = (value: unknown): value is string => typeof value === "string" && value.length <= 100;

function read(fields: Fields): ClientMessage {
  switch (fields.type) {
    case "leaveRoom":
    case "cancelChallenge":
    case "rematch":
    case "leaveMatch":
      return { type: fields.type };
    case "createRoom":
      return { type: "createRoom", deck: need(fields.deck, isId) };
    case "joinRoom":
      return { type: "joinRoom", code: need(fields.code, isText).trim().toUpperCase(), deck: need(fields.deck, isId) };
    case "playBot": {
      const level = BOT_LEVELS.find((one) => one === fields.level);
      const botDeck = BOT_DECKS.find((one) => one === fields.botDeck);
      if (!level || !botDeck) throw new Malformed();
      return { type: "playBot", deck: need(fields.deck, isId), level, botDeck };
    }
    case "playLadder":
      return { type: "playLadder", deck: need(fields.deck, isId), opponent: need(fields.opponent, isText) };
    case "challenge":
      return { type: "challenge", player: need(fields.player, isId), deck: need(fields.deck, isId) };
    case "answerChallenge":
      return { type: "answerChallenge", player: need(fields.player, isId), deck: fields.deck === null ? null : need(fields.deck, isId) };
    case "hide":
      return { type: "hide", hidden: need(fields.hidden, isFlag) };
    case "action":
      return { type: "action", match: need(fields.match, isText), version: need(fields.version, isId), action: readAction(fields.action) };
    default:
      throw new Malformed();
  }
}

/** Reads what a browser sent. Null when it isn't a proper message. */
export function readClientMessage(text: string): ClientMessage | null {
  try {
    return read(need(JSON.parse(text), isFields));
  } catch (error) {
    if (error instanceof Malformed || error instanceof SyntaxError) return null;
    throw error;
  }
}
