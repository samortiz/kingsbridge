import {
  abilitiesOf, distance, drawCount, getCard, opponentOf, type Creature, type GameState, type PlayerId, type Space,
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
