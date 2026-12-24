import { LINES, type PlayerId } from "@kingsbridge/shared";
import { place } from "./places.ts";

// The river, bridges, trees and reeds of the paper board. They don't affect play.
// The board looks the same from both sides, so none of this turns with it, except the lines.

const RIVER = "M0 70 C14 72 15 38 26 39 C37 40 38 61 50 61 C62 61 63 40 74 39 C85 38 86 72 100 70";
/** Where lines cross the river, and which way they go. */
const BRIDGES = [[12, 59.7, 45], [23.6, 39.4, 45], [37.6, 50, 0], [45.3, 60.2, -45], [54.7, 60.2, 45], [62.4, 50, 0], [76.4, 39.4, -45], [88, 59.7, -45]] as const;
const TREES = [
  [3, 34], [7.5, 30], [11.5, 35], [17.7, 46], [18.3, 55], [3.5, 80], [8, 86], [3.5, 92], [44, 39], [56.5, 38.5], [40.5, 58], [59.5, 58.5],
  [97, 34], [92.5, 30], [88.5, 35], [82.3, 46], [81.7, 55], [96.5, 80], [92, 86], [96.5, 92],
] as const;
const REEDS = [[28.5, 34], [31.5, 38], [20, 61], [68.5, 38], [71.5, 34], [66, 60], [33.500, 61], [80, 62]] as const;

const at = ([x, y]: readonly [number, number, number?]) => ({ left: `${x}%`, top: `${y}%` });

export function Scenery({ bottom }: { bottom: PlayerId }) {
  return (
    <div class="scenery" aria-hidden="true">
      <svg class="layer" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path class="bank" d={RIVER} />
        <path class="river" d={RIVER} />
        <path class="ripple" d={RIVER} />
      </svg>
      {BRIDGES.map(([x, y, turn], i) => (
        <svg key={i} class="bridge" viewBox="0 0 40 24" style={{ ...at([x, y]), rotate: `${turn}deg` }}>
          <path d="M1 1 Q20 7 39 1 V23 Q20 17 1 23Z" />
          <path class="planks" d="M7 3V21 M13 5V19 M20 5V19 M27 5V19 M33 3V21" />
        </svg>
      ))}
      {REEDS.map((spot, i) => (
        <svg key={i} class="reeds" viewBox="0 0 30 24" style={at(spot)}>
          <path class="stem" d="M5 23V12 M14 23V9 M23 23V13" />
          <path class="head" d="M5 11V4 M14 8V1 M23 12V5" />
        </svg>
      ))}
      {TREES.map((spot, i) => (
        <svg key={i} class="tree" viewBox="0 0 30 36" style={at(spot)}>
          <path class="trunk" d="M12 20 L7 35 M17 20 L23 35 M15 20 V27" />
          <path class="leaves" d="M15 3 C24 2 28 9 25 14 C27 21 19 24 14 22 C6 25 1 18 5 12 C3 6 9 2 15 3Z" />
          <path class="scribble" d="M9 13 C11 5 22 6 20 13 C18 19 9 17 13 11 C15 9 18 11 16 14" />
        </svg>
      ))}
      <svg class="layer" viewBox="0 0 100 100" preserveAspectRatio="none">
        {LINES.map(([a, b]) => {
          const [x1, y1] = place(a, bottom);
          const [x2, y2] = place(b, bottom);
          return <line key={a + b} x1={x1} y1={y1} x2={x2} y2={y2} />;
        })}
      </svg>
    </div>
  );
}
