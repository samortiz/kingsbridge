import type { InstantCard } from "../cards/index.ts";
import { damageTo } from "./damage.ts";
import { findCreature, maxHpOf, sameTarget } from "./rules.ts";
import type { Attack, TargetRef } from "./types.ts";
import type { PlayerView } from "./view.ts";

/** What an attack will do to one of its targets. */
export interface Fate {
  target: TargetRef;
  isMine: boolean;
  /** When the attack lands, which is more than now if the instant heals. */
  hp: number;
  damage: number;
  left: number;
  dies: boolean;
}

/** How an attack ends for each target if nobody plays another instant, optionally after the player who is looking plays this one. */
export function forecast(view: PlayerView, attack: Attack, instant?: { card: InstantCard; protect?: TargetRef | undefined }): Fate[] {
  const use = instant?.card.use;
  const boosted = use?.op === "boost" ? { ...attack, damage: [...attack.damage, use.damage] } : attack;
  const healing = (instant?.card.then ?? []).reduce((sum, effect) => sum + (effect.op === "healAll" ? effect.amount : 0), 0);
  return attack.targets.map((target) => {
    const creature = target.kind === "creature" ? findCreature(view, target.id)! : null;
    const isMine = (target.kind === "king" ? target.player : creature!.card.owner) === view.you;
    const now = creature ? creature.hp : isMine ? view.me.kingHp : view.opponent.kingHp;
    const hp = creature && isMine && healing > 0 ? Math.max(now, Math.min(maxHpOf(creature), now + healing)) : now;
    const isProtected = use?.op === "shield" && instant?.protect && sameTarget(instant.protect, target);
    const damage = attack.damage.length > 0 ? damageTo(view, boosted, target, isProtected ? use.options : undefined) : 0;
    const isKilled = creature !== null && attack.effects.some(({ op }) => op === "killTarget");
    const left = isKilled ? 0 : Math.max(0, hp - damage);
    return { target, isMine, hp, damage, left, dies: left === 0 };
  });
}
