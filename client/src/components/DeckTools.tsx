import { useMemo, useState } from "preact/hooks";
import {
  buildDeck, checkDeck, DECK_STYLES, getCard, improveDeck, RESOURCE_TYPES, type BuiltDeck, type Collection, type DeckStyle, type ResourceType,
} from "@kingsbridge/shared";
import { Dialog } from "./Dialog.tsx";
import { PipIcon } from "./Symbols.tsx";

export const typeName = (type: ResourceType): string => type[0]!.toUpperCase() + type.slice(1);

const STYLES: Record<DeckStyle, string> = {
  balanced: "Balanced",
  fast: "Fast: cheap cards",
  big: "Big creatures: fun, but harder to win with",
};

/** Asks what kind of deck to make from the player's cards. */
export function BuildDialog({ collection, onBuild, onClose }: { collection: Collection; onBuild: (deck: BuiltDeck) => void; onClose: () => void }) {
  const [types, setTypes] = useState<ResourceType[]>([]);
  const [style, setStyle] = useState<DeckStyle>("balanced");
  // A third type replaces the first one that was chosen.
  const toggle = (type: ResourceType) => setTypes(types.includes(type) ? types.filter((one) => one !== type) : [...types, type].slice(-2));
  return (
    <Dialog
      label="Build a deck" onClose={onClose}
      actions={<button class="primary" onClick={() => onBuild(buildDeck({ collection, style, ...(types.length > 0 && { types }) }))}>Build</button>}
    >
      <h2>Build a deck from your cards</h2>
      <div class="type-choice" role="group" aria-label="Types">
        {RESOURCE_TYPES.map((type) => (
          <button key={type} type="button" class={types.includes(type) ? "on" : ""} aria-pressed={types.includes(type)} onClick={() => toggle(type)}>
            <PipIcon type={type} /> {typeName(type)}
          </button>
        ))}
      </div>
      <p>{types.length === 0 ? "Choose one or two types, or none for whatever your cards are best at." : `A ${types.map(typeName).join(" and ")} deck.`}</p>
      <label>Style
        <select value={style} onChange={(e) => setStyle(e.currentTarget.value as DeckStyle)}>
          {DECK_STYLES.map((one) => <option key={one} value={one}>{STYLES[one]}</option>)}
        </select>
      </label>
    </Dialog>
  );
}

/** The numbers of a deck next to the best ones, and what would make it better. */
export function DeckChecker({ cards, collection, onChange }: { cards: readonly string[]; collection: Collection; onChange: (cards: string[]) => void }) {
  const { rows, warnings, swaps } = useMemo(() => checkDeck(cards, collection), [cards, collection]);
  /** The deck before the last improvement, and the one it became. */
  const [undo, setUndo] = useState<{ before: readonly string[]; after: readonly string[]; notes: string[] } | null>(null);
  const isGood = warnings.length === 0 && rows.every(({ advice }) => !advice);
  const nameOf = (id: string) => getCard(id).name;
  const swap = (out: string, into: string) => onChange(cards.with(cards.lastIndexOf(out), into));
  const improved = undo?.after === cards ? undo : null;
  return (
    <section class="deck-check" aria-label="Deck check">
      <table>
        <thead><tr><th>Cards</th><th>Now</th><th>Best</th></tr></thead>
        <tbody>
          {rows.map(({ label, now, min, max, advice }) => (
            <tr key={label} class={advice ? "off" : "fine"}>
              <th scope="row">{label}</th>
              <td>{now}{advice && <span aria-label=", not good"> !</span>}</td>
              <td>{min === 0 ? `up to ${max}` : `${min}–${max}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {isGood && <p class="good">These are good numbers.</p>}
      {!isGood && (
        <ul>
          {rows.map(({ label, advice }) => advice && <li key={label}><strong>{label}:</strong> {advice}</li>)}
          {warnings.map((warning) => <li key={warning}>{warning}</li>)}
        </ul>
      )}
      {swaps.length > 0 && <p>Stronger cards that you own:</p>}
      {swaps.map(({ out, in: into }) => (
        <button key={out} class="swap" onClick={() => swap(out, into)}>{nameOf(out)} → <strong>{nameOf(into)}</strong></button>
      ))}
      {!isGood && (
        <button
          class="primary" onClick={() => {
            const { cards: after, notes } = improveDeck(cards, collection);
            setUndo({ before: cards, after, notes });
            onChange(after);
          }}
        >
          Fix it with my cards
        </button>
      )}
      {improved && (
        <>
          {improved.notes.map((note) => <p key={note}>{note}</p>)}
          <button onClick={() => { onChange([...improved.before]); setUndo(null); }}>Undo the fix</button>
        </>
      )}
    </section>
  );
}
