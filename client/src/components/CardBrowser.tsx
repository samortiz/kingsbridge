import type { ComponentChildren } from "preact";
import { useMemo, useState } from "preact/hooks";
import { CARDS, isBasic, RESOURCE_TYPES, type Card, type CardKind, type Collection } from "@kingsbridge/shared";
import { CardView } from "./CardView.tsx";

const KINDS: CardKind[] = ["resource", "creature", "instant", "enchantment", "effect"];

function hasType(card: Card, type: string): boolean {
  const types: readonly string[] = card.kind === "resource" ? card.gives.map((one) => (one === "none" ? "any" : one)) : card.cost.pips;
  if (type === "any") return types.every((one) => one === "any");
  // A free card such as Wet belongs to no type, so it is found under "No type".
  return types.includes(type);
}

const costOf = (card: Card) => (card.kind === "resource" ? 0 : card.cost.pips.length);

interface Props {
  collection: Collection;
  /** Only cards that can go in a deck. */
  ownedOnly?: boolean;
  onPick: (card: Card) => void;
  isDisabled?: (card: Card) => boolean;
  /** What to show under a card. */
  caption: (card: Card, owned: number) => ComponentChildren;
}

/** All cards, with filters. */
export function CardBrowser({ collection, ownedOnly = false, onPick, isDisabled, caption }: Props) {
  const [type, setType] = useState("");
  const [kind, setKind] = useState("");
  const [cost, setCost] = useState("");
  const [owned, setOwned] = useState(ownedOnly ? "yes" : "");
  const [text, setText] = useState("");

  const countOf = (card: Card) => (isBasic(card) ? Infinity : (collection[card.id] ?? 0));
  const cards = useMemo(
    () => CARDS.filter((card) =>
      (!type || hasType(card, type)) &&
      (!kind || card.kind === kind) &&
      (!cost || (cost === "3" ? costOf(card) >= 3 : costOf(card) === Number(cost))) &&
      (!owned || (owned === "yes") === countOf(card) > 0) &&
      card.name.toLowerCase().includes(text.trim().toLowerCase())),
    [type, kind, cost, owned, text, collection],
  );

  return (
    <div class="browser">
      <div class="filters">
        <label>Search<input type="search" value={text} onInput={(e) => setText(e.currentTarget.value)} /></label>
        <label>Type
          <select value={type} onChange={(e) => setType(e.currentTarget.value)}>
            <option value="">All</option>
            {RESOURCE_TYPES.map((one) => <option key={one} value={one}>{one[0]!.toUpperCase() + one.slice(1)}</option>)}
            <option value="any">No type</option>
          </select>
        </label>
        <label>Kind
          <select value={kind} onChange={(e) => setKind(e.currentTarget.value)}>
            <option value="">All</option>
            {KINDS.map((one) => <option key={one} value={one}>{one[0]!.toUpperCase() + one.slice(1)}</option>)}
          </select>
        </label>
        <label>Cost
          <select value={cost} onChange={(e) => setCost(e.currentTarget.value)}>
            <option value="">All</option>
            <option value="0">Free</option><option value="1">1</option><option value="2">2</option><option value="3">3 or more</option>
          </select>
        </label>
        <label>Owned
          <select value={owned} onChange={(e) => setOwned(e.currentTarget.value)}>
            <option value="">All</option><option value="yes">Owned</option><option value="no">Missing</option>
          </select>
        </label>
      </div>
      <div class="cards small">
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            class={`card-button ${countOf(card) === 0 ? "missing" : ""}`}
            data-card-id={card.id}
            disabled={isDisabled?.(card)}
            onClick={() => onPick(card)}
          >
            <CardView card={card} />
            <span class="caption">{caption(card, countOf(card))}</span>
          </button>
        ))}
        {cards.length === 0 && <p>No cards match these filters.</p>}
      </div>
    </div>
  );
}
