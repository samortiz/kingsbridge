import { getCard, isAuto, isToken, type AbilityEffect, type AutoEffect, type Card, type CardKind, type Cost, type Damage, type EffectCard } from "../cards/index.ts";
import { creatureAttack, kingAttack } from "./attacks.ts";
import { copyState } from "./copy.ts";
import { damageAfter, damageBefore, damageTo, total } from "./damage.ts";
import { responsesTo } from "./legal.ts";
import { canPayWith, kingDamageFrom, resourceCard, suggestPayment } from "./payment.ts";
import { nextRandom, randomInt, shuffle } from "./rng.ts";
import {
  abilitiesOf, attackBonusOf, canDraw, costToUse, creatureCard, creatureRef, creaturesIn, defencesAt, drawCount, enchantable,
  findCreature, isAttack, jumpOf, jumpSpaces, KING_HP, MADE, kingSpace, kingTargets, maxHpOf, mayRedeal, needsTarget, OPENING_HAND, opponentOf,
  playerToAct, regrowOf, routes, sameTarget, spawnSpaces, summonSpaces, targetsFor, thornsOf, traitsOf, wouldHelp,
} from "./rules.ts";
import type {
  AbilityUse, Action, ActionResult, Attack, CardInstance, Creature, GameEvent, GameState, PlayerId, PlayerState,
  ResourceInPlay, Status, TargetRef,
} from "./types.ts";
import { distance } from "../board.ts";

/** Thrown for an action the rules don't allow; applyAction turns it into an error result. */
class IllegalAction extends Error {}

function refuse(reason: string): never {
  throw new IllegalAction(reason);
}

type Use<T extends Action["type"]> = Action & { type: T };

/** Carries out one action on its own copy of the state, collecting events. */
class Turn {
  readonly events: GameEvent[] = [];
  readonly state: GameState;
  readonly player: PlayerId;
  readonly me: PlayerState;

  constructor(state: GameState, player: PlayerId) {
    this.state = state;
    this.player = player;
    this.me = state.players[player];
  }

  run(action: Action): void {
    const { pending } = this.state;
    if (this.state.winner) refuse("The game is over");
    if (action.type === "concede") return this.endGame(opponentOf(this.player));
    if (playerToAct(this.state) !== this.player) refuse(pending ? "Waiting for the other player" : "It isn't your turn");

    if (pending?.type === "raise") return this.answerRaise(action, pending.creature, pending.during);
    if (pending?.type === "attack") this.answerAttack(action, pending.attack, pending.passes);
    else if (pending?.type === "salvage") this.answerSalvage(action, pending.cards);
    else if (action.type === "redeal") return this.redeal();
    else {
      this.takeTurn(action);
      this.me.canRedeal = false;
    }
    if (!this.state.pending) this.finishTurn();
  }

  private takeTurn(action: Action): void {
    switch (action.type) {
      case "playResource":
        return this.playResource(action);
      case "playCreature":
        return this.playCreature(action);
      case "playEnchantment":
        return this.playEnchantment(action);
      case "playEffect":
        return this.playEffect(action);
      case "useCreature":
        return this.useCreature(action);
      case "kingAttack":
        return this.kingAttack(action);
      case "draw":
        return this.draw();
      case "respond":
        return refuse("Instants are played when an attack is made");
      default:
        return refuse("That isn't possible now");
    }
  }

  // Playing cards

  private redeal(): void {
    if (!mayRedeal(this.me)) refuse("Only an opening hand without resources can be dealt again");
    this.me.canRedeal = false;
    this.me.deck.push(...this.me.hand.splice(0));
    shuffle(this.state.rng, this.me.deck);
    this.me.hand = this.me.deck.splice(-OPENING_HAND);
    this.events.push({ type: "redealt", player: this.player, cards: [...this.me.hand] });
  }

  private playResource({ card: id }: Use<"playResource">): void {
    const [instance] = this.inHand(id, "resource");
    this.removeFromHand(instance);
    this.me.resources.push({ card: instance, tapped: false });
    this.events.push({ type: "resourcePlayed", player: this.player, card: instance });
  }

  private playCreature({ card: id, space, pay }: Use<"playCreature">): void {
    const [instance, card] = this.inHand(id, "creature");
    if (!spawnSpaces(this.state, this.player, card).includes(space)) refuse("Creatures enter on a free space next to your king");
    this.pay(card.cost, pay);
    this.removeFromHand(instance);
    const creature = this.enter(instance, space);
    this.events.push({ type: "creaturePlayed", player: this.player, card: instance, space });
    this.trigger(creature, "arrival", card.traits.arrival);
  }

  private enter(card: CardInstance, space: Creature["space"]): Creature {
    const { hp, traits } = getCard(card.cardId) as Card & { kind: "creature" };
    const creature: Creature = { card, space, hp, tapped: !traits.haste, enchantments: [], statuses: [], missChance: 0 };
    this.state.creatures.push(creature);
    return creature;
  }

  private playEnchantment({ card: id, creature: creatureId, pay }: Use<"playEnchantment">): void {
    const [instance, card] = this.inHand(id, "enchantment");
    const creature = enchantable(this.state, this.player, card.id).find((one) => one.card.id === creatureId)
      ?? refuse("Enchantments go on your own creatures, once each");
    this.pay(card.cost, pay);
    this.removeFromHand(instance);
    creature.enchantments.push(instance);
    creature.hp += card.traits.maxHp ?? 0;
    this.events.push({ type: "enchantmentPlayed", player: this.player, card: instance, creature: creatureId });
  }

  private playEffect({ card: id, choose, pay }: Use<"playEffect">): void {
    const [instance, card] = this.inHand(id, "effect");
    this.pay(card.cost, pay);
    this.removeFromHand(instance);
    this.discard(instance);
    this.events.push({ type: "effectPlayed", player: this.player, card: instance });
    this.useEffect(card.use, choose);
  }

  private useEffect(use: EffectCard["use"], choose: readonly number[]): void {
    const opponent = opponentOf(this.player);
    const theirs = this.state.players[opponent];
    const expect = (count: number) => {
      if (choose.length !== count) refuse(count === 0 ? "This card needs no choice" : `Choose ${count}`);
    };
    const resourceOf = (owner: PlayerState, id: number | undefined): ResourceInPlay =>
      owner.resources.find(({ card }) => card.id === id) ?? refuse("That resource isn't there");

    switch (use.op) {
      case "auto":
        expect(0);
        if (!use.effects.some((effect) => wouldHelp(this.state, this.player, null, effect))) refuse("That would have no effect");
        for (const effect of use.effects) this.auto(effect, this.player, null);
        break;
      case "untapCreature": {
        expect(1);
        const creature = findCreature(this.state, choose[0]!);
        if (creature?.card.owner !== this.player || !creature.tapped) refuse("Choose one of your tapped creatures");
        creature.tapped = false;
        this.events.push({ type: "creatureUntapped", creature: creature.card.id });
        break;
      }
      case "untapResources": {
        if (choose.length < 1 || choose.length > use.count) refuse(`Choose up to ${use.count} resources`);
        for (const id of choose) {
          const resource = resourceOf(this.me, id);
          if (!resource.tapped) refuse("Choose different resources that are tapped");
          resource.tapped = false;
        }
        this.events.push({ type: "resourcesUntapped", player: this.player, cards: [...choose] });
        break;
      }
      case "draw":
        expect(0);
        if (!canDraw(this.me)) refuse("There are no cards to draw");
        this.drawCards(use.count);
        break;
      case "salvage": {
        expect(0);
        const cards = this.takeFromDeck(use.look);
        if (cards.length === 0) refuse("There are no cards to look at");
        this.events.push({ type: "cardsSeen", player: this.player, cards });
        this.state.pending = { type: "salvage", player: this.player, cards };
        break;
      }
      case "swapResource": {
        expect(2);
        const mine = resourceOf(this.me, choose[0]);
        const other = resourceOf(theirs, choose[1]);
        this.me.resources[this.me.resources.indexOf(mine)] = { card: other.card, tapped: true };
        theirs.resources[theirs.resources.indexOf(other)] = { card: mine.card, tapped: true };
        this.events.push({ type: "resourcesSwapped", player: this.player, gave: mine.card, got: other.card });
        break;
      }
      case "destroyResource": {
        expect(1);
        const target = resourceOf(theirs, choose[0]);
        theirs.resources.splice(theirs.resources.indexOf(target), 1);
        this.state.players[target.card.owner].destroyed.push(target.card);
        this.events.push({ type: "resourceDestroyed", player: opponent, card: target.card });
        break;
      }
    }
  }

  private answerSalvage(action: Action, cards: CardInstance[]): void {
    if (action.type !== "keep") refuse("Choose a card to keep");
    const kept = cards.find(({ id }) => id === action.card) ?? refuse("Choose one of the cards shown");
    this.state.pending = null;
    this.me.hand.push(kept);
    this.me.deck.push(...cards.filter((card) => card !== kept));
    shuffle(this.state.rng, this.me.deck);
    this.events.push({ type: "cardsKept", player: this.player, cards: [kept] });
  }

  // Using creatures and the king

  private useCreature(action: Use<"useCreature">): void {
    const { state } = this;
    const creature = findCreature(state, action.creature);
    if (creature?.card.owner !== this.player) refuse("You don't have that creature");
    if (creature.tapped) refuse("That creature is tapped");
    if (!action.moveTo && !action.ability) refuse("Choose a move or an ability");

    if (action.moveTo) {
      let path = routes(state, creature).get(action.moveTo);
      if (action.jump) {
        if (!jumpOf(creature)) refuse("That creature can't jump");
        path = jumpSpaces(state, creature).includes(action.moveTo) ? [creature.space, action.moveTo] : undefined;
      }
      if (!path) refuse("That creature can't move there");
      creature.space = action.moveTo;
      this.events.push({ type: "creatureMoved", creature: creature.card.id, path, jump: Boolean(action.jump) });
    } else if (action.jump) refuse("Choose where to jump");
    creature.tapped = true;

    const targets = action.ability ? this.chosenTargets(creature, action.ability) : [];
    this.pay(costToUse(state, creature, Boolean(action.jump), action.ability), action.pay);
    if (action.ability) this.useAbility(creature, action.ability, targets);
  }

  /** Checks an ability's choices and returns everything it affects. */
  private chosenTargets(creature: Creature, use: AbilityUse): TargetRef[] {
    const ability = abilitiesOf(creature)[use.index] ?? refuse("That creature doesn't have that ability");
    if (ability.asMove) refuse("That ability is a way to move");
    if (use.withBonus && !(attackBonusOf(creature) && isAttack(ability) && ability.damage.length > 0)) {
      refuse("There is no extra damage to add");
    }
    const possible = targetsFor(this.state, creature, creature.space, ability);
    if (!needsTarget(ability)) {
      if (use.target) refuse("That ability doesn't need a target");
      return possible.length > 0 ? possible : refuse("That would have no effect");
    }
    const { target } = use;
    if (!target || !possible.some((one) => sameTarget(one, target))) refuse("That target can't be chosen from there");
    return [target];
  }

  private useAbility(creature: Creature, use: AbilityUse, targets: TargetRef[]): void {
    const ability = abilitiesOf(creature)[use.index]!;
    if (!isAttack(ability)) {
      this.events.push({ type: "abilityUsed", player: this.player, creature: creature.card.id, ability: ability.name });
      for (const effect of ability.effects) {
        if (isAuto(effect)) this.auto(effect, this.player, creature);
        else this.helpfulEffect(effect, targets[0]!, use);
      }
      return;
    }
    const attack = creatureAttack(this.state, creature, use, targets);
    if (attack.damage.length > 0) creature.charge = 0;
    this.declareAttack(attack);
  }

  private helpfulEffect(effect: AbilityEffect, target: TargetRef, use: AbilityUse): void {
    if (target.kind !== "creature") return;
    const creature = findCreature(this.state, target.id)!;
    if (effect.op === "heal") this.heal(creature, effect.amount);
    if (effect.op === "stealEnchantment") {
      const card = creature.enchantments.find(({ id }) => id === use.enchantment) ?? refuse("Choose an enchantment to take");
      creature.enchantments.splice(creature.enchantments.indexOf(card), 1);
      // Losing a skin lowers the maximum; damage already taken doesn't make this fatal.
      creature.hp = Math.min(creature.hp, maxHpOf(creature));
      this.me.hand.push(card);
      this.events.push({ type: "enchantmentStolen", player: this.player, card, creature: creature.card.id });
    }
  }

  // Effects that happen by themselves

  private trigger(creature: Creature, when: (GameEvent & { type: "triggered" })["when"], effects: readonly AutoEffect[] | undefined): void {
    const { owner } = creature.card;
    if (!effects?.some((effect) => wouldHelp(this.state, owner, creature, effect))) return;
    this.events.push({ type: "triggered", card: creature.card, when });
    for (const effect of effects) this.auto(effect, owner, creature);
  }

  private make(cardId: string, owner: PlayerId): CardInstance {
    this.state.made = (this.state.made ?? 0) + 1;
    return { id: MADE + this.state.made, cardId, owner };
  }

  private auto(effect: AutoEffect, player: PlayerId, source: Creature | null): void {
    const { state } = this;
    const enemy = opponentOf(player);
    switch (effect.op) {
      case "summon":
        for (let i = 0; i < effect.count; i++) {
          const [space] = summonSpaces(state, player, source, effect.token);
          if (!space) return;
          const card = this.make(effect.token, player);
          this.enter(card, space);
          this.events.push({ type: "creatureSummoned", player, card, space });
        }
        return;
      case "blast":
        for (const creature of creaturesIn(state, enemy, source, effect.range)) this.blast(creature, effect.damage);
        return;
      case "strike":
        for (let i = 0; i < effect.times; i++) {
          const possible = creaturesIn(state, enemy, null, "anywhere");
          if (possible.length === 0) return;
          this.blast(possible[randomInt(state.rng, possible.length)]!, effect.damage);
        }
        return;
      case "tapEnemies":
        for (const creature of creaturesIn(state, enemy, source, effect.range)) this.tapCreature(creature);
        return;
      case "healAll":
        for (const creature of creaturesIn(state, player, source, effect.range)) this.heal(creature, effect.amount);
        return;
      case "healKing": {
        const king = state.players[player];
        const amount = Math.min(effect.amount, KING_HP - king.kingHp);
        if (amount <= 0) return;
        king.kingHp += amount;
        this.events.push({ type: "kingHealed", player, amount, hp: king.kingHp });
        return;
      }
      case "charge":
        for (const creature of creaturesIn(state, player, source, effect.range)) {
          creature.charge = (creature.charge ?? 0) + effect.amount;
          this.events.push({ type: "charged", creature: creature.card.id, amount: creature.charge });
        }
        return;
      case "untapAll":
        for (const creature of creaturesIn(state, player, source, effect.range)) {
          if (!creature.tapped) continue;
          creature.tapped = false;
          this.events.push({ type: "creatureUntapped", creature: creature.card.id });
        }
        return;
      case "draw":
        if (canDraw(state.players[player])) this.drawCards(effect.count, player);
        return;
      case "discard": {
        const { hand } = state.players[enemy];
        const cards: CardInstance[] = [];
        while (cards.length < effect.count && hand.length > 0) cards.push(...hand.splice(randomInt(state.rng, hand.length), 1));
        if (cards.length === 0) return;
        for (const card of cards) this.discard(card);
        this.events.push({ type: "cardsDiscarded", player: enemy, cards });
        return;
      }
      case "makeResource": {
        const card = this.make(effect.card, player);
        state.players[player].resources.push({ card, tapped: true });
        this.events.push({ type: "resourceMade", player, card });
        return;
      }
    }
  }

  /** Damage that isn't an attack: reductions count, but nobody can respond. */
  private blast(creature: Creature, damage: Damage): void {
    this.lose(creatureRef(creature), damageAfter([damage], defencesAt(this.state, creature)), damage.amount, "blast");
  }

  private kingAttack(action: Use<"kingAttack">): void {
    const target = kingTargets(this.state, this.player).find((creature) => creature.card.id === action.target)
      ?? refuse("Your king can only attack enemies next to it");
    if (action.pay.length === 0) refuse("Choose resources for the attack");
    const cards = this.untapped(action.pay);
    const amounts = cards.map((resource) => kingDamageFrom(resourceCard(resource), action.damageType));
    if (amounts.includes(0)) refuse("All resources for a king's attack must give the same type");
    this.tap(cards);
    this.declareAttack(kingAttack(this.player, action.damageType, cards, target));
  }

  // Attacks

  private declareAttack(attack: Attack): void {
    this.events.push({
      type: "attacked", player: this.player, source: attack.source, ability: attack.ability, targets: attack.targets,
    });
    if (attack.source.kind === "creature") {
      const attacker = findCreature(this.state, attack.source.id)!;
      const { missChance } = attacker;
      attacker.missChance = 0;
      if (missChance > 0 && nextRandom(this.state.rng) < missChance) {
        this.events.push({ type: "missed", creature: attacker.card.id });
        this.selfEffects(attack, true);
        return;
      }
    }
    this.askForResponse(opponentOf(attack.attacker), attack, 0);
  }

  /** Waits for the next player who can respond, or lands the attack once both have passed in a row. */
  private askForResponse(player: PlayerId, attack: Attack, passes: number): void {
    for (; passes < 2; passes++, player = opponentOf(player)) {
      if (attack.damage.length > 0 && responsesTo(this.state, player, attack).length > 0) {
        this.state.pending = { type: "attack", player, attack, passes };
        return;
      }
    }
    this.state.pending = null;
    this.land(attack);
  }

  private answerAttack(action: Action, attack: Attack, passes: number): void {
    const other = opponentOf(this.player);
    if (action.type === "pass") return this.askForResponse(other, attack, passes + 1);
    if (action.type !== "respond") refuse("Play an instant or pass");

    const [instance, card] = this.inHand(action.card, "instant");
    if (card.timing === "ownTurn" && this.state.active !== this.player) refuse("That card is only for your own turn");
    const { protect } = action;
    if (card.use.op === "boost") {
      if (attack.attacker !== this.player) refuse("You can only strengthen your own attack");
      if (protect) refuse("That card doesn't protect anything");
      attack.damage.push(card.use.damage);
    } else {
      if (!protect || !attack.targets.some((target) => sameTarget(target, protect))) refuse("Choose a target to protect");
      if (this.ownerOf(protect) !== this.player) refuse("You can only protect your own side");
      attack.shields.push({ target: protect, options: card.use.options });
    }
    this.pay(card.cost, action.pay);
    this.removeFromHand(instance);
    this.discard(instance);
    this.events.push({ type: "instantPlayed", player: this.player, card: instance, ...(protect ? { protect } : {}) });
    for (const effect of card.then ?? []) this.auto(effect, this.player, null);
    this.askForResponse(other, attack, 0);
  }

  private land(attack: Attack): void {
    for (const target of attack.targets) {
      let amount = 0;
      if (attack.damage.length > 0) {
        amount = damageTo(this.state, attack, target);
        this.lose(target, amount, total(damageBefore(this.state, attack, target)), "attack");
      }
      for (const effect of attack.effects) this.harmfulEffect(effect, target, amount, attack);
    }
    this.thorns(attack);
    this.selfEffects(attack, false);
  }

  /** Creatures with thorns hurt an enemy creature that attacked them from close by. */
  private thorns({ source, targets, attacker }: Attack): void {
    if (source.kind === "king") return;
    const user = findCreature(this.state, source.id)!;
    for (const target of targets) {
      const hit = target.kind === "creature" ? findCreature(this.state, target.id)! : null;
      if (!hit || hit.card.owner === attacker || user.hp === 0 || distance(hit.space, user.space) > 1) continue;
      const amount = thornsOf(hit);
      if (amount > 0) this.lose(source, amount, amount, "thorns");
    }
  }

  private tapCreature(creature: Creature): void {
    if (creature.tapped) return;
    creature.tapped = true;
    this.events.push({ type: "creatureTapped", creature: creature.card.id });
  }

  private harmfulEffect(effect: AbilityEffect, target: TargetRef, damageDone: number, { attacker, targets }: Attack): void {
    if (effect.op === "chain") {
      const space = target.kind === "king" ? kingSpace(target.player) : findCreature(this.state, target.id)!.space;
      for (const creature of creaturesIn(this.state, opponentOf(attacker), null, "anywhere")) {
        const isTarget = targets.some((one) => sameTarget(one, creatureRef(creature)));
        if (!isTarget && distance(space, creature.space) <= 1) this.blast(creature, effect.damage);
      }
      return;
    }
    if (effect.op === "burn") return this.addStatus(target, { type: "burn", damage: effect.damage });
    // Kings only burn; nothing else affects them.
    if (target.kind === "king") return;
    const creature = findCreature(this.state, target.id)!;
    switch (effect.op) {
      case "killTarget":
        return this.lose(target, creature.hp, creature.hp, "attack");
      case "infect":
        if (damageDone > 0) this.addStatus(target, { type: "infect", damage: effect.damage });
        return;
      case "blind":
        creature.missChance = effect.missChance;
        this.events.push({ type: "blinded", creature: target.id });
        return;
      case "tapTarget":
        return this.tapCreature(creature);
    }
  }

  private addStatus(target: TargetRef, status: Status): void {
    const statuses = target.kind === "king" ? this.state.players[target.player].kingStatuses : findCreature(this.state, target.id)!.statuses;
    statuses.push(status);
    this.events.push({ type: "statusAdded", target, status: status.type });
  }

  /** What an attack does to its user. Costs to the user apply even when it misses. */
  private selfEffects(attack: Attack, missed: boolean): void {
    if (attack.source.kind !== "creature") return;
    const user = findCreature(this.state, attack.source.id)!;
    for (const effect of attack.effects) {
      if (effect.op === "healSelf" && !missed && user.hp > 0) this.heal(user, effect.amount);
      if (isAuto(effect) && !missed) this.auto(effect, attack.attacker, user);
      if (effect.op === "damageSelf") this.lose(attack.source, effect.amount, effect.amount, "cost");
      if (effect.op === "killSelf" && user.hp > 0) this.lose(attack.source, user.hp, user.hp, "cost");
    }
  }

  // HP

  private lose(target: TargetRef, amount: number, before: number, cause: (GameEvent & { type: "damaged" })["cause"]): void {
    let hp: number;
    if (target.kind === "king") {
      const king = this.state.players[target.player];
      hp = king.kingHp = Math.max(0, king.kingHp - amount);
    } else {
      const creature = findCreature(this.state, target.id)!;
      hp = creature.hp = Math.max(0, creature.hp - amount);
    }
    this.events.push({ type: "damaged", target, amount, blocked: before - amount, hp, cause });
  }

  private heal(creature: Creature, upTo: number): void {
    const amount = Math.min(upTo, maxHpOf(creature) - creature.hp);
    if (amount <= 0) return;
    creature.hp += amount;
    this.events.push({ type: "healed", creature: creature.card.id, amount, hp: creature.hp });
  }

  // Cards and resources

  private inHand<K extends CardKind>(id: number, kind: K): [CardInstance, Card & { kind: K }] {
    const instance = this.me.hand.find((card) => card.id === id) ?? refuse("That card isn't in your hand");
    const card = getCard(instance.cardId);
    if (card.kind !== kind) refuse(`That card isn't a${kind === "resource" || kind === "creature" ? "" : "n"} ${kind}`);
    return [instance, card as Card & { kind: K }];
  }

  private removeFromHand(card: CardInstance): void {
    this.me.hand.splice(this.me.hand.indexOf(card), 1);
  }

  private discard(card: CardInstance): void {
    this.state.players[card.owner].discardedThisRound.push(card);
  }

  private ownerOf(target: TargetRef): PlayerId {
    return target.kind === "king" ? target.player : findCreature(this.state, target.id)!.card.owner;
  }

  private draw(): void {
    this.drawCards(drawCount(this.me));
    this.me.hasDrawn = true;
    this.state.firstToDraw ??= this.player;
  }

  private drawCards(count: number, player = this.player): void {
    const cards = this.takeFromDeck(count, player);
    this.state.players[player].hand.push(...cards);
    this.events.push({ type: "cardsDrawn", player, cards });
  }

  /** Takes cards off the deck, reshuffling the discards when it runs out. */
  private takeFromDeck(count: number, player = this.player): CardInstance[] {
    const owner = this.state.players[player];
    const taken: CardInstance[] = [];
    while (taken.length < count && canDraw(owner)) {
      if (owner.deck.length === 0) {
        owner.deck = owner.discard.splice(0);
        shuffle(this.state.rng, owner.deck);
        this.events.push({ type: "deckReshuffled", player });
      }
      taken.push(owner.deck.pop()!);
    }
    return taken;
  }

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

  // Deaths

  /** Deals with everything at 0 HP. False if the game ended or a player has to choose first. */
  private settleDeaths(during: "turn" | "roundEnd"): boolean {
    const { state } = this;
    const { A, B } = state.players;
    const isOver = A.kingHp === 0 || B.kingHp === 0;
    // One at a time, because a last wish can kill others or summon.
    for (let creature; (creature = state.creatures.find(({ hp }) => hp === 0)); ) {
      const { raise } = creatureCard(creature).traits;
      const player = creature.card.owner;
      const open = state.players[player].resources.filter(({ tapped }) => !tapped);
      if (raise && !isOver && suggestPayment(raise.cost, open)) {
        state.pending = { type: "raise", player, creature: creature.card.id, during };
        return false;
      }
      this.bury(creature, !isOver);
    }
    if (isOver) this.endGame(A.kingHp > 0 ? "A" : B.kingHp > 0 ? "B" : "draw");
    return !isOver;
  }

  private bury(creature: Creature, hasWish = true): void {
    const { card, space, enchantments } = creature;
    this.state.creatures.splice(this.state.creatures.indexOf(creature), 1);
    // Summoned creatures aren't cards, so they are simply gone.
    for (const lost of [card, ...enchantments]) if (!isToken(lost.cardId)) this.discard(lost);
    this.events.push({ type: "creatureDied", card, space, enchantments });
    if (hasWish) this.trigger(creature, "lastWish", traitsOf(creature).flatMap(({ lastWish }) => lastWish ?? []));
  }

  private answerRaise(action: Action, id: number, during: "turn" | "roundEnd"): void {
    const creature = findCreature(this.state, id)!;
    if (action.type === "raise") {
      const raise = creatureCard(creature).traits.raise!;
      this.pay(raise.cost, action.pay);
      Object.assign(creature, { hp: raise.hp, statuses: [], missChance: 0, charge: 0 });
      this.events.push({ type: "creatureRaised", creature: id, hp: raise.hp });
    } else if (action.type === "pass") this.bury(creature);
    else refuse("Pay to bring the creature back, or pass");

    this.state.pending = null;
    if (during === "turn") this.finishTurn();
    else this.finishRound();
  }

  // Turns and rounds

  private finishTurn(): void {
    if (!this.settleDeaths("turn")) return;
    const { state } = this;
    if (state.players.A.hasDrawn && state.players.B.hasDrawn) {
      this.statusDamage();
      return this.finishRound();
    }
    const other = opponentOf(state.active);
    if (!state.players[other].hasDrawn) state.active = other;
  }

  /** Burns, which then end, followed by infections, which don't. */
  private statusDamage(): void {
    for (const type of ["burn", "infect"] as const) {
      for (const creature of this.state.creatures) {
        for (const status of creature.statuses.filter((one) => one.type === type)) {
          if (creature.hp === 0) break;
          this.lose(creatureRef(creature), damageAfter([status.damage], defencesAt(this.state, creature)), status.damage.amount, type);
        }
      }
    }
    for (const creature of this.state.creatures) creature.statuses = creature.statuses.filter(({ type }) => type !== "burn");
    for (const player of ["A", "B"] as const) {
      for (const { damage, type } of this.state.players[player].kingStatuses.splice(0)) {
        this.lose({ kind: "king", player }, damage.amount, damage.amount, type);
      }
    }
  }

  private finishRound(): void {
    if (!this.settleDeaths("roundEnd")) return;
    const { state } = this;
    for (const creature of state.creatures) this.heal(creature, regrowOf(creature));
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
    for (const creature of [...state.creatures]) {
      this.trigger(creature, "everyRound", traitsOf(creature).flatMap(({ everyRound }) => everyRound ?? []));
    }
  }

  private endGame(winner: PlayerId | "draw"): void {
    const { pending } = this.state;
    if (pending?.type === "salvage") this.state.players[pending.player].deck.push(...pending.cards);
    this.state.pending = null;
    this.state.winner = winner;
    this.events.push({ type: "gameOver", winner });
  }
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
