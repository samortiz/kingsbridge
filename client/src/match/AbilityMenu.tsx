import { useLayoutEffect, useRef } from "preact/hooks";
import { IconView } from "../components/Symbols.tsx";
import { NO_HOVER } from "../screen.ts";
import { AbilityLine } from "./SmallCard.tsx";
import type { AbilityOption } from "./selection.ts";

interface Props {
  name: string;
  /** The creature it belongs to. */
  creature: number;
  options: readonly AbilityOption[];
  onChoose: (index: number) => void;
  /** Only picks the ability, to click a space before using it. */
  onMoveFirst: (index: number) => void;
}

/** The abilities of the selected creature: buttons on its card, or a popup that touches the card when they don't fit. */
export function AbilityMenu({ name, creature, options, onChoose, onMoveFirst }: Props) {
  const menu = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const move = () => place(menu.current!, creature);
    move();
    window.addEventListener("resize", move);
    return () => window.removeEventListener("resize", move);
  });
  return (
    <div class="ability-menu" role="group" aria-label={`Abilities of ${name}`} ref={menu}>
      {options.map(({ index, ability, usable, moveFirst }) => (
        <div key={index} class="ability-row">
          <button data-ability={index} disabled={!usable}
            title={usable ? ability.name : `${ability.name}: nothing in reach to use it on, or not enough resources`} onClick={() => onChoose(index)}>
            <span class="label">{ability.name}</span>
            <AbilityLine ability={ability} />
          </button>
          {moveFirst && (
            <button data-move-first={index} title="Move first" aria-label={`Move first, then ${ability.name}`} onClick={() => onMoveFirst(index)}>
              <IconView icon="steps" /><span>Move first</span>
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

const MARGIN = 4;
/** How far the buttons may stick out below the card: about the gap between two rows of spaces. */
const OVERHANG = 20;

function place(menu: HTMLElement, creature: number): void {
  const tile = document.querySelector<HTMLElement>(`[data-creature="${creature}"]`);
  if (!tile) return;
  // Where the card will be, because it may still be sliding there.
  const space = tile.parentElement!.getBoundingClientRect();
  const card = new DOMRect(space.left + tile.offsetLeft, space.top + tile.offsetTop, tile.offsetWidth, tile.offsetHeight);
  const head = tile.querySelector<HTMLElement>(".head")!;
  const below = card.top + tile.clientTop + head.offsetTop + head.offsetHeight;
  const put = (left: number, top: number) => {
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  };

  // On the card, below its name and HP: with the names of the abilities, or else only their symbols.
  menu.style.setProperty("--row", matchMedia(NO_HOVER).matches ? "32px" : "26px");
  menu.style.width = `${tile.clientWidth}px`;
  menu.style.minHeight = `${card.bottom - tile.clientTop - below}px`;
  for (const fit of ["names", "symbols"]) {
    menu.dataset.fit = fit;
    const isWide = [...menu.querySelectorAll(fit === "names" ? "button, .label" : "button")].some((one) => one.scrollWidth > one.clientWidth + 1);
    if (!isWide && below + menu.offsetHeight <= Math.min(card.bottom + OVERHANG, innerHeight)) return put(card.left + tile.clientLeft, below);
  }

  // Or a popup on the card or against it, where it hides least of the other cards and of the spaces to move to.
  // Small cards have others close by, so there the popup has only symbols too.
  menu.dataset.fit = tile.offsetWidth < 125 ? "small-popup" : "popup";
  menu.style.width = menu.style.minHeight = "";
  const { offsetWidth: width, offsetHeight: height } = menu;
  const x = card.left + (card.width - width) / 2;
  const y = card.top + (card.height - height) / 2;
  const others = [...document.querySelectorAll(".slot:not(:disabled), .board .creature")].filter((one) => one !== tile)
    .map((one) => ({ box: one.getBoundingClientRect(), isSpace: one.matches(".slot") }));
  const spots = ([[x, below], [x, y], [x, card.bottom + 2], [x, card.top - height - 2], [card.right + 2, y], [card.left - width - 2, y]] as const).map(([left, top]) => {
    left = Math.max(MARGIN, Math.min(left, innerWidth - width - MARGIN));
    top = Math.max(MARGIN, Math.min(top, innerHeight - height - MARGIN));
    const hidden = others.reduce((sum, { box, isSpace }) => {
      const area = Math.max(0, Math.min(left + width, box.right) - Math.max(left, box.left)) * Math.max(0, Math.min(top + height, box.bottom) - Math.max(top, box.top));
      // Enough of a space has to stay visible to click it.
      return sum + area + (isSpace && area > 0.65 * box.width * box.height ? 1e6 : 0);
    }, 0);
    return { left, top, hidden };
  });
  const best = spots.reduce((a, b) => (b.hidden < a.hidden ? b : a));
  put(best.left, best.top);
}
