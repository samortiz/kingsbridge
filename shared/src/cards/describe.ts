import { TOKENS } from "./tokens.ts";
import { RESOURCES } from "./resources.ts";
import { isAuto, type Ability, type AbilityEffect, type AutoEffect, type Card, type Damage, type Defence, type Range, type Target, type Traits } from "./types.ts";

// Rules text is written from the card data, so what a card says is always what it does.

const damageText = ({ amount, type }: Damage) => `${amount} ${type}`;

const defenceText = ({ amount, type }: Defence) => `-${amount} ${type === "any" ? "any" : type}`;

const near = (range: Range) => (range === "anywhere" ? "on the board" : `within ${range}`);

/** What happens by itself, as the rest of a sentence. */
function autoText(effect: AutoEffect): string {
  switch (effect.op) {
    case "summon": {
      const { name, hp } = TOKENS.find(({ id }) => id === effect.token)!;
      return `Summons ${effect.count === 1 ? `one ${name}` : `${effect.count} ${name}s`} (${hp} HP)`;
    }
    case "blast":
      return `${damageText(effect.damage)} damage to all enemy creatures ${near(effect.range)}`;
    case "strike":
      return `${effect.times > 1 ? `${effect.times} times ` : ""}${damageText(effect.damage)} damage to a random enemy creature`;
    case "tapEnemies":
      return `Taps all enemy creatures ${near(effect.range)}`;
    case "healAll":
      return `Heals all your creatures ${near(effect.range)} by ${effect.amount} HP`;
    case "healKing":
      return `Heals your king ${effect.amount} HP`;
    case "charge":
      return `+${effect.amount} damage on the next attack of all your creatures ${near(effect.range)}`;
    case "untapAll":
      return `Untaps all your creatures ${near(effect.range)}`;
    case "draw":
      return effect.count === 1 ? "Draw a card" : `Draw ${effect.count} cards`;
    case "discard":
      return `The opponent loses ${effect.count === 1 ? "a random card" : `${effect.count} random cards`} from the hand`;
    case "makeResource":
      return `Makes the resource ${RESOURCES.find(({ id }) => id === effect.card)!.name}, tapped`;
  }
}

const whenText = (when: string, effects: readonly AutoEffect[] = []) => effects.map((effect) => `${when}: ${autoText(effect)}`);

/** Properties that work the same on a creature and in an enchantment. */
function traitTexts({ thorns, regrow, aura, lastWish, everyRound }: Traits): string[] {
  const lines: string[] = [];
  if (thorns) lines.push(`Thorns: ${thorns} damage to enemies that attack it from within 1`);
  if (regrow) lines.push(`Heals ${regrow} HP at the end of every round`);
  if (aura?.damage) lines.push(`Your other creatures within 1 do +${aura.damage} damage`);
  if (aura?.defence) lines.push(`Your other creatures within 1 have defence ${defenceText(aura.defence)}`);
  lines.push(...whenText("When it dies", lastWish), ...whenText("Every round", everyRound));
  return lines;
}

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
      if (target.enemies) return `Hits all enemies ${near(target.range)}${target.king ? ", and the king" : ""}`;
      return `Hits all creatures ${near(target.range)}, yours too${target.king ? ", and kings" : ""}`;
    case "friend": {
      const whom = target.type ? `your ${target.type} creatures` : target.self ? "itself or your other creatures" : "your other creatures";
      return `For ${whom}, ${target.range === "anywhere" ? "anywhere on the board" : `within ${target.range}`}`;
    }
    case "enchanted":
      return `From any creature ${target.range === "anywhere" ? "on the board" : `within ${target.range}`}`;
    case "self":
    case "space":
    case "none":
      return null;
  }
}

function effectText(effect: AbilityEffect, target: Target): string {
  if (isAuto(effect)) return autoText(effect);
  switch (effect.op) {
    case "chain":
      return `Then ${damageText(effect.damage)} damage to other enemy creatures next to the target`;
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
      lines.push(...(card.then ?? []).map(autoText));
      break;
    case "effect":
      switch (card.use.op) {
        case "auto":
          lines.push(...card.use.effects.map(autoText));
          break;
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
      lines.push(...traitTexts(card.traits));
      if (card.kind === "enchantment") {
        const { maxHp, attackBonus } = card.traits;
        if (maxHp) lines.push(`+${maxHp} maximum and current HP`);
        if (attackBonus) lines.push(`+${damageText(attackBonus.damage)} damage, added to another attack`);
      } else {
        const { bonus, sharesSpace, rangedImmune, raise, haste, arrival } = card.traits;
        if (bonus) lines.push(`Bonus: +${damageText(bonus.damage)} against ${bonus.against} creatures`);
        if (sharesSpace) lines.push("Can share a space with another creature");
        if (rangedImmune) lines.push("Can't be hit by ranged attacks");
        if (raise) lines.push(`When killed, may return with ${raise.hp} HP`);
        lines.push(...whenText("When it enters", arrival));
        if (haste) lines.push("Haste: enters untapped");
      }
      break;
  }
  return lines;
}
