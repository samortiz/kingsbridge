import {
  creatureCard, getCard, LINES, maxHpOf, sameTarget, SPACES, typesOf,
  type Creature, type CreatureSpace, type PlayerId, type PlayerView, type Space, type TargetRef,
} from "@last-liege/shared";
import { PipIcon } from "../components/Symbols.tsx";
import type { Floating } from "./floating.ts";

/** Where each space is, in percent of the board, with player A at the bottom. */
const PLACES: Record<Space, readonly [number, number]> = {
  KB: [50, 7],
  T1: [18, 27], T2: [39.5, 27], T3: [60.5, 27], T4: [82, 27],
  M1: [7.5, 50], M2: [28.5, 50], M3: [50, 50], M4: [71.5, 50], M5: [92.5, 50],
  B1: [18, 73], B2: [39.5, 73], B3: [60.5, 73], B4: [82, 73],
  KA: [50, 93],
};

const place = (space: Space, bottom: PlayerId): readonly [number, number] => {
  const [x, y] = PLACES[space];
  return bottom === "A" ? [x, y] : [100 - x, 100 - y];
};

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

  return (
    <div class="board">
      <svg class="scenery" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path class="river" d="M0 60 C10 62 14 38 26 39 S38 62 50 61 S64 38 76 39 S90 62 100 60" />
        {LINES.map(([a, b]) => {
          const [x1, y1] = place(a, bottom);
          const [x2, y2] = place(b, bottom);
          return <line key={a + b} x1={x1} y1={y1} x2={x2} y2={y2} />;
        })}
      </svg>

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
                <span aria-hidden="true">♚</span> {names[player]}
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
      <span class="name">{card.name}</span>
      <span class="stats">
        {typesOf(card.cost).map((type) => <PipIcon key={type} type={type} />)}
        <strong>{creature.hp}</strong>/{maxHpOf(creature)}
      </span>
      {badges.length > 0 && <span class="badges">{badges.join(", ")}</span>}
      {children}
    </button>
  );
}
