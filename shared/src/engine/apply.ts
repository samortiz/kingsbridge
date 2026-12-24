import { getCard, typesOf, type Cost, type Damage, type Defence } from "../cards/index.ts";
import { copyState } from "./copy.ts";
import { damageAfter } from "./damage.ts";
import { canPayWith, kingDamageFrom, resourceCard } from "./payment.ts";
import { shuffle } from "./rng.ts";
import {
  creatureCard, drawCount, enemyTargets, findCreature, isPlainAttack, kingTargets, mayRedeal,
  OPENING_HAND, opponentOf, routes, spawnSpaces,
} from "./rules.ts";
import type {
  Action, ActionResult, CardInstance, Creature, GameEvent, GameState, PlayerId, PlayerState, ResourceInPlay, TargetRef,
} from "./types.ts";

/** Thrown for an action the rules don't allow; applyAction turns it into an error result. */
class IllegalAction extends Error {}

function refuse(reason: string): never {
  throw new IllegalAction(reason);
}

/** Works on its own copy of the state, collecting events. */
class Turn {
  readonly events: GameEvent[] = [];
  readonly me: PlayerState;

  constructor(readonly state: GameState, readonly player: PlayerId) {
    this.me = state.players[player];
  }

  run(action: Action): void {
    if (this.state.winner) refuse("The game is over");
    if (action.type === "concede") return this.endGame(opponentOf(this.player));
    if (this.state.active !== this.player) refuse("It isn't your turn");

    switch (action.type) {
      case "redeal":
        return this.redeal();
      case "playResource":
        this.playResource(action.card);
        break;
      case "playCreature":
        this.playCreature(action);
        break;
      case "useCreature":
        this.useCreature(action);
        break;
      case "kingAttack":
        this.kingAttack(action);
        break;
      case "draw":
        this.draw();
        break;
      default:
        refuse("Unknown action");
    }
    this.me.canRedeal = false;
    this.finishTurn();
  }

  // Actions

  private redeal(): void {
    if (!mayRedeal(this.me)) refuse("Only an opening hand without resources can be dealt again");
    this.me.canRedeal = false;
    this.me.deck.push(...this.me.hand.splice(0));
    shuffle(this.state.rng, this.me.deck);
    this.me.hand = this.me.deck.splice(-OPENING_HAND);
    this.events.push({ type: "redealt", player: this.player, cards: [...this.me.hand] });
  }

  private playResource(id: number): void {
    const instance = this.inHand(id);
    if (getCard(instance.cardId).kind !== "resource") refuse("That card isn't a resource");
    this.removeFromHand(instance);
    this.me.resources.push({ card: instance, tapped: false });
    this.events.push({ type: "resourcePlayed", player: this.player, card: instance });
  }

  private playCreature({ card: id, space, pay }: Action & { type: "playCreature" }): void {
    const instance = this.inHand(id);
    const card = getCard(instance.cardId);
    if (card.kind !== "creature") refuse("That card isn't a creature");
    if (!spawnSpaces(this.state, this.player, card).includes(space)) refuse("Creatures enter on a free space next to your king");
    this.pay(card.cost, pay);
    this.removeFromHand(instance);
    this.state.creatures.push({ card: instance, space, hp: card.hp, tapped: !card.traits.haste });
    this.events.push({ type: "creaturePlayed", player: this.player, card: instance, space });
  }

  private useCreature(action: Action & { type: "useCreature" }): void {
    const creature = findCreature(this.state, action.creature);
    if (!creature || creature.card.owner !== this.player) refuse("You don't have that creature");
    if (creature.tapped) refuse("That creature is tapped");
    if (!action.moveTo && !action.ability) refuse("Choose a move or an ability");

    if (action.moveTo) {
      const path = routes(this.state, creature).get(action.moveTo) ?? refuse("That creature can't move there");
      creature.space = action.moveTo;
      this.events.push({ type: "creatureMoved", creature: creature.card.id, path });
    }
    creature.tapped = true;

    if (!action.ability) {
      if (action.pay.length > 0) refuse("Moving is free");
      return;
    }
    const { index, target } = action.ability;
    const card = creatureCard(creature);
    const ability = card.abilities[index] ?? refuse("That creature doesn't have that ability");
    if (!isPlainAttack(ability)) refuse("That ability isn't available yet");
    const targets = enemyTargets(this.state, this.player, creature.space, ability);
    if (!targets.some((allowed) => sameTarget(allowed, target))) refuse("That target can't be hit from there");
    this.pay(ability.cost, action.pay);
    this.events.push({
      type: "attacked",
      player: this.player,
      source: { kind: "creature", id: creature.card.id },
      ability: ability.name,
      target,
    });
    this.hit(target, [...ability.damage, ...this.bonusDamage(creature, target)]);
  }

  private kingAttack(action: Action & { type: "kingAttack" }): void {
    const target = kingTargets(this.state, this.player).find((creature) => creature.card.id === action.target);
    if (!target) refuse("Your king can only attack enemies next to it");
    if (action.pay.length === 0) refuse("Choose resources for the attack");
    const cards = this.untapped(action.pay);
    const amounts = cards.map((resource) => kingDamageFrom(resourceCard(resource), action.damageType));
    if (amounts.includes(0)) refuse("All resources for a king's attack must give the same type");
    this.tap(cards);
    const ref: TargetRef = { kind: "creature", id: target.card.id };
    this.events.push({
      type: "attacked",
      player: this.player,
      source: { kind: "king", player: this.player },
      ability: "King's attack",
      target: ref,
    });
    this.hit(ref, [{ type: action.damageType, amount: amounts.reduce((sum, amount) => sum + amount, 0) }]);
  }

  private draw(): void {
    this.drawCards(this.player, drawCount(this.me));
    this.me.hasDrawn = true;
    this.state.firstToDraw ??= this.player;
  }

  // Cards

  private inHand(id: number): CardInstance {
    return this.me.hand.find((card) => card.id === id) ?? refuse("That card isn't in your hand");
  }

  private removeFromHand(card: CardInstance): void {
    this.me.hand.splice(this.me.hand.indexOf(card), 1);
  }

  private drawCards(player: PlayerId, count: number): void {
    const owner = this.state.players[player];
    const drawn: CardInstance[] = [];
    while (drawn.length < count) {
      if (owner.deck.length === 0) {
        if (owner.discard.length === 0) break;
        owner.deck = owner.discard.splice(0);
        shuffle(this.state.rng, owner.deck);
        this.events.push({ type: "deckReshuffled", player });
      }
      drawn.push(owner.deck.pop()!);
    }
    owner.hand.push(...drawn);
    this.events.push({ type: "cardsDrawn", player, cards: drawn });
  }

  // Resources

  private untapped(ids: readonly number[]): ResourceInPlay[] {
    if (new Set(ids).size !== ids.length) refuse("A resource was chosen twice");
    return ids.map((id) => {
      const resource = this.me.resources.find(({ card }) => card.id === id) ?? refuse("You don't have that resource");
      if (resource.tapped) refuse("That resource is already tapped");
      return resource;
    });
  }

  private pay(cost: Cost, ids: readonly number[]): void {
    const cards = this.untapped(ids);
    if (!canPayWith(cost, cards)) refuse("Those resources don't match the cost");
    this.tap(cards);
  }

  private tap(cards: readonly ResourceInPlay[]): void {
    if (cards.length === 0) return;
    for (const resource of cards) resource.tapped = true;
    this.events.push({ type: "resourcesTapped", player: this.player, cards: cards.map(({ card }) => card.id) });
  }

  // Damage

  private bonusDamage(attacker: Creature, target: TargetRef): Damage[] {
    const bonus = creatureCard(attacker).traits.bonus;
    if (!bonus || target.kind === "king") return [];
    const types = typesOf(creatureCard(findCreature(this.state, target.id)!).cost);
    return types.includes(bonus.against) ? [bonus.damage] : [];
  }

  private hit(target: TargetRef, damage: readonly Damage[]): void {
    const raw = damage.reduce((sum, { amount }) => sum + amount, 0);
    if (target.kind === "king") {
      const amount = damageAfter(damage, []);
      const king = this.state.players[target.player];
      king.kingHp = Math.max(0, king.kingHp - amount);
      this.events.push({ type: "damaged", target, amount, blocked: raw - amount, hp: king.kingHp });
      return;
    }
    const creature = findCreature(this.state, target.id)!;
    const defences: readonly Defence[] = creatureCard(creature).traits.defence ?? [];
    const amount = damageAfter(damage, defences);
    creature.hp = Math.max(0, creature.hp - amount);
    this.events.push({ type: "damaged", target, amount, blocked: raw - amount, hp: creature.hp });
  }

  private removeDead(): void {
    for (const creature of this.state.creatures.filter(({ hp }) => hp === 0)) {
      this.state.creatures.splice(this.state.creatures.indexOf(creature), 1);
      this.state.players[creature.card.owner].discardedThisRound.push(creature.card);
      this.events.push({ type: "creatureDied", card: creature.card, space: creature.space });
    }
  }

  // Turns and rounds

  private finishTurn(): void {
    this.removeDead();
    const { A, B } = this.state.players;
    if (A.kingHp === 0 || B.kingHp === 0) {
      return this.endGame(A.kingHp > 0 ? "A" : B.kingHp > 0 ? "B" : "draw");
    }
    if (A.hasDrawn && B.hasDrawn) return this.startNextRound();
    const other = opponentOf(this.player);
    if (!this.state.players[other].hasDrawn) this.state.active = other;
  }

  private startNextRound(): void {
    const { state } = this;
    for (const player of Object.values(state.players)) {
      for (const resource of player.resources) resource.tapped = false;
      player.discard.push(...player.discardedThisRound.splice(0));
      player.hasDrawn = false;
    }
    for (const creature of state.creatures) creature.tapped = false;
    state.active = state.firstToDraw!;
    state.firstToDraw = null;
    state.round++;
    this.events.push({ type: "roundStarted", round: state.round, first: state.active });
  }

  private endGame(winner: PlayerId | "draw"): void {
    this.state.winner = winner;
    this.events.push({ type: "gameOver", winner });
  }
}

function sameTarget(a: TargetRef, b: TargetRef): boolean {
  if (a.kind === "king") return b.kind === "king" && a.player === b.player;
  return b.kind === "creature" && a.id === b.id;
}

/** Carries out an action. The given state is never changed; a refused action returns an error. */
export function applyAction(state: GameState, player: PlayerId, action: Action): ActionResult {
  const turn = new Turn(copyState(state), player);
  try {
    turn.run(action);
  } catch (error) {
    if (error instanceof IllegalAction) return { error: error.message };
    throw error;
  }
  return { state: turn.state, events: turn.events };
}
