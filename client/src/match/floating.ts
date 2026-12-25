import type { PlayerView, TargetRef, VisibleEvent } from "@kingsbridge/shared";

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
    if (event.type === "creatureSummoned") spaces.set(event.card.id, event.space);
    if (event.type === "kingHealed") {
      const target: TargetRef = { kind: "king", player: event.player };
      return [{ key: nextKey++, target, space: spaceOf(target), text: `+${event.amount}`, good: true }];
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
