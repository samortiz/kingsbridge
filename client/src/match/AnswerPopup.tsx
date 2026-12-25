import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import type { PlayerView } from "@kingsbridge/shared";

const MARGIN = 8;

/** A decision during someone's round, such as an instant: in the corner of the board above the player's own bar, or beside the board if that would cover a card. */
export function AnswerPopup({ view, children }: { view: PlayerView; children: ComponentChildren }) {
  const popup = useRef<HTMLElement>(null);
  // Not on every render: it would jump while the player points at cards.
  useLayoutEffect(() => {
    const move = () => place(popup.current!);
    move();
    const observer = new ResizeObserver(move);
    observer.observe(popup.current!);
    observer.observe(document.querySelector(".board")!);
    return () => {
      observer.disconnect();
      const detail = document.querySelector<HTMLElement>("aside .detail");
      if (detail) detail.style.maxHeight = "";
    };
  }, [view]);
  return <section class={`answer-popup player-${view.you}`} role="group" aria-label="Your answer" aria-live="polite" ref={popup}>{children}</section>;
}

function place(popup: HTMLElement): void {
  const board = document.querySelector(".board")!.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = popup;
  const top = Math.max(MARGIN, board.bottom - height - MARGIN);
  const left = board.right - width - MARGIN;
  // The spaces, because the creatures on them may still be sliding there.
  const coversCard = [...document.querySelectorAll(".space.occupied, .space.throne")].some((space) => {
    const box = space.getBoundingClientRect();
    return box.right > left && box.left < left + width && box.bottom > top && box.top < top + height;
  });
  popup.style.left = `${coversCard ? board.right + MARGIN : left}px`;
  popup.style.top = `${top}px`;
  // The card being read stays above it, and scrolls.
  const detail = document.querySelector<HTMLElement>("aside .detail")!;
  detail.style.maxHeight = coversCard ? `${top - detail.getBoundingClientRect().top - MARGIN}px` : "";
}
