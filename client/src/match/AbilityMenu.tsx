import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import type { Ability } from "@kingsbridge/shared";
import { AbilityLine } from "./SmallCard.tsx";
import type { AbilityOption } from "./selection.ts";

interface Props {
  name: string;
  /** The creature it belongs to. */
  creature: number;
  options: readonly AbilityOption[];
  jump?: Ability;
  onChoose: (index: number) => void;
  /** More buttons. */
  children?: ComponentChildren;
}

const MARGIN = 4;

/** The abilities of the selected creature, next to it, and not on top of the spaces it can move to. */
export function AbilityMenu({ name, creature, options, jump, onChoose, children }: Props) {
  const menu = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const move = () => place(menu.current!, creature);
    move();
    window.addEventListener("resize", move);
    return () => window.removeEventListener("resize", move);
  });
  return (
    <div class="ability-menu" role="group" aria-label={`Abilities of ${name}`} ref={menu}>
      {options.map(({ index, ability, usable }) => (
        <button key={index} data-ability={index} disabled={!usable}
          title={usable ? "" : "Nothing in reach to use it on, or not enough resources"} onClick={() => onChoose(index)}>
          <span>{ability.name}</span>
          <AbilityLine ability={ability} />
        </button>
      ))}
      {jump && <p>{jump.name} <AbilityLine ability={jump} />: click a yellow space</p>}
      <div class="more">{children}</div>
    </div>
  );
}

function place(menu: HTMLElement, creature: number): void {
  const tile = document.querySelector(`[data-creature="${creature}"]`)?.getBoundingClientRect();
  if (!tile) return;
  const { offsetWidth: width, offsetHeight: height } = menu;
  const x = tile.left + (tile.width - width) / 2;
  const y = tile.top + (tile.height - height) / 2;
  const spots: [number, number][] = [
    [tile.right + 10, y], [tile.left - width - 10, y], [x, tile.top - height - 10], [x, tile.bottom + 10],
  ];
  // On a phone there may be no room on the board, but the choices beside or below it are free now.
  const controls = document.querySelector(".controls")?.getBoundingClientRect();
  if (controls) spots.push([controls.left, controls.top], [controls.left, controls.bottom - height]);
  const taken = [tile, ...[...document.querySelectorAll(".slot:not(:disabled)")].map((slot) => slot.getBoundingClientRect())];
  const placed = spots.map(([left, top]) => {
    left = Math.max(MARGIN, Math.min(left, innerWidth - width - MARGIN));
    top = Math.max(MARGIN, Math.min(top, innerHeight - height - MARGIN));
    const covered = taken.reduce((sum, box) =>
      sum + Math.max(0, Math.min(left + width, box.right) - Math.max(left, box.left)) * Math.max(0, Math.min(top + height, box.bottom) - Math.max(top, box.top)), 0);
    return { left, top, covered };
  });
  const best = placed.reduce((a, b) => (b.covered < a.covered ? b : a));
  menu.style.left = `${best.left}px`;
  menu.style.top = `${best.top}px`;
}
