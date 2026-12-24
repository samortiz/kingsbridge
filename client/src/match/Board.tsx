import {
  abilitiesOf, creatureCard, maxHpOf, sameTarget, SPACES, typesOf,
  type Creature, type CreatureSpace, type PlayerId, type PlayerView, type TargetRef,
} from "@kingsbridge/shared";
import { useLayoutEffect, useRef } from "preact/hooks";
import { Art } from "../components/Art.tsx";
import { creatureMarks, enchantmentsMark, statusMark, type Mark } from "../components/marks.ts";
import { IconView, MarkView, PipIcon } from "../components/Symbols.tsx";
import { AttackLines } from "./AttackLines.tsx";
import { useFit } from "./fit.ts";
import type { Floating } from "./floating.ts";
import { place } from "./places.ts";
import { Scenery } from "./Scenery.tsx";
import { AbilityLine } from "./SmallCard.tsx";

export interface BoardProps {
  view: PlayerView;
  names: Record<PlayerId, string>;
  bottom: PlayerId;
  spaces: Map<CreatureSpace, "enter" | "walk" | "jump">;
  /** The player has to pick one of the spaces now. */
  asking: boolean;
  targets: readonly TargetRef[];
  /** Targets that the creature has to move for. */
  far: readonly TargetRef[];
  /** Damage previews for the chosen action. */
  previews: readonly { target: TargetRef; amount: number }[];
  selected?: TargetRef;
  chosen: { space?: CreatureSpace; target?: TargetRef };
  usable: (ref: TargetRef) => boolean;
  floating: readonly Floating[];
  onSpace: (space: CreatureSpace) => void;
  onPiece: (ref: TargetRef) => void;
  /** The card the pointer is on, or null when it leaves. */
  onLook: (id: number | null) => void;
}

export function Board(props: BoardProps) {
  const { view, names, bottom, spaces, targets, previews, selected, chosen, floating } = props;
  const isTarget = (ref: TargetRef) => targets.some((target) => sameTarget(target, ref));
  const attack = view.pending?.type === "attack" ? view.pending.attack : null;
  const pieceState = (ref: TargetRef) => [
    attack && sameTarget(attack.source, ref) && "attacker",
    attack?.targets.some((target) => sameTarget(target, ref)) && "attacked",
    isTarget(ref) && "target",
    props.far.some((target) => sameTarget(target, ref)) && "far",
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
  useFit(board, ".creature", [view]);

  return (
    <div class={`board player-${view.toAct} ${attack ? "answering" : ""}`} ref={board}>
      <Scenery bottom={bottom} />
      {attack && <AttackLines view={view} attack={attack} bottom={bottom} />}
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
                <IconView icon="king" /> <span class="name">{names[player]}</span>
                <strong>{side.kingHp} HP</strong>
                {side.kingStatuses.map((status, i) => <MarkView key={i} mark={statusMark(status)} />)}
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
              class={`slot ${offer ?? ""} ${offer && props.asking ? "asked" : ""} ${chosen.space === space ? "chosen" : ""}`}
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
                  isOwn={creature.card.owner === bottom}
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
  /** Of the player at the bottom of the board. */
  isOwn: boolean;
  state: string;
  onClick: () => void;
  onLook: BoardProps["onLook"];
  children?: preact.ComponentChildren;
}

const TAPPED: Mark = { label: "Tapped", pieces: [{ icon: "tap" }] };

function CreatureTile({ creature, isOwn, state, onClick, onLook, children }: TileProps) {
  const card = creatureCard(creature);
  const abilities = abilitiesOf(creature);
  const marks = [...creatureMarks(creature), ...enchantmentsMark(creature)];
  return (
    <button
      class={`creature player-${creature.card.owner} ${isOwn ? "own" : "enemy"} ${creature.tapped ? "tapped" : ""} ${state}`}
      data-creature={creature.card.id}
      onClick={onClick}
      onPointerEnter={() => onLook(creature.card.id)}
      onPointerLeave={() => onLook(null)}
      onFocus={() => onLook(creature.card.id)}
    >
      <Art cardId={card.id} />
      <span class="head">
        <span class="name">{card.name}</span>
        <span class="stats">
          {creature.tapped && <MarkView mark={TAPPED} />}
          {typesOf(card.cost).map((type) => <PipIcon key={type} type={type} />)}
          <strong>{creature.hp}</strong><span class="max">/{maxHpOf(creature)}</span><IconView icon="heart" />
        </span>
      </span>
      <span class="uses">{abilities.map((ability, i) => <AbilityLine key={i} ability={ability} />)}</span>
      {marks.length > 0 && <span class="marks">{marks.map((mark, i) => <MarkView key={i} mark={mark} />)}</span>}
      {children}
    </button>
  );
}
