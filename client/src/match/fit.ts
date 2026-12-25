import { useLayoutEffect } from "preact/hooks";

/** What small cards leave out, in this order, when there is too little room. style.css has the rules for `data-fit`. */
const LEVELS = ["all", "no-art", "no-costs", "only-damage", "one-row", "no-abilities", "one-line", "dots", "name"] as const;

/** Whether a card has rules, but shows none of them. */
function isBlank(card: HTMLElement): boolean {
  const rules = [...card.querySelectorAll<HTMLElement>(":scope > :is(.uses, .marks)")].filter((one) => one.childElementCount > 0);
  return rules.length > 0 && rules.every((one) => one.offsetHeight === 0);
}

function isTooFull(card: HTMLElement): boolean {
  // An empty box would look like a mistake. At the last level there is no room for one.
  if (card.dataset.fit !== "name" && isBlank(card)) return true;
  const { paddingLeft, paddingRight } = getComputedStyle(card);
  const [start, end] = [parseFloat(paddingLeft), card.clientWidth - parseFloat(paddingRight)];
  return [...card.children].some((child) => {
    // Damage previews stick out on purpose, and drawings adapt.
    if (!(child instanceof HTMLElement) || child.matches(".preview, .art") || child.offsetHeight === 0) return false;
    const { offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height } = child;
    return left < start - 1 || top < -1 || left + width > end + 1 || top + height > card.clientHeight + 2 || child.scrollWidth > child.clientWidth + 1;
  });
}

/** What each card had on it, and its size, when it was last measured. Most cards stay the same from move to move. */
const measured = new WeakMap<HTMLElement, string>();

function fit(all: HTMLElement[]): void {
  const now = all.map((card) => [card, `${card.clientWidth}x${card.clientHeight} ${card.parentElement!.className} ${card.textContent}`] as const);
  const changed = now.filter(([card, key]) => measured.get(card) !== key);
  for (const [card, key] of changed) measured.set(card, key);
  let cards = changed.map(([card]) => card);
  // All cards together: changing and measuring them in turn would make the browser lay out the page for each.
  for (const level of LEVELS) {
    for (const card of cards) card.dataset.fit = level;
    cards = cards.filter(isTooFull);
    if (cards.length === 0) return;
  }
}

/** Makes the small cards in a container show as much as fits, so that the text can stay large enough to read. */
export function useFit(container: { current: HTMLElement | null }, selector: string, deps: readonly unknown[]): void {
  useLayoutEffect(() => {
    const all = () => fit([...container.current!.querySelectorAll<HTMLElement>(selector)]);
    all();
    const observer = new ResizeObserver(all);
    observer.observe(container.current!);
    return () => observer.disconnect();
  }, deps);
}
