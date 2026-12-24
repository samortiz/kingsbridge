import {
  creatureCard, defencesOf, describeAbility, describeCard, getCard, type Ability, type AbilityEffect, type Card, type Creature, type Damage, type Defence, type Pip,
  type Status, type Target,
} from "@kingsbridge/shared";

// Rules as symbols, for where there is no room for sentences. Each symbol belongs to one line of the rules text,
// which is its label, so the same card says the same thing in both ways.

export type Icon =
  | "haste" | "shield" | "heart" | "steps" | "share" | "range" | "noRange" | "versus" | "king" | "noKing" | "burst" | "skull"
  | "bolt" | "tap" | "untap" | "blind" | "roundEnd" | "star" | "take" | "jump" | "friend" | "card" | "look" | "swap" | "destroy" | "rise";

export type Piece = string | { icon: Icon } | { pip: Pip };

export interface Mark {
  label: string;
  pieces: readonly Piece[];
}

const icon = (name: Icon): Piece => ({ icon: name });
const pip = (type: Damage["type"] | Pip): Piece => ({ pip: type === "untyped" ? "any" : type });
const damage = ({ amount, type }: Damage, sign = ""): Piece[] => [`${sign}${amount}`, pip(type)];
const less = ({ amount, type }: Defence): Piece[] => [`-${amount}`, pip(type)];

function targetPieces(target: Target): Piece[] | null {
  switch (target.who) {
    case "enemy": {
      const king = target.king === false ? [icon("noKing")] : target.king === "adjacent" ? [icon("king"), "1"] : [];
      if (target.range === "anywhere") return [icon("range"), "∞", ...king];
      if (target.range > 1) return [icon("range"), `${target.range}`, ...king];
      return target.king === true ? null : king;
    }
    case "area":
      return target.king ? [icon("burst"), icon("king")] : [icon("burst")];
    case "friend":
      return [icon("friend"), ...(target.type ? [pip(target.type)] : []), ...(target.range === "anywhere" ? [icon("range"), "∞"] : [])];
    case "enchanted":
      return [icon("range"), target.range === "anywhere" ? "∞" : `${target.range}`];
    case "self":
    case "space":
      return null;
  }
}

function effectPieces(effect: AbilityEffect): Piece[] {
  switch (effect.op) {
    case "heal":
    case "healSelf":
      return [`+${effect.amount}`, icon("heart")];
    case "damageSelf":
      return [`-${effect.amount}`, icon("heart")];
    case "killSelf":
      return ["-", icon("skull")];
    case "killTarget":
      return [icon("skull")];
    case "tapTarget":
      return [icon("tap")];
    case "blind":
      return [icon("blind"), `${effect.missChance * 100}%`];
    case "infect":
      return [icon("roundEnd"), ...damage(effect.damage), "∞"];
    case "burn":
      return [icon("roundEnd"), ...damage(effect.damage)];
    case "stealEnchantment":
      return [icon("star"), icon("take")];
    case "teleport":
      return [icon("jump")];
  }
}

const label = (lines: readonly string[], pieces: readonly (readonly Piece[])[]): Mark[] =>
  pieces.map((group, i) => ({ label: lines[i]!, pieces: group }));

/** What an ability does beyond its cost and damage, in the order of `describeAbility`. */
export function abilityMarks(ability: Ability): Mark[] {
  const where = targetPieces(ability.target);
  return label(describeAbility(ability), [
    ...(ability.costPerTargetHp ? [["/", `${ability.costPerTargetHp}`, icon("heart")]] : []),
    ...ability.effects.map(effectPieces),
    ...(where ? [where] : []),
    ...(ability.asMove ? [["+", icon("versus")]] : []),
  ]);
}

/** A card's rules apart from its cost, HP and abilities, in the order of `describeCard`. */
export function cardMarks(card: Card): Mark[] {
  const pieces: Piece[][] = [];
  switch (card.kind) {
    case "resource":
      if (card.gives.includes("none")) pieces.push([pip("any")]);
      break;
    case "instant":
      if (card.timing === "ownTurn") pieces.push([icon("king")]);
      pieces.push(card.use.op === "boost"
        ? damage(card.use.damage, "+")
        : [icon("shield"), ...card.use.options.flatMap((option, i) => [...(i > 0 ? ["/"] : []), ...less(option)])]);
      break;
    case "effect":
      switch (card.use.op) {
        case "untapCreature":
          pieces.push([icon("untap"), icon("friend")]);
          break;
        case "untapResources":
          pieces.push([icon("untap"), `${card.use.count}`, pip("any")]);
          break;
        case "draw":
          pieces.push([`+${card.use.count}`, icon("card")]);
          break;
        case "salvage":
          pieces.push([icon("look"), `${card.use.look}`, icon("card"), `+${card.use.keep}`]);
          break;
        case "swapResource":
          pieces.push([pip("any"), icon("swap"), pip("any")], [icon("tap")]);
          break;
        case "destroyResource":
          pieces.push([icon("destroy"), pip("any")]);
          break;
      }
      break;
    case "creature":
    case "enchantment":
      if (card.traits.defence) pieces.push([icon("shield"), ...card.traits.defence.flatMap(less)]);
      if (card.traits.moves) pieces.push([icon("steps"), `${card.traits.moves}`]);
      if (card.kind === "enchantment") {
        const { maxHp, attackBonus } = card.traits;
        if (maxHp) pieces.push([`+${maxHp}`, icon("heart")]);
        if (attackBonus) pieces.push([...attackBonus.cost.pips.map(pip), ":", ...damage(attackBonus.damage, "+")]);
      } else {
        const { bonus, sharesSpace, rangedImmune, raise, haste } = card.traits;
        if (bonus) pieces.push([...damage(bonus.damage, "+"), icon("versus"), pip(bonus.against)]);
        if (sharesSpace) pieces.push([icon("share")]);
        if (rangedImmune) pieces.push([icon("noRange")]);
        if (raise) pieces.push([...raise.cost.pips.map(pip), ":", icon("rise"), `${raise.hp}`, icon("heart")]);
        if (haste) pieces.push([icon("haste")]);
      }
      break;
  }
  return label(describeCard(card), pieces);
}

const hasIcon = ({ pieces }: Mark, ...names: Icon[]): boolean =>
  pieces.some((piece) => typeof piece === "object" && "icon" in piece && names.includes(piece.icon));

export const statusMark = ({ type, damage: hurt }: Status): Mark => ({
  label: `${type === "burn" ? "Burning" : "Infected"}: ${hurt.amount} ${hurt.type} damage at the end of ${type === "burn" ? "this" : "every"} round`,
  pieces: [icon("roundEnd"), ...damage(hurt, "-"), ...(type === "infect" ? ["∞"] : [])],
});

/** Everything that counts for a creature in play besides its abilities and HP, with its enchantments added up. */
export function creatureMarks(creature: Creature): Mark[] {
  const card = creatureCard(creature);
  const enchantments = creature.enchantments.map(({ cardId }) => getCard(cardId));
  const marks = creature.statuses.map(statusMark);
  if (creature.missChance > 0) {
    marks.push({ label: `Blinded: ${creature.missChance * 100}% chance to miss its next attack`, pieces: [icon("blind"), `${creature.missChance * 100}%`] });
  }

  const totals = new Map<Defence["type"], number>();
  for (const { type, amount } of defencesOf(creature)) totals.set(type, (totals.get(type) ?? 0) + amount);
  // Black last, as on the cards.
  const defence = [...totals].map(([type, amount]) => ({ type, amount })).sort((a, b) => Number(a.type === "any") - Number(b.type === "any"));
  if (defence.length > 0) {
    marks.push({ label: `Defence: ${defence.map(({ type, amount }) => `-${amount} ${type}`).join(" and ")}`, pieces: [icon("shield"), ...defence.flatMap(less)] });
  }

  // Haste only matters while a card is still in the hand. The others are added up here.
  const own = cardMarks(card).filter((mark) => !hasIcon(mark, "haste", "shield", "steps"));
  marks.push(...own.filter((mark) => hasIcon(mark, "versus")));
  for (const enchantment of enchantments) {
    if (enchantment.kind !== "enchantment" || !enchantment.traits.attackBonus) continue;
    marks.push(...cardMarks(enchantment).map(({ label, pieces }) => ({ label: `${enchantment.name}: ${label}`, pieces })));
  }
  const moves = Math.max(1, ...[card, ...enchantments].map((one) => ("traits" in one && one.traits.moves) || 1));
  if (moves > 1) marks.push({ label: `Can move ${moves} spaces`, pieces: [icon("steps"), `${moves}`] });
  marks.push(...own.filter((mark) => !hasIcon(mark, "versus")));
  return marks;
}

/** How many enchantments a creature has. */
export const enchantmentsMark = (creature: Creature): Mark[] => creature.enchantments.length === 0 ? [] : [{
  label: `Enchantments: ${creature.enchantments.map(({ cardId }) => getCard(cardId).name).join(", ")}`,
  pieces: [icon("star"), `${creature.enchantments.length}`],
}];
