import type { Attack, PlayerId, PlayerView, Space, TargetRef } from "@kingsbridge/shared";
import { place } from "./places.ts";

/** Lines from the attacker to its targets, while the players may answer with instants. */
export function AttackLines({ view, attack, bottom }: { view: PlayerView; attack: Attack; bottom: PlayerId }) {
  const at = (ref: TargetRef) => {
    const space: Space = ref.kind === "king" ? (ref.player === "A" ? "KA" : "KB") : view.creatures.find(({ card }) => card.id === ref.id)!.space;
    return place(space, bottom);
  };
  const [x1, y1] = at(attack.source);
  return (
    <svg class="attack-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {attack.targets.map((target, i) => {
        const [x2, y2] = at(target);
        // Only the middle, so that both cards can still be read.
        const on = (from: number, to: number, part: number) => from + (to - from) * part;
        return <line key={i} x1={on(x1, x2, 0.33)} y1={on(y1, y2, 0.33)} x2={on(x1, x2, 0.62)} y2={on(y1, y2, 0.62)} />;
      })}
    </svg>
  );
}
