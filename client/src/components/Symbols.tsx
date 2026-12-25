import type { Cost, Damage, DamageType, Pip } from "@kingsbridge/shared";
import type { Icon, Mark } from "./marks.ts";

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

const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

/** Drawn as lines, except for the filled ones. */
const ICONS: Record<Icon, string> = {
  haste: "M4 5l7 7-7 7M12 5l7 7-7 7",
  shield: "M12 3l8 3v6c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V6z",
  heart: "M12 21C5 15 2.500 12 2.500 8.500A4.700 4.700 0 0 1 12 7a4.700 4.700 0 0 1 9.500 1.500C21.500 12 19 15 12 21z",
  steps: "M8 3c2 0 3 2 3 4.500S10 12 8 12s-3-2-3-4.500S6 3 8 3zM6 14h4v1.500a2 2 0 0 1-4 0zM16 7c2 0 3 2 3 4.500S18 16 16 16s-3-2-3-4.500S14 7 16 7zM14 18h4v1.500a2 2 0 0 1-4 0z",
  share: circle(8.5, 12, 6) + circle(15.5, 12, 6),
  range: "M5 19 19 5M9 5h10v10",
  noRange: `${circle(12, 12, 9.500)}M7.500 16.500l9-9M11 7.500h5.500V13M5.500 5.500l13 13`,
  versus: "M4 4l14 14M20 4 6 18M14.500 21l6-6M9.500 21l-6-6",
  king: "M3 19h18l1-12-6 4-4-7-4 7-6-4z",
  noKing: "M4 19h16l1-11-5 3.500L12 5l-4 6.500L3 8zM3 2l18 20",
  burst: "M12 1.500v6M12 16.500v6M1.500 12h6M16.500 12h6M4.500 4.500 8.700 8.700M15.300 15.300l4.200 4.200M19.500 4.500l-4.200 4.200M8.700 15.300l-4.200 4.200",
  skull: "M12 3a8.500 8.500 0 0 0-5 15v3h10v-3a8.500 8.500 0 0 0-5-15zM9 10.500v2.500M15 10.500v2.500M12 21v-3",
  bolt: "M13.500 1.500 4 14h7l-1.500 8.500L20 9.500h-7.500z",
  tap: "M19 12.500a7.500 7.500 0 1 1-2.500-5.500M17.500 2.500V7.500h-5",
  untap: "M5 12.500a7.500 7.500 0 1 0 2.500-5.500M6.500 2.500V7.500h5",
  blind: "M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zM4 3l16 18",
  roundEnd: "M6 3h12M6 21h12M7.500 3c0 6 9 12 9 18M16.500 3c0 6-9 12-9 18",
  star: "M12 2l2.800 7H22l-6 4.500 2.300 7.500L12 16.500 5.700 21 8 13.500 2 9h7.200z",
  take: "M12 3v12M6.500 10l5.500 5.500L17.500 10M4 21h16",
  jump: "M3 19C4 5 16 3 19 14M13.500 11.500 19.500 15l2.500-6.500",
  friend: `${circle(9, 8, 4)}M2 21c0-5 3-7 7-7s7 2 7 7M19 5v7M15.500 8.500h7`,
  card: "M6 2.500h12v19H6z",
  look: `${circle(10, 10, 7)}M15 15l6.500 6.500`,
  swap: "M3 8h17l-4-4.500M21 16H4l4 4.500",
  destroy: "M5 5l14 14M19 5 5 19",
  rise: "M12 21V4M5 11l7-7 7 7",
  thorns: "M12 2l2 6.500 6-3-3 6 5 .5-5 .5 3 6-6-3-2 6.500-2-6.500-6 3 3-6-5-.5 5-.5-3-6 6 3z",
  all: `${circle(7.5, 8, 3.500)}${circle(16.5, 8, 3.500)}M1.500 20c0-4.500 2.500-6 6-6s4.500 1.500 4.500 6c0-4.500 1-6 4.500-6s6 1.500 6 6`,
  enter: "M10 3h10v18H10M2 12h11M8.500 7.500 13 12l-4.500 4.500",
  summon: "M12 2.500c4 0 7 6 7 11a7 7 0 0 1-14 0c0-5 3-11 7-11zM5.500 12l3 2.500 3.500-3 3.500 3 3-2.500",
  random: `M4 4h16v16H4z${circle(8.5, 8.5, 1)}${circle(15.5, 15.5, 1)}${circle(15.5, 8.5, 1)}${circle(8.5, 15.5, 1)}`,
};
const FILLED: readonly Icon[] = ["bolt", "heart", "steps", "king", "star"];

export function IconView({ icon }: { icon: Icon }) {
  return <svg class={`icon icon-${icon} ${FILLED.includes(icon) ? "filled" : ""}`} viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[icon]} /></svg>;
}

/** A rule as symbols. `silent` when the same rule is written next to it. */
export function MarkView({ mark, silent }: { mark: Mark; silent?: boolean }) {
  const pieces = mark.pieces.map((piece, i) =>
    typeof piece === "string" ? <b key={i}>{piece}</b>
    : "pip" in piece ? <PipIcon key={i} type={piece.pip} />
    : <IconView key={i} icon={piece.icon} />);
  if (silent) return <span class="mark" aria-hidden="true">{pieces}</span>;
  return <span class="mark" role="img" aria-label={mark.label} title={mark.label}>{pieces}</span>;
}
