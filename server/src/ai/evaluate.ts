import {
  abilitiesOf, creatureCard, distance, drawCount, getCard, isAuto, opponentOf, regrowOf, thornsOf,
  type AutoEffect, type Creature, type GameState, type PlayerId, type Space, type Traits,
} from "@kingsbridge/shared";

/** What things are worth, in points of about one HP on a creature. */
const WORTH = {
  /** Times the square root of the king's HP: every lost HP matters more than the one before. */
  king: 16,
  creature: 3,
  hp: 0.9,
  attack: 0.9,
  enchantment: 1.6,
  infected: -4,
  thorns: 0.7,
  regrow: 1.5,
  /** For each point that other creatures get from it. */
  aura: 1.2,
  charge: 0.8,
  defence: 2.5,
  /** For each extra space. */
  moves: 0.8,
  /** By distance to the enemy king. */
  near: [0, 5, 3, 1.5, 0.5, 0],
  resource: 3.2,
  spareResource: 1.4,
  card: 1.7,
  draw: 1.5,
  win: 10_000,
};
/** More resources than this are rarely all used. */
const USEFUL_RESOURCES = 7;

/** Roughly what an effect is worth when it happens. */
function autoWorth(effect: AutoEffect): number {
  switch (effect.op) {
    case "summon":
      return 4.5 * effect.count;
    case "blast":
      return effect.damage.amount * 1.2;
    case "strike":
      return effect.damage.amount * effect.times * 0.8;
    case "tapEnemies":
    case "untapAll":
      return 3;
    case "healAll":
    case "charge":
      return effect.amount * 1.5;
    case "healKing":
      return effect.amount * 1.8;
    case "draw":
    case "discard":
      return effect.count * WORTH.card;
    case "makeResource":
      return WORTH.resource;
  }
}
const sumWorth = (effects: readonly AutoEffect[] = []) => effects.reduce((sum, effect) => sum + autoWorth(effect), 0);

/** What a creature does without using it. */
function traitsWorth(creature: Creature): number {
  let worth = WORTH.thorns * thornsOf(creature) + WORTH.regrow * regrowOf(creature) + WORTH.charge * (creature.charge ?? 0);
  const all: Traits[] = [creatureCard(creature).traits, ...creature.enchantments.flatMap(({ cardId }) => {
    const card = getCard(cardId);
    return card.kind === "enchantment" ? [card.traits] : [];
  })];
  for (const { aura, lastWish, everyRound, defence, moves } of all) {
    // The first point of defence and typed ones aren't counted, because most enchantments have them.
    worth += WORTH.defence * (defence ?? []).reduce((sum, { type, amount }) => sum + (type === "any" ? amount - 1 : 0), 0);
    worth += WORTH.moves * ((moves ?? 1) - 1);
    worth += WORTH.aura * ((aura?.damage ?? 0) + (aura?.defence?.amount ?? 0));
    // A last wish is certain to come, but later. What happens every round happens more than once.
    worth += 0.6 * sumWorth(lastWish) + 1.3 * sumWorth(everyRound);
  }
  return worth;
}

/** What a creature could do instead of attacking. */
const skillOf = (creature: Creature): number =>
  Math.max(0, ...abilitiesOf(creature).map(({ effects }) => sumWorth(effects.filter(isAuto))));

const attackOf = (creature: Creature): number =>
  Math.max(0, ...abilitiesOf(creature).map(({ damage }) => damage.reduce((sum, { amount }) => sum + amount, 0)));

function creatureWorth(creature: Creature, enemyKing: Space): number {
  const infected = creature.statuses.reduce((sum, { type, damage }) => sum + (type === "infect" ? damage.amount : 0), 0);
  // Something that is about to die isn't worth much.
  const strength = Math.min(1, creature.hp / 4);
  return (
    (WORTH.creature + WORTH.attack * attackOf(creature) + (WORTH.near[distance(creature.space, enemyKing)] ?? 0)) * (0.4 + 0.6 * strength) +
    WORTH.hp * creature.hp +
    WORTH.enchantment * creature.enchantments.length +
    traitsWorth(creature) + 0.4 * skillOf(creature) +
    (infected > 0 ? WORTH.infected : 0) -
    2 * creature.missChance
  );
}

function sideWorth(state: GameState, player: PlayerId): number {
  const { kingHp, kingStatuses, resources, hand } = state.players[player];
  const enemyKing = player === "A" ? "KB" : "KA";
  const burning = kingStatuses.reduce((sum, { damage }) => sum + damage.amount, 0);
  const symbols = resources.reduce((sum, { card: { cardId } }) => {
    const card = getCard(cardId);
    return sum + (card.kind === "resource" && !card.choice ? 0.4 + 0.6 * card.gives.length : 1.2);
  }, 0);
  return (
    WORTH.king * Math.sqrt(Math.max(0, kingHp - burning)) +
    WORTH.resource * Math.min(symbols, USEFUL_RESOURCES) + WORTH.spareResource * Math.max(0, symbols - USEFUL_RESOURCES) +
    WORTH.card * hand.length +
    (state.players[player].hasDrawn ? 0 : WORTH.draw * drawCount(state.players[player])) +
    state.creatures.reduce((sum, creature) => sum + (creature.card.owner === player ? creatureWorth(creature, enemyKing) : 0), 0)
  );
}

/** How good a position is for a player: above zero is better than the opponent's. */
export function evaluate(state: GameState, player: PlayerId): number {
  if (state.winner) return state.winner === player ? WORTH.win : state.winner === "draw" ? 0 : -WORTH.win;
  return sideWorth(state, player) - sideWorth(state, opponentOf(player));
}
