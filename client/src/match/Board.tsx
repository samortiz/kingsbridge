import {
  creatureCard, getCard, maxHpOf, sameTarget, SPACES, typesOf,
  type Creature, type CreatureSpace, type PlayerId, type PlayerView, type TargetRef,
} from "@kingsbridge/shared";
import { useLayoutEffect, useRef } from "preact/hooks";
import { Art } from "../components/Art.tsx";
import { PipIcon } from "../components/Symbols.tsx";
import type { Floating } from "./floating.ts";
import { place } from "./places.ts";
import { Scenery } from "./Scenery.tsx";

export interface BoardProps {
  view: PlayerView;
  names: Record<PlayerId, string>;
  bottom: PlayerId;
  spaces: Map<CreatureSpace, "enter" | "walk" | "jump">;
  targets: readonly TargetRef[];
  /** Damage previews for the chosen action. */
  previews: readonly { target: TargetRef; amount: number }[];
  selected?: TargetRef;
  chosen: { space?: CreatureSpace; target?: TargetRef };
  usable: (ref: TargetRef) => boolean;
  floating: readonly Floating[];
  onSpace: (space: CreatureSpace) => void;
  onPiece: (ref: TargetRef) => void;
  onLook: (creature: Creature | null) => void;
}

export function Board(props: BoardProps) {
  const { view, names, bottom, spaces, targets, previews, selected, chosen, floating } = props;
  const isTarget = (ref: TargetRef) => targets.some((target) => sameTarget(target, ref));
  const pieceState = (ref: TargetRef) => [
    isTarget(ref) && "target",
    chosen.target && sameTarget(chosen.target, ref) && "chosen",
    selected && sameTarget(selected, ref) && "selected",
    props.usable(ref) && "usable",
  ].filter(Boolean).join(" ");
  const preview = (ref: TargetRef) => {
    const hit = previews.find(({ target }) => sameTarget(target, ref));
    return hit && <span class="preview">-{hit.amount}</span>;
  };

  const board = useRef<HTMLDivElement>(null);
  useMotion(board, view, floating);

  return (
    <div class="board" ref={board}>
      <Scenery bottom={bottom} />
      {SPACES.map((space) => {
        const [left, top] = place(space, bottom);
        const style = { left: `${left}%`, top: `${top}%` };
        const numbers = floating.filter((one) => one.space === space);
        const floats = numbers.map(({ key, text, good }, i) => (
          <span key={key} class={good ? "float good" : "float"} style={{ animationDelay: `${i * 0.35}s` }}>{text}</span>
        ));

        if (space === "KA" || space === "KB") {
          const player = space === "KA" ? "A" : "B";
          const side = player === view.you ? view.me : view.opponent;
          const ref: TargetRef = { kind: "king", player };
          return (
            <div key={space} class="space throne" style={style}>
              <button class={`king player-${player} ${pieceState(ref)}`} data-king={player} onClick={() => props.onPiece(ref)}>
                <span aria-hidden="true">♚</span> <span class="name">{names[player]}</span>
                <strong>{side.kingHp} HP</strong>
                {side.kingStatuses.length > 0 && <small class="badge">Burning</small>}
              </button>
              {preview(ref)}
              {floats}
            </div>
          );
        }

        const here = view.creatures.filter((creature) => creature.space === space);
        const offer = spaces.get(space);
        return (
          <div key={space} class={`space ${here.length > 1 ? "shared" : ""} ${here.length > 0 ? "occupied" : ""}`} style={style}>
            <button
              class={`slot ${offer ?? ""} ${chosen.space === space ? "chosen" : ""}`}
              data-space={space}
              disabled={!offer}
              aria-label={offer ? `${offer === "enter" ? "Enter on" : offer === "jump" ? "Jump to" : "Move to"} ${space}` : space}
              onClick={() => props.onSpace(space)}
            >
              {offer === "jump" ? "Jump" : space}
            </button>
            {here.map((creature) => {
              const ref: TargetRef = { kind: "creature", id: creature.card.id };
              return (
                <CreatureTile
                  key={creature.card.id}
                  creature={creature}
                  state={pieceState(ref)}
                  onClick={() => props.onPiece(ref)}
                  onLook={props.onLook}
                >
                  {preview(ref)}
                </CreatureTile>
              );
            })}
            {floats}
          </div>
        );
      })}
    </div>
  );
}

/** Slides creatures that moved, lets new ones appear, and shakes whoever was hit. */
function useMotion(board: { current: HTMLDivElement | null }, view: PlayerView, floating: readonly Floating[]): void {
  const before = useRef<Map<string, readonly [number, number]> | null>(null);
  useLayoutEffect(() => {
    const quiet = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const now = new Map<string, readonly [number, number]>();
    for (const tile of board.current!.querySelectorAll<HTMLElement>("[data-creature]")) {
      const id = tile.dataset.creature!;
      const space = tile.parentElement!;
      // Positions on the board, which don't change when the tile itself is tilted or moving.
      const spot = [space.offsetLeft, space.offsetTop] as const;
      now.set(id, spot);
      const old = before.current?.get(id);
      if (quiet || !before.current) continue;
      if (!old) tile.animate([{ opacity: 0, scale: 0.4 }, {}], { duration: 260, easing: "ease-out" });
      else if (old[0] !== spot[0] || old[1] !== spot[1]) {
        tile.animate([{ translate: `${old[0] - spot[0]}px ${old[1] - spot[1]}px`, zIndex: 4 }, { translate: "0 0", zIndex: 4 }], { duration: 380, easing: "ease-in-out" });
      }
    }
    before.current = now;
  }, [view]);

  useLayoutEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const { target, text } of floating) {
      if (!text.startsWith("-")) continue;
      const selector = target.kind === "king" ? `[data-king="${target.player}"]` : `[data-creature="${target.id}"]`;
      board.current!.querySelector(selector)?.animate(
        [{ translate: "0" }, { translate: "-7px" }, { translate: "6px" }, { translate: "-3px" }, { translate: "0" }], { duration: 320, delay: 120 },
      );
    }
  }, [floating]);
}

interface TileProps {
  creature: Creature;
  state: string;
  onClick: () => void;
  onLook: BoardProps["onLook"];
  children?: preact.ComponentChildren;
}

function CreatureTile({ creature, state, onClick, onLook, children }: TileProps) {
  const card = creatureCard(creature);
  const badges = [
    creature.tapped && "Tapped",
    creature.missChance > 0 && "Blinded",
    creature.statuses.some(({ type }) => type === "burn") && "Burning",
    creature.statuses.some(({ type }) => type === "infect") && "Infected",
    ...creature.enchantments.map(({ cardId }) => getCard(cardId).name),
  ].filter(Boolean);
  return (
    <button
      class={`creature player-${creature.card.owner} ${creature.tapped ? "tapped" : ""} ${state}`}
      data-creature={creature.card.id}
      onClick={onClick}
      onPointerEnter={() => onLook(creature)}
      onFocus={() => onLook(creature)}
    >
      <Art cardId={card.id} />
      <span class="name">{card.name}</span>
      <span class="stats">
        {typesOf(card.cost).map((type) => <PipIcon key={type} type={type} />)}
        <strong>{creature.hp}</strong>/{maxHpOf(creature)}
      </span>
      {badges.length > 0 && <span class={`badges ${creature.tapped && badges.length === 1 ? "only-tapped" : ""}`}>{badges.join(", ")}</span>}
      {children}
    </button>
  );
}
