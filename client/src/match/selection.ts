import {
  abilitiesOf, canPayWith, costToUse, creatureCard, distance, getCard, kingDamageFrom, previewDamage, resourceCard, routes, sameTarget,
  type Ability, type AbilityUse, type Action, type Cost, type CreatureSpace, type Creature, type DamageType, type PlayerView, type ResourceInPlay,
  type TargetRef,
} from "@kingsbridge/shared";

// What the player has picked so far, and how that leads to one action.
// Everything offered comes from the list of legal actions, so the screen can't suggest something impossible.

export type Source = { kind: "hand"; id: number } | { kind: "creature"; id: number } | { kind: "king" };

export interface Selection {
  source: Source;
  /** Where a new creature enters, or where a creature moves first. */
  space?: CreatureSpace;
  /** The space came with the target, so another target may still bring another space. */
  auto?: boolean;
  /** The target can be attacked from several spaces, and the player still has to pick one. */
  asking?: boolean;
  ability?: number;
  /** The player asked to pick a space before the target. */
  moving?: boolean;
  target?: TargetRef;
  enchantment?: number;
  withBonus?: boolean;
  /** Resources or a creature picked for an effect card. */
  choose: number[];
  damageType?: DamageType;
  /** Resources to tap, once the player changes the suggested ones. */
  pay?: number[];
}

type UseCreature = Action & { type: "useCreature" };
type KingAttack = Action & { type: "kingAttack" };

export const select = (source: Source): Selection => ({ source, choose: [] });

/** The legal actions that start from this card, creature or king. */
function from(legal: readonly Action[], source: Source): Action[] {
  return legal.filter((action) => {
    if (source.kind === "king") return action.type === "kingAttack";
    if (source.kind === "creature") return action.type === "useCreature" && action.creature === source.id;
    return "card" in action && action.type !== "respond" && action.type !== "keep" && action.card === source.id;
  });
}

export const isUsable = (legal: readonly Action[], source: Source): boolean => from(legal, source).length > 0;

const uses = (legal: readonly Action[], selection: Selection): UseCreature[] =>
  from(legal, selection.source) as UseCreature[];

const kingAttacks = (legal: readonly Action[], target?: TargetRef): KingAttack[] =>
  (legal.filter((action) => action.type === "kingAttack") as KingAttack[]).filter(
    (action) => !target || (target.kind === "creature" && action.target === target.id),
  );

const creatureOf = (view: PlayerView, selection: Selection): Creature | undefined =>
  view.creatures.find(({ card }) => selection.source.kind === "creature" && card.id === selection.source.id);

/** The space the player picked, if any. */
const fixedSpace = (selection: Selection) => (selection.auto ? undefined : selection.space);

/** The ways to use the chosen ability: from the picked space, or else from every space the creature can reach. */
function abilityUses(legal: readonly Action[], selection: Selection, space = fixedSpace(selection)): UseCreature[] {
  if (selection.ability === undefined) return [];
  return uses(legal, selection).filter(({ ability, moveTo }) =>
    ability?.index === selection.ability && Boolean(ability?.withBonus) === Boolean(selection.withBonus) && (!space || moveTo === space));
}

/** The spaces to light up. A jump costs extra. With an ability chosen the target comes next, so there are none unless the player has to pick one or asked to. */
export function spacesFor(view: PlayerView, legal: readonly Action[], selection: Selection): Map<CreatureSpace, "enter" | "walk" | "jump"> {
  const spaces = new Map<CreatureSpace, "enter" | "walk" | "jump">();
  if (selection.ability !== undefined && !selection.asking && !selection.moving) return spaces;
  let actions = selection.ability === undefined ? from(legal, selection.source) : abilityUses(legal, { ...selection, space: undefined });
  if (selection.asking) actions = approaches(view, legal, selection, selection.target!);
  for (const action of actions) {
    if (action.type === "playCreature") spaces.set(action.space, "enter");
    if (action.type === "useCreature" && action.moveTo) spaces.set(action.moveTo, action.jump ? "jump" : "walk");
  }
  return spaces;
}

export interface AbilityOption {
  index: number;
  ability: Ability;
  /** Usable from where the creature is, or after moving. */
  usable: boolean;
  /** The creature could also go to a space of the player's choice first, which clicking a target doesn't offer. */
  moveFirst: boolean;
}

/** The abilities to choose from. Jumping isn't one: that is done by clicking a space. */
export function abilityOptions(view: PlayerView, legal: readonly Action[], selection: Selection): AbilityOption[] {
  const creature = creatureOf(view, selection);
  if (!creature) return [];
  const actions = uses(legal, selection);
  return abilitiesOf(creature).flatMap((ability, index) => {
    if (ability.asMove) return [];
    const own = actions.filter((action) => action.ability?.index === index);
    const moves = own.filter(({ moveTo }) => moveTo);
    const moveFirst = moves.length > 0 && (own.length > moves.length || (moves.some(({ jump }) => jump) && moves.some(({ jump }) => !jump)));
    return [{ index, ability, usable: own.length > 0, moveFirst }];
  });
}

/** The ability that was chosen. */
export function chosenAbility(view: PlayerView, selection: Selection): Ability | undefined {
  const creature = creatureOf(view, selection);
  return creature && selection.ability !== undefined ? abilitiesOf(creature)[selection.ability] : undefined;
}

/** What can be clicked to use an ability this way: its target, the user itself, or any enemy in the area. */
function aimsOf(view: PlayerView, action: UseCreature): TargetRef[] {
  if (action.ability?.target) return [action.ability.target];
  const hits = previewDamage(view, view.you, action, []).map(({ target }) => target);
  return hits.length > 0 ? hits.filter((target) => !isOwn(view, target)) : [{ kind: "creature", id: action.creature }];
}

const isOwn = (view: PlayerView, target: TargetRef): boolean =>
  (target.kind === "king" ? target.player : view.creatures.find(({ card }) => card.id === target.id)!.card.owner) === view.you;

/** What can be picked as a target with the choices made so far, including what a creature has to move for. */
export function targetsFor(view: PlayerView, legal: readonly Action[], selection: Selection): TargetRef[] {
  const { source } = selection;
  const targets: TargetRef[] = [];
  const add = (target: TargetRef) => {
    if (!targets.some((one) => sameTarget(one, target))) targets.push(target);
  };
  if (source.kind === "king") {
    for (const action of kingAttacks(legal)) add({ kind: "creature", id: action.target });
  } else if (source.kind === "creature") {
    for (const action of abilityUses(legal, selection)) aimsOf(view, action).forEach(add);
  } else {
    for (const action of from(legal, source)) {
      if (action.type === "playEnchantment") add({ kind: "creature", id: action.creature });
      if (action.type === "playEffect" && effectOf(view, source.id) === "untapCreature") add({ kind: "creature", id: action.choose[0]! });
    }
  }
  return targets;
}

/** The ways to reach a target by moving. Jumps, which cost extra, only count when walking isn't enough. */
function approaches(view: PlayerView, legal: readonly Action[], selection: Selection, target: TargetRef): UseCreature[] {
  const all = abilityUses(legal, selection).filter((action) => action.moveTo && aimsOf(view, action).some((one) => sameTarget(one, target)));
  const walks = all.filter(({ jump }) => !jump);
  return walks.length > 0 ? walks : all;
}

/** Picks a target the player clicked. If the creature has to move for it and could go to several spaces, the player is asked which. */
export function chooseTarget(view: PlayerView, legal: readonly Action[], selection: Selection, target: TargetRef): Selection {
  const aimed = aim(view, legal, selection, target);
  if (!aimed.auto || !aimed.space) return aimed;
  const spaces = new Set(approaches(view, legal, selection, target).map(({ moveTo }) => moveTo));
  return spaces.size > 1 ? { ...aimed, space: undefined, auto: false, target, asking: true } : aimed;
}

/**
 * Picks a target. If it is out of reach, the creature moves too: walking before a jump that costs extra,
 * as few steps as possible, and then to where the fewest enemies are next to it.
 */
export function aim(view: PlayerView, legal: readonly Action[], selection: Selection, target: TargetRef): Selection {
  const creature = creatureOf(view, selection);
  if (!creature) return { ...selection, target };
  const walks = routes(view, creature);
  const score = (action: UseCreature): number[] => {
    const space = action.moveTo ?? creature.space;
    const hits = action.ability!.target ? [] : previewDamage(view, view.you, action, []);
    const enemies = view.creatures.filter(({ card, space: other }) => card.owner !== view.you && distance(space, other) <= 1);
    return [
      action.jump ? 1 : 0,
      action.moveTo ? (walks.get(action.moveTo)?.length ?? 0) : 0,
      hits.reduce((sum, hit) => sum + (isOwn(view, hit.target) ? 1 : -1), 0),
      enemies.length,
    ];
  };
  const [best] = abilityUses(legal, selection)
    .filter((action) => aimsOf(view, action).some((one) => sameTarget(one, target)))
    .map((action) => ({ action, score: score(action) }))
    .sort((a, b) => a.score.map((value, i) => value - b.score[i]!).find((difference) => difference !== 0) ?? 0);
  if (!best) return selection;
  const { moveTo, ability } = best.action;
  return keepPayment(view, legal, selection, {
    ...selection, space: moveTo, auto: fixedSpace(selection) === undefined, target: ability!.target, enchantment: undefined, asking: false,
  });
}

function effectOf(view: PlayerView, id: number): string | undefined {
  const instance = view.hand.find((card) => card.id === id);
  const card = instance && getCard(instance.cardId);
  return card?.kind === "effect" ? card.use.op : undefined;
}

export const chooseAbility = (selection: Selection, index: number): Selection => ({ ...select(selection.source), ability: index });

/** Picks a space, or none. The target has to be picked again, unless the space was asked for because of it. */
export const chooseSpace = (view: PlayerView, legal: readonly Action[], selection: Selection, space?: CreatureSpace): Selection =>
  selection.asking && selection.target && space ? aim(view, legal, { ...selection, space, asking: false }, selection.target)
  : keepPayment(view, legal, selection, { ...selection, space, auto: false, asking: false, target: undefined, enchantment: undefined });

/** Resources that the player picked stay picked while the price is the same. */
function keepPayment(view: PlayerView, legal: readonly Action[], before: Selection, next: Selection): Selection {
  if (!before.pay) return next;
  const price = (selection: Selection) => {
    const action = draftFor(view, legal, selection);
    return action && costOf(view, action);
  };
  return price(before) === price(next) ? next : { ...next, pay: undefined };
}

/** How many resources an effect card needs picked from each side. */
export function resourcePicks(view: PlayerView, selection: Selection): { mine: number; theirs: number } {
  const none = { mine: 0, theirs: 0 };
  if (selection.source.kind !== "hand") return none;
  const { id } = selection.source;
  const card = getCard(view.hand.find((one) => one.id === id)?.cardId ?? "boost");
  if (card.kind !== "effect") return none;
  switch (card.use.op) {
    case "untapResources":
      return { mine: Math.min(card.use.count, view.me.resources.filter(({ tapped }) => tapped).length), theirs: 0 };
    case "swapResource":
      return { mine: 1, theirs: 1 };
    case "destroyResource":
      return { mine: 0, theirs: 1 };
    default:
      return none;
  }
}

const isIn = (resources: readonly ResourceInPlay[], id: number) => resources.some(({ card }) => card.id === id);

/** Whether clicking this resource picks it for the selected effect card. */
export function isPickable(view: PlayerView, selection: Selection, resource: ResourceInPlay): boolean {
  const picks = resourcePicks(view, selection);
  if (isIn(view.opponent.resources, resource.card.id)) return picks.theirs > 0;
  // Restore is the only one that picks several of your own, and it needs tapped ones.
  return picks.mine > 0 && (picks.theirs > 0 || resource.tapped);
}

export function pickResource(view: PlayerView, selection: Selection, id: number): Selection {
  if (selection.choose.includes(id)) return { ...selection, choose: selection.choose.filter((one) => one !== id) };
  const theirs = isIn(view.opponent.resources, id);
  const sameSide = selection.choose.filter((one) => isIn(view.opponent.resources, one) === theirs);
  const others = selection.choose.filter((one) => !sameSide.includes(one));
  const limit = resourcePicks(view, selection)[theirs ? "theirs" : "mine"];
  const side = [...sameSide, id].slice(-limit);
  // Swap wants your own first.
  return { ...selection, choose: theirs ? [...others, ...side] : [...side, ...others] };
}

// King's attack

export function kingTypes(legal: readonly Action[], selection: Selection): DamageType[] {
  return [...new Set(kingAttacks(legal, selection.target).map(({ damageType }) => damageType))];
}

const amountOf = (view: PlayerView, type: DamageType, pay: readonly number[]): number =>
  view.me.resources
    .filter(({ card }) => pay.includes(card.id))
    .reduce((sum, resource) => sum + kingDamageFrom(resourceCard(resource), type), 0);

/** The attacks a king can make with the chosen type, weakest first. They are the same for every target. */
export function kingAmounts(view: PlayerView, legal: readonly Action[], selection: Selection): { amount: number; pay: number[] }[] {
  const [first] = kingAttacks(legal);
  return kingAttacks(legal)
    .filter(({ damageType, target }) => damageType === selection.damageType && target === first!.target)
    .map(({ damageType, pay }) => ({ amount: amountOf(view, damageType, pay), pay }));
}

/** Starts the king's attack with every resource of one type: the one that does most damage, unless the player picks another. */
export function selectKing(view: PlayerView, legal: readonly Action[], type?: DamageType): Selection {
  const start = select({ kind: "king" });
  const options = (type ? [type] : kingTypes(legal, start)).map((damageType) => ({ damageType, most: kingAmounts(view, legal, { ...start, damageType }).at(-1) }));
  const best = options.reduce((a, b) => ((b.most?.amount ?? 0) > (a.most?.amount ?? 0) ? b : a));
  return { ...start, damageType: best.damageType, pay: best.most?.pay ?? [] };
}

/** Adds a resource to the king's attack or takes it out. One that doesn't give the chosen type starts again with its own type. */
export function toggleKingResource(legal: readonly Action[], selection: Selection, resource: ResourceInPlay): Selection {
  const { id } = resource.card;
  const pay = selection.pay ?? [];
  if (pay.includes(id)) return { ...selection, pay: pay.filter((one) => one !== id) };
  const gives = (type: DamageType) => kingDamageFrom(resourceCard(resource), type) > 0;
  if (gives(selection.damageType!)) return { ...selection, pay: [...pay, id] };
  const other = kingTypes(legal, selection).find(gives);
  return other ? { ...selection, damageType: other, pay: [id] } : selection;
}

// The result

/** The action these choices make, or null while something is still missing. */
export function actionFor(view: PlayerView, legal: readonly Action[], selection: Selection): Action | null {
  const { source, space, target } = selection;
  if (selection.asking) return null;
  let action: Action | undefined;
  if (source.kind === "king") {
    if (!target || target.kind !== "creature" || !selection.damageType || !selection.pay?.length) return null;
    return { type: "kingAttack", damageType: selection.damageType, target: target.id, pay: selection.pay };
  }
  if (source.kind === "creature") {
    if (selection.ability === undefined && !space) return null;
    action = uses(legal, selection).find(({ moveTo, ability }) => {
      if (moveTo !== space || ability?.index !== selection.ability) return false;
      if (!ability) return true;
      const targetFits = ability.target ? target !== undefined && sameTarget(ability.target, target) : true;
      const enchantmentFits = selection.enchantment === undefined || ability.enchantment === selection.enchantment;
      return targetFits && enchantmentFits && Boolean(ability.withBonus) === Boolean(selection.withBonus);
    });
  } else {
    action = from(legal, source).find((one) => {
      if (one.type === "playCreature") return one.space === space;
      if (one.type === "playEnchantment") return target?.kind === "creature" && one.creature === target.id;
      return true;
    });
    if (action?.type === "playEffect") {
      const picks = resourcePicks(view, selection);
      const choose = target?.kind === "creature" ? [target.id] : selection.choose;
      const needed = effectOf(view, source.id) === "untapCreature" ? 1 : picks.mine + picks.theirs;
      if (choose.length !== needed) return null;
      action = { ...action, choose };
    }
  }
  if (!action) return null;
  return selection.pay && "pay" in action ? { ...action, pay: selection.pay } : action;
}

/** The action so far, to show its price before everything has been chosen. Null when the price isn't known yet. */
export function draftFor(view: PlayerView, legal: readonly Action[], selection: Selection): Action | null {
  const action = actionFor(view, legal, selection);
  if (action) return action;
  if (selection.source.kind === "king") {
    const [first] = kingAttacks(legal);
    return first && selection.damageType ? { ...first, damageType: selection.damageType, pay: selection.pay ?? [] } : null;
  }
  if (chosenAbility(view, selection)?.costPerTargetHp) return null;
  // Marking resources for the price would look like picking them for the card.
  if (resourcePicks(view, selection).mine > 0) return null;
  const options = selection.source.kind === "hand" ? from(legal, selection.source) : abilityUses(legal, selection);
  const draft = options.find((one) => !("jump" in one)) ?? options[0];
  if (!draft) return null;
  return selection.pay && "pay" in draft ? { ...draft, pay: selection.pay } : draft;
}

/** The only thing to do with this card or creature, if there is no choice at all. A click on a card alone never moves anything, and the king always waits for a target. */
export function onlyAction(legal: readonly Action[], source: Source): Action | undefined {
  const actions = from(legal, source);
  const [only] = actions;
  if (!only || actions.length > 1 || only.type === "kingAttack" || only.type === "playCreature" || (only.type === "useCreature" && only.moveTo)) return undefined;
  return only;
}

/** Whether a complete choice waits for another click, because the player hasn't seen all there is to choose yet. */
export function needsConfirming(view: PlayerView, legal: readonly Action[], selection: Selection): boolean {
  const action = actionFor(view, legal, selection);
  if (action?.type !== "useCreature" || !action.ability) return false;
  const { target, enchantment } = action.ability;
  if (!target) return selection.withBonus === undefined && canAddBonus(legal, selection);
  // Several enchantments to choose from.
  return enchantment !== undefined && selection.enchantment === undefined
    && view.creatures.find(({ card }) => target.kind === "creature" && card.id === target.id)!.enchantments.length > 1;
}

/** Picks an ability, and its target too if there is only one and it is in reach. Without a target, it is used where the creature stands. */
export function quickAbility(view: PlayerView, legal: readonly Action[], selection: Selection, index: number): Selection {
  const next = chooseAbility(selection, index);
  if (canAddBonus(legal, next) || actionFor(view, legal, next)) return next;
  const [target, ...others] = targetsFor(view, legal, next);
  if (!target || others.length > 0) return next;
  const aimed = chooseTarget(view, legal, next, target);
  return aimed.space || aimed.asking ? next : aimed;
}

/** Whether an attack's extra damage (Shock) can be added to the chosen ability. */
export const canAddBonus = (legal: readonly Action[], selection: Selection): boolean =>
  abilityUses(legal, { ...selection, withBonus: true }).length > 0;

export function chooseBonus(view: PlayerView, legal: readonly Action[], selection: Selection, withBonus: boolean): Selection {
  const next: Selection = { ...selection, withBonus, pay: undefined };
  // A target that can't be paid for with the bonus has to be picked again.
  return actionFor(view, legal, next) ? next : { ...next, target: undefined, asking: false, space: fixedSpace(selection) };
}

/** The jump of a creature that has one, which is used by clicking a space. */
export function jumpFor(view: PlayerView, legal: readonly Action[], selection: Selection): Ability | undefined {
  const creature = creatureOf(view, selection);
  if (!creature || !uses(legal, selection).some(({ jump }) => jump)) return undefined;
  return creatureCard(creature).abilities.find(({ asMove }) => asMove);
}

/** The price of an action, or null when it is free or has no fixed price. */
export function costOf(view: PlayerView, action: Action): Cost | null {
  if (action.type === "useCreature") {
    const creature = view.creatures.find(({ card }) => card.id === action.creature)!;
    return costToUse(view, creature, Boolean(action.jump), action.ability as AbilityUse | undefined);
  }
  if (!("card" in action)) return null;
  const card = getCard(view.hand.find(({ id }) => id === action.card)!.cardId);
  return card.kind === "resource" ? null : card.cost;
}

/** Whether the chosen resources are right for the action. */
export function isPaid(view: PlayerView, action: Action): boolean {
  if (!("pay" in action)) return true;
  const cards = view.me.resources.filter(({ card, tapped }) => !tapped && action.pay.includes(card.id));
  if (cards.length !== action.pay.length) return false;
  if (action.type === "kingAttack") {
    return cards.length > 0 && cards.every((resource) => kingDamageFrom(resourceCard(resource), action.damageType) > 0);
  }
  return canPayWith(costOf(view, action)!, cards);
}
