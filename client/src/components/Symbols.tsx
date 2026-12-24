import type { Cost, Damage, DamageType, Pip } from "@kingsbridge/shared";

type SymbolType = Pip | "none" | DamageType;

const BOLT = "M13.5 3 7 13h4.5L9.5 21 17 10.5h-4.8z";

/** One shape per type, so types can be told apart without colour. */
const SHAPES: Record<SymbolType, string> = {
  fire: "M12 3c1 4 5 5.500 5 10.500a5 5 0 0 1-10 0c0-2.500 1.500-3.500 2-5.500 1 .8 1.700 1.800 1.900 3C12.500 9 12.700 6 12 3z",
  water: "M12 3c3 4.500 5 7.300 5 10.500a5 5 0 0 1-10 0C7 10.300 9 7.500 12 3z",
  food: "M19 5C10 4 5 8 6 16l-1.500 3 1.500.8L7.500 17C15 18 19 13 19 5zM8.500 15.500 15 9z",
  electric: "M9 3v5H7v4a5 5 0 0 0 4 4.900V21h2v-4.100A5 5 0 0 0 17 12V8h-2V3h-2v5h-2V3z",
  any: BOLT,
  none: BOLT,
  untyped: BOLT,
};

const NAMES: Record<SymbolType, string> = {
  fire: "fire", water: "water", food: "food", electric: "electric", any: "any", none: "no type", untyped: "untyped",
};

/** A resource: a type's shape inside a circle. */
export function PipIcon({ type }: { type: Pip | "none" }) {
  return (
    <svg class={`pip type-${type}`} viewBox="0 0 24 24" role="img" aria-label={NAMES[type]}>
      <title>{NAMES[type]}</title>
      <circle cx="12" cy="12" r="11.500" />
      <path d={SHAPES[type]} transform="translate(2.400 2.400) scale(0.8)" />
    </svg>
  );
}

export function CostView({ cost, free = "" }: { cost: Cost; free?: string }) {
  if (cost.pips.length === 0) return <span class="cost">{free}</span>;
  return (
    <span class="cost">
      {cost.pips.map((type, i) => <PipIcon key={i} type={type} />)}
      {cost.mix && <small>mix</small>}
    </span>
  );
}

/** Damage: a number and a zigzag, plus the type's shape. */
export function DamageView({ damage }: { damage: readonly Damage[] }) {
  return (
    <span class="damage">
      {damage.map(({ amount, type }, i) => (
        <span key={i} class={`type-${type}`} role="img" aria-label={`${amount} ${NAMES[type]} damage`}>
          {i > 0 && "+ "}
          {amount}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={BOLT} /></svg>
          {type !== "untyped" && <svg class="small" viewBox="0 0 24 24" aria-hidden="true"><path d={SHAPES[type]} /></svg>}
        </span>
      ))}
    </span>
  );
}
