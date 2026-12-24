import { getCard, type CardInstance, type PlayerId, type PlayerView, type TargetRef, type VisibleEvent } from "@last-liege/shared";

const nameOf = ({ cardId }: CardInstance) => getCard(cardId).name;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** Describes events as lines for the game log. `before` is the position they started from. */
export function logLines(events: readonly VisibleEvent[], before: PlayerView, names: Record<PlayerId, string>): string[] {
  const creatures = new Map(before.creatures.map(({ card }) => [card.id, card]));
  const creature = (id: number) => {
    const card = creatures.get(id);
    return card ? `${names[card.owner]}'s ${nameOf(card)}` : "A creature";
  };
  const target = (ref: TargetRef) => (ref.kind === "king" ? `${names[ref.player]}'s king` : creature(ref.id));

  return events.flatMap((event): string[] => {
    switch (event.type) {
      case "redealt":
        return [`${names[event.player]} deals a new hand`];
      case "resourcePlayed":
        return [`${names[event.player]} plays the resource ${nameOf(event.card)}`];
      case "creaturePlayed":
        creatures.set(event.card.id, event.card);
        return [`${names[event.player]} plays ${nameOf(event.card)} on ${event.space}`];
      case "enchantmentPlayed":
        return [`${names[event.player]} puts ${nameOf(event.card)} on ${creature(event.creature)}`];
      case "effectPlayed":
      case "instantPlayed": {
        const protect = event.type === "instantPlayed" && event.protect ? ` to protect ${target(event.protect)}` : "";
        return [`${names[event.player]} plays ${nameOf(event.card)}${protect}`];
      }
      case "creatureMoved":
        return [`${creature(event.creature)} ${event.jump ? "jumps" : "moves"} to ${event.path.at(-1)}`];
      case "attacked":
        return [`${target(event.source)} ${event.source.kind === "king" ? "attacks" : `uses ${event.ability} on`} ${event.targets.map(target).join(", ")}`];
      case "abilityUsed":
        return [`${creature(event.creature)} uses ${event.ability}`];
      case "missed":
        return [`${creature(event.creature)} is blinded and misses`];
      case "damaged": {
        const cause = { attack: "", cost: " from its own ability", burn: " from burning", infect: " from infection" }[event.cause];
        const blocked = event.blocked > 0 ? ` (${event.blocked} blocked)` : "";
        return [`${target(event.target)} takes ${event.amount} damage${cause}${blocked}`];
      }
      case "healed":
        return [`${creature(event.creature)} heals ${event.amount} HP`];
      case "creatureTapped":
        return [`${creature(event.creature)} is tapped`];
      case "creatureUntapped":
        return [`${creature(event.creature)} is untapped`];
      case "blinded":
        return [`${creature(event.creature)} is blinded`];
      case "statusAdded":
        return [`${target(event.target)} is ${event.status === "burn" ? "burning" : "infected"}`];
      case "creatureDied":
        return [`${names[event.card.owner]}'s ${nameOf(event.card)} dies`];
      case "creatureRaised":
        return [`${creature(event.creature)} returns with ${event.hp} HP`];
      case "enchantmentStolen":
        return [`${names[event.player]} takes ${nameOf(event.card)} from ${creature(event.creature)}`];
      case "resourcesUntapped":
        return [`${names[event.player]} untaps ${plural(event.cards.length, "resource")}`];
      case "resourcesSwapped":
        return [`${names[event.player]} swaps ${nameOf(event.gave)} for ${nameOf(event.got)}`];
      case "resourceDestroyed":
        return [`${names[event.player]}'s ${nameOf(event.card)} is destroyed`];
      case "cardsDrawn":
        return [`${names[event.player]} draws ${plural(event.count, "card")}`];
      case "cardsSeen":
        return [`${names[event.player]} looks at ${plural(event.count, "card")}`];
      case "cardsKept":
        return [`${names[event.player]} keeps ${plural(event.count, "card")}`];
      case "deckReshuffled":
        return [`${names[event.player]} reshuffles the discards`];
      case "roundStarted":
        return [`Round ${event.round}: ${names[event.first]} goes first`];
      case "gameOver":
        return [event.winner === "draw" ? "The game is a draw" : `${names[event.winner]} wins`];
      case "resourcesTapped":
        return [];
    }
  });
}

export interface Floating {
  /** Different every time, so that the same number twice in a row animates twice. */
  key: number;
  target: TargetRef;
  /** Where the target was, since it may have died or moved. */
  space: string;
  text: string;
  good: boolean;
}

let nextKey = 0;

/** The HP changes to show on the board for a moment. */
export function floatingNumbers(events: readonly VisibleEvent[], before: PlayerView): Floating[] {
  const spaces = new Map<number, string>(before.creatures.map(({ card, space }) => [card.id, space]));
  const spaceOf = (target: TargetRef) => (target.kind === "king" ? `K${target.player}` : (spaces.get(target.id) ?? ""));
  return events.flatMap((event): Floating[] => {
    if (event.type === "creatureMoved") spaces.set(event.creature, event.path.at(-1)!);
    if (event.type === "damaged") {
      const text = event.amount > 0 ? `-${event.amount}` : "blocked";
      return [{ key: nextKey++, target: event.target, space: spaceOf(event.target), text, good: event.amount === 0 }];
    }
    if (event.type === "healed") {
      const target: TargetRef = { kind: "creature", id: event.creature };
      return [{ key: nextKey++, target, space: spaceOf(target), text: `+${event.amount}`, good: true }];
    }
    if (event.type === "missed") {
      const target: TargetRef = { kind: "creature", id: event.creature };
      return [{ key: nextKey++, target, space: spaceOf(target), text: "missed", good: false }];
    }
    return [];
  });
}
