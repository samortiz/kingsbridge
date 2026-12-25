import type { ComponentChildren } from "preact";
import { damageTo, getCard, opponentOf, type Attack, type PlayerId, type PlayerView, type TargetRef } from "@kingsbridge/shared";
import { IconView } from "../components/Symbols.tsx";

type Names = Record<PlayerId, string>;

export function targetName(view: PlayerView, names: Names, ref: TargetRef): string {
  return ref.kind === "king" ? `${names[ref.player]}'s king` : getCard(view.creatures.find(({ card }) => card.id === ref.id)!.card.cardId).name;
}

/** "Fire Ball uses Bowl on Grunt (-4)" */
export function attackText(view: PlayerView, names: Names, attack: Attack): string {
  const targets = attack.targets.map((target) => `${targetName(view, names, target)} (-${damageTo(view, attack, target)})`).join(", ");
  return `${targetName(view, names, attack.source)} ${attack.source.kind === "king" ? "attacks" : `uses ${attack.ability} on`} ${targets}`;
}

/** Says in large letters who has to do something, and whether it is about an instant. */
export function TurnBanner({ view, names, clock }: { view: PlayerView; names: Names; clock?: ComponentChildren }) {
  const { toAct, pending, you } = view;
  const isMine = toAct === you;
  const isInstant = pending?.type === "attack";
  const attacked = isInstant && pending.attack.attacker !== toAct;
  const name = <strong>{names[toAct]}</strong>;

  let title;
  let more: string | null = null;
  if (isInstant) {
    title = !isMine ? <>{name} can play an instant</>
      : <strong>{attacked ? "You are attacked! Play an instant?" : "Add an instant to your attack?"}</strong>;
    // The box below it shows what the attack does to each target.
    const { attack } = pending;
    more = isMine ? `${targetName(view, names, attack.source)} ${attack.source.kind === "king" ? "attacks" : `uses ${attack.ability}`}` : attackText(view, names, attack);
  } else if (isMine) {
    title = <strong>{pending ? "Your choice" : "Your turn"}</strong>;
    if (pending?.type === "salvage") title = <strong>Keep one card</strong>;
    if (!pending && view.opponent.hasDrawn) more = `${names[opponentOf(you)]} has drawn, so you play on until you draw too.`;
  } else {
    title = pending ? <>{name} is choosing a card</> : <>{name}'s turn</>;
    if (pending?.type === "raise") title = <>{name} may bring a creature back</>;
    if (!pending && view.me.hasDrawn) more = "You have drawn, so you wait for the next round.";
  }

  return (
    <div class={`turn player-${toAct} ${isMine ? "mine" : "theirs"} ${isInstant ? "instant" : ""}`} data-turn={isMine ? "mine" : "theirs"}>
      <p class="title">
        {isInstant && <IconView icon="bolt" />}
        <span>{title}</span>
        {!isMine && <span class="dots" aria-hidden="true"><i /><i /><i /></span>}
        {clock}
      </p>
      {more && <p class="more">{more}</p>}
    </div>
  );
}
