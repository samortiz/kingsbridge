import { getCard } from "./cards/index.ts";
import type { CardInstance, PlayerId, PlayerView, TargetRef, VisibleEvent } from "./engine/index.ts";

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
        const cause = { attack: "", cost: " from its own ability", thorns: " from thorns", blast: "", burn: " from burning", infect: " from infection" }[event.cause];
        const blocked = event.blocked > 0 ? ` (${event.blocked} blocked)` : "";
        return [`${target(event.target)} takes ${event.amount} damage${cause}${blocked}`];
      }
      case "healed":
        return [`${creature(event.creature)} heals ${event.amount} HP`];
      case "kingHealed":
        return [`${names[event.player]}'s king heals ${event.amount} HP`];
      case "charged":
        return [`${creature(event.creature)} is charged: +${event.amount} damage`];
      case "creatureSummoned":
        creatures.set(event.card.id, event.card);
        return [`${nameOf(event.card)} appears on ${event.space} for ${names[event.player]}`];
      case "resourceMade":
        return [`${names[event.player]} makes the resource ${nameOf(event.card)}`];
      case "cardsDiscarded":
        return [`${names[event.player]} loses ${event.cards.map(nameOf).join(" and ")}`];
      case "triggered":
        return [`${names[event.card.owner]}'s ${nameOf(event.card)} ${{ arrival: "arrives with a surprise", lastWish: "leaves a surprise", everyRound: "gets to work" }[event.when]}`];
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
