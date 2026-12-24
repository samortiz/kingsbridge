import { CARDS, typesOf, type Card } from "@kingsbridge/shared";
import { CardView } from "../components/CardView.tsx";

const colours = (card: Card) => (card.kind === "creature" ? typesOf(card.cost) : []);
const oneColour = (type: string) => (card: Card) => colours(card).length === 1 && colours(card)[0] === type;

const GROUPS: [string, (card: Card) => boolean][] = [
  ["Resources", (card) => card.kind === "resource"],
  ["Fire creatures", oneColour("fire")],
  ["Water creatures", oneColour("water")],
  ["Food creatures", oneColour("food")],
  ["Electric creatures", oneColour("electric")],
  ["Two-type creatures", (card) => colours(card).length > 1],
  ["Creatures with no type", (card) => card.kind === "creature" && colours(card).length === 0],
  ["Instants", (card) => card.kind === "instant"],
  ["Enchantments", (card) => card.kind === "enchantment"],
  ["Effects", (card) => card.kind === "effect"],
];

/** Every card in the game, for checking against the paper cards. */
export function CardSheet() {
  return (
    <main class="sheet">
      <h1>All {CARDS.length} cards</h1>
      {GROUPS.map(([title, belongs]) => {
        const cards = CARDS.filter(belongs);
        return (
          <section key={title}>
            <h2>{title} ({cards.length})</h2>
            <div class="cards">{cards.map((card) => <CardView key={card.id} card={card} />)}</div>
          </section>
        );
      })}
    </main>
  );
}
