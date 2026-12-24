import type { Ability, AbilityEffect, Card, Damage, Defence, Target } from "./types.ts";

// Rules text is written from the card data, so what a card says is always what it does.

const damageText = ({ amount, type }: Damage) => `${amount} ${type}`;

const defenceText = ({ amount, type }: Defence) => `-${amount} ${type === "any" ? "any" : type}`;

function kingText(target: Target): string {
  if (target.who !== "enemy") return "";
  if (target.king === false) return ", not a king";
  return target.king === "adjacent" ? "; a king must be adjacent" : "";
}

function targetText(target: Target): string | null {
  switch (target.who) {
    case "enemy":
      if (target.range === "anywhere") return `Hits anywhere on the board${kingText(target)}`;
      if (target.range > 1) return `Range ${target.range}${kingText(target)}, blocked by creatures in between`;
      return target.king === true ? null : `Can't target a king`;
    case "area":
      return `Hits all creatures within ${target.range}, yours too${target.king ? ", and kings" : ""}`;
    case "friend": {
      const whom = target.type ? `your ${target.type} creatures` : target.self ? "itself or your other creatures" : "your other creatures";
      return `For ${whom}, ${target.range === "anywhere" ? "anywhere on the board" : `within ${target.range}`}`;
    }
    case "enchanted":
      return `From any creature ${target.range === "anywhere" ? "on the board" : `within ${target.range}`}`;
    case "self":
    case "space":
      return null;
  }
}

function effectText(effect: AbilityEffect, target: Target): string {
  switch (effect.op) {
    case "heal":
      return `Heals ${effect.amount} HP${target.who === "self" ? " on itself" : ""}`;
    case "healSelf":
      return `Heals itself ${effect.amount} HP`;
    case "damageSelf":
      return `Costs itself ${effect.amount} HP`;
    case "killSelf":
      return "Dies after use";
    case "killTarget":
      return "Kills the target; can't be reduced";
    case "tapTarget":
      return "Taps the target";
    case "blind":
      return `Target has a ${effect.missChance * 100}% chance to miss its next attack`;
    case "infect":
      return `If it hurts, ${damageText(effect.damage)} damage at the end of every round`;
    case "burn":
      return `Then ${damageText(effect.damage)} damage at the end of the round`;
    case "stealEnchantment":
      return "Puts an enchantment into your hand";
    case "teleport":
      return "Moves to any free space";
  }
}

/** What an ability does beyond its cost and damage. */
export function describeAbility(ability: Ability): string[] {
  const lines = ability.effects.map((effect) => effectText(effect, ability.target));
  if (ability.costPerTargetHp) lines.unshift(`Pay once per ${ability.costPerTargetHp} HP left on the target, rounded up`);
  const where = targetText(ability.target);
  if (where) lines.push(where);
  if (ability.asMove) lines.push("Can be used with an attack");
  return lines;
}

/** A card's rules, apart from its cost, HP and abilities. */
export function describeCard(card: Card): string[] {
  const lines: string[] = [];
  switch (card.kind) {
    case "resource":
      if (card.gives.includes("none")) lines.push("Only pays black costs");
      break;
    case "instant":
      if (card.timing === "ownTurn") lines.push("Only on your turn");
      lines.push(
        card.use.op === "boost"
          ? `+${damageText(card.use.damage)} damage, added to an attack`
          : `${card.use.options.map(defenceText).join(" or ")} damage`,
      );
      break;
    case "effect":
      switch (card.use.op) {
        case "untapCreature":
          lines.push("Untap one creature");
          break;
        case "untapResources":
          lines.push(`Untap ${card.use.count} resource cards`);
          break;
        case "draw":
          lines.push(card.use.count === 1 ? "Draw a card" : `Draw ${card.use.count} cards`);
          break;
        case "salvage":
          lines.push(`Look at ${card.use.look} random cards from your deck and keep ${card.use.keep}`);
          break;
        case "swapResource":
          lines.push("Trade one of your resource cards for one the opponent has in play", "Both become tapped");
          break;
        case "destroyResource":
          lines.push("Permanently destroy one of the opponent's resource cards");
          break;
      }
      break;
    case "creature":
    case "enchantment":
      if (card.traits.defence) lines.push(`Defence: ${card.traits.defence.map(defenceText).join(" and ")}`);
      if (card.traits.moves) lines.push(`Can move ${card.traits.moves} spaces`);
      if (card.kind === "enchantment") {
        const { maxHp, attackBonus } = card.traits;
        if (maxHp) lines.push(`+${maxHp} maximum and current HP`);
        if (attackBonus) lines.push(`+${damageText(attackBonus.damage)} damage, added to another attack`);
      } else {
        const { bonus, sharesSpace, rangedImmune, raise, haste } = card.traits;
        if (bonus) lines.push(`Bonus: +${damageText(bonus.damage)} against ${bonus.against} creatures`);
        if (sharesSpace) lines.push("Can share a space with another creature");
        if (rangedImmune) lines.push("Can't be hit by ranged attacks");
        if (raise) lines.push(`When killed, may return with ${raise.hp} HP`);
        if (haste) lines.push("Haste: enters untapped");
      }
      break;
  }
  return lines;
}
