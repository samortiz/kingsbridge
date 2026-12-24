import {
  abilitiesOf, canPayWith, costToUse, getCard, kingDamageFrom, resourceCard, sameTarget,
  type AbilityUse, type Action, type Cost, type CreatureSpace, type DamageType, type PlayerView, type ResourceInPlay,
  type TargetRef,
} from "@kingsbridge/shared";

// What the player has picked so far, and how that leads to one action.
// Everything offered comes from the list of legal actions, so the screen can't suggest something impossible.

export type Source = { kind: "hand"; id: number } | { kind: "creature"; id: number } | { kind: "king" };

export interface Selection {
  source: Source;
  /** Where a new creature enters, or where a creature moves first. */
  space?: CreatureSpace;
  ability?: number;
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

/** The spaces to light up. A jump costs extra. */
export function spacesFor(legal: readonly Action[], selection: Selection): Map<CreatureSpace, "enter" | "walk" | "jump"> {
  const spaces = new Map<CreatureSpace, "enter" | "walk" | "jump">();
  for (const action of from(legal, selection.source)) {
    if (action.type === "playCreature") spaces.set(action.space, "enter");
    if (action.type === "useCreature" && action.moveTo) spaces.set(action.moveTo, action.jump ? "jump" : "walk");
  }
  return spaces;
}

export interface AbilityOption {
  index: number;
  name: string;
  /** Usable from where the creature is, or will have moved to. */
  now: boolean;
  /** Usable after some other move. */
  elsewhere: boolean;
}

export function abilityOptions(view: PlayerView, legal: readonly Action[], selection: Selection): AbilityOption[] {
  if (selection.source.kind !== "creature") return [];
  const { id } = selection.source;
  const creature = view.creatures.find(({ card }) => card.id === id);
  if (!creature) return [];
  const actions = uses(legal, selection);
  return abilitiesOf(creature).flatMap((ability, index) => {
    if (ability.asMove) return [];
    const possible = actions.filter((action) => action.ability?.index === index);
    const now = possible.some((action) => action.moveTo === selection.space);
    return [{ index, name: ability.name, now, elsewhere: possible.length > 0 && !now }];
  });
}

/** What can be picked as a target with the choices made so far. */
export function targetsFor(view: PlayerView, legal: readonly Action[], selection: Selection): TargetRef[] {
  const { source } = selection;
  const targets: TargetRef[] = [];
  const add = (target: TargetRef) => {
    if (!targets.some((one) => sameTarget(one, target))) targets.push(target);
  };
  if (source.kind === "king") {
    for (const action of kingAttacks(legal)) add({ kind: "creature", id: action.target });
  } else if (source.kind === "creature") {
    for (const { moveTo, ability } of uses(legal, selection)) {
      if (ability?.target && ability.index === selection.ability && moveTo === selection.space) add(ability.target);
    }
  } else {
    for (const action of from(legal, source)) {
      if (action.type === "playEnchantment") add({ kind: "creature", id: action.creature });
      if (action.type === "playEffect" && effectOf(view, source.id) === "untapCreature") add({ kind: "creature", id: action.choose[0]! });
    }
  }
  return targets;
}

function effectOf(view: PlayerView, id: number): string | undefined {
  const instance = view.hand.find((card) => card.id === id);
  const card = instance && getCard(instance.cardId);
  return card?.kind === "effect" ? card.use.op : undefined;
}

/** Picks an ability, along with its target if there is only one. */
export function chooseAbility(view: PlayerView, legal: readonly Action[], selection: Selection, index: number): Selection {
  const next: Selection = { ...selection, ability: index, target: undefined, enchantment: undefined, withBonus: false, pay: undefined };
  const targets = targetsFor(view, legal, next);
  return targets.length === 1 ? { ...next, target: targets[0] } : next;
}

/** Picks a space. An ability and target stay picked if they still work from there. */
export function chooseSpace(view: PlayerView, legal: readonly Action[], selection: Selection, space?: CreatureSpace): Selection {
  const next: Selection = { ...selection, space, pay: undefined };
  if (next.ability === undefined) return next;
  if (!abilityOptions(view, legal, next).some(({ index, now }) => index === next.ability && now)) {
    return { ...next, ability: undefined, target: undefined, enchantment: undefined, withBonus: false };
  }
  const targets = targetsFor(view, legal, next);
  const kept = targets.find((target) => next.target && sameTarget(target, next.target));
  return { ...next, target: kept ?? (targets.length === 1 ? targets[0] : undefined) };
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

/** The attacks a king can make on the chosen target with one type, weakest first. */
export function kingAmounts(view: PlayerView, legal: readonly Action[], selection: Selection): { amount: number; pay: number[] }[] {
  return kingAttacks(legal, selection.target)
    .filter(({ damageType }) => damageType === selection.damageType)
    .map(({ damageType, pay }) => ({ amount: amountOf(view, damageType, pay), pay }));
}

/** Picks the king's target, starting with every resource of one type. */
export function chooseKingTarget(view: PlayerView, legal: readonly Action[], selection: Selection, target: TargetRef, type?: DamageType): Selection {
  const next: Selection = { ...selection, target };
  next.damageType = type ?? kingTypes(legal, next)[0];
  next.pay = kingAmounts(view, legal, next).at(-1)?.pay;
  return next;
}

// The result

/** The action these choices make, or null while something is still missing. */
export function actionFor(view: PlayerView, legal: readonly Action[], selection: Selection): Action | null {
  const { source, space, target } = selection;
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

/** Whether an attack's extra damage (Shock) can be added to the current choices. */
export const canAddBonus = (view: PlayerView, legal: readonly Action[], selection: Selection): boolean =>
  actionFor(view, legal, { ...selection, withBonus: true, pay: undefined }) !== null &&
  uses(legal, selection).some(({ ability }) => ability?.index === selection.ability && ability?.withBonus);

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
