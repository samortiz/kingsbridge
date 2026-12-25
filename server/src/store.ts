import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import {
  CARD_PRICES, CARDS, checkSale, countOwnable, DECK_NAME_LENGTH, DECK_OFFER_LIMIT, DECK_PRICE, deckOffer, findDeckProblemsFor, findDraftProblems, findOpponent, MAX_COPIES, MAX_DECKS, openPack, PACK_PRICE, rarityOf,
  rewardFor, sellPrice, STARTER_DECKS, type Action, type BotDeck, type BotLevel, type Deck, type EndReason, type Me, type OpenedCard, type PlayerId, type StarterName,
} from "@kingsbridge/shared";
import { transaction } from "./db.ts";

/** A refusal that can be shown to the player. */
export class Refused extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export interface User {
  id: number;
  name: string;
}

export interface Seat {
  /** Null for the computer. */
  user: number | null;
  name: string;
  deck: string[];
}

/** Everything needed to start a match, or to replay it. */
export interface MatchSetup {
  id: string;
  seed: string;
  seats: Record<PlayerId, Seat>;
  bot: BotLevel | null;
  /** Which kind of deck the computer has. Missing in older matches. */
  botDeck?: BotDeck;
  /** The ladder opponent, by id. */
  ladder?: string;
}

/** All reading and writing of the database. */
export class Store {
  readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  #get<T>(sql: string, ...values: SQLInputValue[]): T | undefined {
    return this.db.prepare(sql).get(...values) as T | undefined;
  }

  #all<T>(sql: string, ...values: SQLInputValue[]): T[] {
    return this.db.prepare(sql).all(...values) as T[];
  }

  #run(sql: string, ...values: SQLInputValue[]) {
    return this.db.prepare(sql).run(...values);
  }

  // Accounts

  /** Null when the name is taken. */
  createUser(username: string, passwordHash: string): User | null {
    const { changes, lastInsertRowid } = this.#run(
      "INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?) ON CONFLICT (username) DO NOTHING",
      username, passwordHash, Date.now(),
    );
    return changes === 1 ? { id: Number(lastInsertRowid), name: username } : null;
  }

  findLogin(username: string): (User & { passwordHash: string }) | undefined {
    return this.#get("SELECT id, username AS name, password_hash AS passwordHash FROM users WHERE username = ?", username);
  }

  /** Also signs the player out everywhere. */
  setPassword(user: number, passwordHash: string): void {
    transaction(this.db, () => {
      this.#run("UPDATE users SET password_hash = ? WHERE id = ?", passwordHash, user);
      this.#run("DELETE FROM sessions WHERE user_id = ?", user);
    });
  }

  addSession(tokenHash: string, user: number, expiresAt: number): void {
    this.#run("DELETE FROM sessions WHERE expires_at < ?", Date.now());
    this.#run("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)", tokenHash, user, expiresAt);
  }

  findSession(tokenHash: string): User | undefined {
    return this.#get(
      "SELECT users.id, username AS name FROM sessions JOIN users ON users.id = user_id WHERE token_hash = ? AND expires_at > ?",
      tokenHash, Date.now(),
    );
  }

  endSession(tokenHash: string): void {
    this.#run("DELETE FROM sessions WHERE token_hash = ?", tokenHash);
  }

  // Cards and decks

  me(user: number): Me {
    const row = this.#get<{ id: number; name: string; coins: number; starter: string | null; hidden: number }>(
      "SELECT id, username AS name, coins, starter, hidden FROM users WHERE id = ?", user,
    );
    if (!row) throw new Refused("That account no longer exists", 401);
    return { ...row, hidden: row.hidden === 1, collection: this.#collection(user), decks: this.#decks(user), ladder: this.ladderWins(user) };
  }

  /** The ladder opponents that a player has beaten. */
  ladderWins(user: number): string[] {
    return this.#all<{ opponent: string }>("SELECT opponent FROM ladder_wins WHERE user_id = ? ORDER BY won_at", user).map(({ opponent }) => opponent);
  }

  /** What beating this ladder opponent pays the first time. Null when it isn't the first, or no longer on the ladder. */
  #firstWin(user: number, opponent: string): number | null {
    const found = findOpponent(opponent);
    if (!found) return null;
    const { changes } = this.#run("INSERT INTO ladder_wins (user_id, opponent, won_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING", user, opponent, Date.now());
    return changes === 1 ? found.tier.reward : null;
  }

  #collection(user: number): Record<string, number> {
    const rows = this.#all<{ card: string; count: number }>("SELECT card_id AS card, count FROM collection WHERE user_id = ?", user);
    return Object.fromEntries(rows.map(({ card, count }) => [card, count]));
  }

  #decks(user: number): Deck[] {
    return this.#all<{ id: number; name: string; cards: string }>("SELECT id, name, cards FROM decks WHERE user_id = ? ORDER BY id", user)
      .map((deck) => ({ ...deck, cards: JSON.parse(deck.cards) as string[] }));
  }

  addCards(user: number, counts: Record<string, number>): void {
    for (const [card, count] of Object.entries(counts)) {
      this.#run(
        "INSERT INTO collection (user_id, card_id, count) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET count = count + excluded.count",
        user, card, count,
      );
    }
  }

  chooseStarter(user: number, name: StarterName): void {
    transaction(this.db, () => {
      const { changes } = this.#run("UPDATE users SET starter = ? WHERE id = ? AND starter IS NULL", name, user);
      if (changes === 0) throw new Refused("You already chose a starter deck", 409);
      this.addCards(user, countOwnable(STARTER_DECKS[name]));
      this.#saveStarter(user, name);
    });
  }

  #saveStarter(user: number, name: StarterName): void {
    this.saveDeck(user, null, `${name[0]!.toUpperCase()}${name.slice(1)} starter`, STARTER_DECKS[name]);
  }

  /** A starter deck of another type. The player gets the cards they don't have yet, and the deck is saved. */
  buyDeck(user: number, name: StarterName): void {
    transaction(this.db, () => {
      const offer = deckOffer(name, this.#collection(user));
      if (!offer) throw new Refused(`This deck is only for players with at most ${DECK_OFFER_LIMIT} ${name} cards`, 409);
      this.#charge(user, DECK_PRICE, `deck ${name}`);
      this.addCards(user, offer.missing);
      this.#saveStarter(user, name);
    });
  }

  /** Saves a new deck, or changes one. It may be unfinished; `playableDeck` decides whether it can be used. */
  saveDeck(user: number, id: number | null, name: string, cards: readonly string[]): void {
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > DECK_NAME_LENGTH) throw new Refused(`Deck names have 1 to ${DECK_NAME_LENGTH} letters`);
    const problems = findDraftProblems(cards);
    if (problems.length > 0) throw new Refused(problems.join(". "));
    const text = JSON.stringify(cards);
    if (id === null) {
      if (this.#decks(user).length >= MAX_DECKS) throw new Refused(`You can keep up to ${MAX_DECKS} decks`);
      this.#run("INSERT INTO decks (user_id, name, cards, updated_at) VALUES (?, ?, ?, ?)", user, trimmed, text, Date.now());
      return;
    }
    const { changes } = this.#run(
      "UPDATE decks SET name = ?, cards = ?, updated_at = ? WHERE id = ? AND user_id = ?", trimmed, text, Date.now(), id, user,
    );
    if (changes === 0) throw new Refused("That deck doesn't exist", 404);
  }

  deleteDeck(user: number, id: number): void {
    const { changes } = this.#run("DELETE FROM decks WHERE id = ? AND user_id = ?", id, user);
    if (changes === 0) throw new Refused("That deck doesn't exist", 404);
  }

  /** The cards of a deck, checked again in case the rules have changed since it was saved. */
  playableDeck(user: number, id: number): string[] {
    const deck = this.#decks(user).find((one) => one.id === id);
    if (!deck) throw new Refused("Choose a deck first");
    const problems = findDeckProblemsFor(deck.cards, this.#collection(user));
    if (problems.length > 0) throw new Refused(`${deck.name} can't be used: ${problems.join(". ")}`);
    return deck.cards;
  }

  setHidden(user: number, hidden: boolean): void {
    this.#run("UPDATE users SET hidden = ? WHERE id = ?", hidden ? 1 : 0, user);
  }

  // Matches

  addMatch(setup: MatchSetup): void {
    const { A, B } = setup.seats;
    this.#run(
      "INSERT INTO matches (id, player_a, player_b, setup, started_at) VALUES (?, ?, ?, ?, ?)",
      setup.id, A.user, B.user, JSON.stringify(setup), Date.now(),
    );
  }

  addAction(match: string, n: number, player: PlayerId, action: Action): void {
    this.#run("INSERT INTO match_actions (match_id, n, player, action) VALUES (?, ?, ?, ?)", match, n, player, JSON.stringify(action));
  }

  /** Records the end of a match and pays its players, once. Returns what each of them got. */
  endMatch(setup: MatchSetup, winner: PlayerId | "draw" | null, reason: EndReason, round: number): Record<PlayerId, number> {
    const { id, seats, bot, botDeck, ladder } = setup;
    const coins = { A: 0, B: 0 };
    return transaction(this.db, () => {
      if (!this.#closeMatch(id, winner, reason)) return coins;
      for (const seat of ["A", "B"] as const) {
        const { user } = seats[seat];
        const outcome = winner === null || winner === "draw" ? winner : winner === seat ? "win" : "loss";
        if (user === null) continue;
        const first = ladder && outcome === "win" ? this.#firstWin(user, ladder) : null;
        const reward = first ?? rewardFor({ bot, botDeck, outcome, reason, round });
        if (reward === 0) continue;
        this.#pay(user, reward, first === null ? `match ${outcome}` : `ladder ${ladder}`, id);
        coins[seat] = reward;
      }
      return coins;
    });
  }

  #closeMatch(id: string, winner: PlayerId | "draw" | null, reason: EndReason): boolean {
    const { changes } = this.#run(
      "UPDATE matches SET ended_at = ?, winner = ?, reason = ? WHERE id = ? AND ended_at IS NULL", Date.now(), winner, reason, id,
    );
    return changes === 1;
  }

  // Coins. Every change also goes in the ledger, and callers wrap both in one transaction.

  #pay(user: number, coins: number, reason: string, match: string | null = null): void {
    this.#run("INSERT INTO ledger (user_id, change, reason, match_id, created_at) VALUES (?, ?, ?, ?, ?)", user, coins, reason, match, Date.now());
    this.#run("UPDATE users SET coins = coins + ? WHERE id = ?", coins, user);
  }

  #charge(user: number, price: number, reason: string): void {
    const { coins } = this.#get<{ coins: number }>("SELECT coins FROM users WHERE id = ?", user)!;
    if (coins < price) throw new Refused(`That costs ${price} coins, and you have ${coins}`, 409);
    this.#pay(user, -price, reason);
  }

  buyPack(user: number, random: () => number): OpenedCard[] {
    return transaction(this.db, () => {
      this.#charge(user, PACK_PRICE, "pack");
      const cards = openPack(this.#collection(user), random);
      for (const { cardId, coins } of cards) {
        if (coins > 0) this.#pay(user, coins, `extra ${cardId}`);
        else this.addCards(user, { [cardId]: 1 });
      }
      return cards;
    });
  }

  buyCard(user: number, cardId: string): void {
    const card = CARDS.find(({ id }) => id === cardId);
    const rarity = card && rarityOf(card);
    if (!rarity) throw new Refused("That card isn't for sale");
    transaction(this.db, () => {
      if ((this.#collection(user)[cardId] ?? 0) >= MAX_COPIES) throw new Refused(`You already have ${MAX_COPIES} of that card`, 409);
      this.#charge(user, CARD_PRICES[rarity], `card ${cardId}`);
      this.addCards(user, { [cardId]: 1 });
    });
  }

  sellCard(user: number, cardId: string): void {
    const card = CARDS.find(({ id }) => id === cardId);
    const rarity = card && rarityOf(card);
    if (!rarity) throw new Refused("That card can't be sold");
    transaction(this.db, () => {
      const collection = this.#collection(user);
      const count = collection[cardId] ?? 0;
      if (count === 0) throw new Refused("You don't have that card", 409);
      if (!checkSale(cardId, collection, this.#decks(user)).allowed) {
        throw new Refused("Selling that would leave you without a complete deck", 409);
      }
      if (count === 1) this.#run("DELETE FROM collection WHERE user_id = ? AND card_id = ?", user, cardId);
      else this.#run("UPDATE collection SET count = count - 1 WHERE user_id = ? AND card_id = ?", user, cardId);
      this.#pay(user, sellPrice(rarity), `sold ${cardId}`);
    });
  }

  /** Matches that were still being played when the server stopped. */
  openMatches(): { setup: MatchSetup; actions: { player: PlayerId; action: Action }[] }[] {
    return this.#all<{ id: string; setup: string }>("SELECT id, setup FROM matches WHERE ended_at IS NULL").map(({ id, setup }) => ({
      setup: JSON.parse(setup) as MatchSetup,
      actions: this.#all<{ player: PlayerId; action: string }>("SELECT player, action FROM match_actions WHERE match_id = ? ORDER BY n", id)
        .map(({ player, action }) => ({ player, action: JSON.parse(action) as Action })),
    }));
  }
}
