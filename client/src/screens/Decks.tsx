import { useState } from "preact/hooks";
import {
  DECK_NAME_LENGTH, DECK_SIZE, findDeckProblemsFor, findDraftProblems, getCard, isBasic, MAX_COPIES, RESOURCE_TYPES, type Card, type Me,
} from "@kingsbridge/shared";
import { ActionButton } from "../components/ActionButton.tsx";
import { CardBrowser } from "../components/CardBrowser.tsx";
import { Dialog } from "../components/Dialog.tsx";
import { BuildDialog, DeckChecker, typeName } from "../components/DeckTools.tsx";
import { PipIcon } from "../components/Symbols.tsx";
import { isPlayable } from "../chosenDeck.ts";
import { change } from "../net.ts";
import { useLeaveGuard } from "../router.tsx";

interface Draft {
  /** Null for a deck that isn't saved yet. */
  id: number | null;
  name: string;
  cards: string[];
  /** About a deck that was built. */
  notes?: string[];
}

const KIND_ORDER = ["resource", "creature", "instant", "enchantment", "effect"];

export function Decks({ me }: { me: Me }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [isBuilding, setBuilding] = useState(false);
  if (draft) return <DeckEditor me={me} start={draft} onClose={() => setDraft(null)} />;
  return (
    <main class="page">
      <h1>Your decks</h1>
      <ul class="decks">
        {me.decks.map((deck) => (
          <li key={deck.id} class="panel">
            <h2>{deck.name}</h2>
            {!isPlayable(me, deck) && <p class="problem">Unfinished: {findDeckProblemsFor(deck.cards, me.collection).join(". ")}</p>}
            <Balance cards={deck.cards} />
            <div class="actions">
              <button onClick={() => setDraft(deck)}>Edit</button>
              <button onClick={() => setDraft({ ...deck, id: null, name: `${deck.name} copy`.slice(0, DECK_NAME_LENGTH) })}>Copy</button>
              <ActionButton
                onClick={async () => {
                  if (confirm(`Delete ${deck.name}? You keep its cards.`)) await change("DELETE", `/decks/${deck.id}`);
                }}
              >
                Delete
              </ActionButton>
            </div>
          </li>
        ))}
      </ul>
      <div class="actions">
        <button class="primary" onClick={() => setDraft({ id: null, name: "New deck", cards: [] })}>New deck</button>
        <button onClick={() => setBuilding(true)}>Build a deck for me</button>
      </div>
      {isBuilding && (
        <BuildDialog
          collection={me.collection}
          onClose={() => setBuilding(false)}
          onBuild={({ cards, types, notes }) => {
            setBuilding(false);
            setDraft({ id: null, name: `${types.map(typeName).join(" and ")} deck`, cards, notes });
          }}
        />
      )}
    </main>
  );
}

/** How many symbols of each type a deck's resources give, next to how many its cards ask for. */
function Balance({ cards }: { cards: readonly string[] }) {
  const all = cards.map(getCard);
  const count = (list: Card[], type: string) =>
    list.reduce((sum, card) => sum + (card.kind === "resource" ? card.gives : card.cost.pips).filter((one) => one === type).length, 0);
  const resources = all.filter(({ kind }) => kind === "resource");
  const others = all.filter(({ kind }) => kind !== "resource");
  return (
    <p class="balance">
      {resources.length} resources, {others.filter(({ kind }) => kind === "creature").length} creatures, {others.filter(({ kind }) => kind !== "creature").length} other
      {RESOURCE_TYPES.map((type) => {
        const [gives, needs] = [count(resources, type), count(others, type)];
        return (gives > 0 || needs > 0) && (
          <span key={type} title={`Resources give ${gives} ${type}; playing every card once costs ${needs}`}><PipIcon type={type} /> {gives} for {needs}</span>
        );
      })}
    </p>
  );
}

function DeckEditor({ me, start, onClose }: { me: Me; start: Draft; onClose: () => void }) {
  const [name, setName] = useState(start.name);
  const [cards, setCards] = useState(start.cards);
  // On a phone the list would push the cards to choose from off the screen.
  const [isNarrow] = useState(() => matchMedia("(max-width: 760px)").matches);
  const counts = new Map<string, number>();
  for (const id of cards) counts.set(id, (counts.get(id) ?? 0) + 1);
  const problems = findDeckProblemsFor(cards, me.collection);
  // Taking a card out and putting it back changes nothing. A copied or built deck isn't saved yet.
  const isChanged = name !== start.name || String(cards.toSorted()) !== String(start.cards.toSorted()) || (start.id === null && cards.length > 0);
  const cannotSave = findDraftProblems(cards).length > 0 || !name.trim();
  /** What the player wanted to do when asked about unsaved changes. */
  const [leaving, setLeaving] = useState<{ go: () => unknown } | null>(null);
  useLeaveGuard(isChanged, (go) => setLeaving({ go }));
  const save = () => change(start.id === null ? "POST" : "PUT", start.id === null ? "/decks" : `/decks/${start.id}`, { name, cards });

  const limitOf = (card: Card) => (isBasic(card) ? DECK_SIZE : Math.min(MAX_COPIES, me.collection[card.id] ?? 0));
  const isFull = (card: Card) => cards.length >= DECK_SIZE || (counts.get(card.id) ?? 0) >= limitOf(card);
  const add = (card: Card) => !isFull(card) && setCards([...cards, card.id]);
  const remove = (id: string) => setCards(cards.toSpliced(cards.lastIndexOf(id), 1));

  const listed = [...counts.keys()].map(getCard)
    .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.name.localeCompare(b.name));

  return (
    <main class="page editor">
      <section class="deck-list panel">
        <div class="deck-bar">
          <p class={cards.length === DECK_SIZE ? "count full" : "count"} data-count><strong>{cards.length}</strong> / {DECK_SIZE} cards</p>
          <ActionButton
            class="primary"
            disabled={cannotSave}
            onClick={async () => {
              await save();
              onClose();
            }}
          >
            {problems.length > 0 ? "Save unfinished" : "Save"}
          </ActionButton>
          <button onClick={() => (isChanged ? setLeaving({ go: () => {} }) : onClose())}>Close</button>
        </div>
        <label>Name<input value={name} maxLength={DECK_NAME_LENGTH} onInput={(e) => setName(e.currentTarget.value)} /></label>
        <Balance cards={cards} />
        {start.notes?.map((note) => <p key={note} class="note">{note}</p>)}
        {cards.length > 0 && (
          <details class="check" open={!isNarrow}>
            <summary>Deck check</summary>
            <DeckChecker cards={cards} collection={me.collection} onChange={setCards} />
          </details>
        )}
        <details open={!isNarrow}>
          <summary>Cards in this deck</summary>
          <ul>
            {listed.map((card) => (
              <li key={card.id}>
                <span>{card.name}</span>
                <button aria-label={`Remove one ${card.name}`} onClick={() => remove(card.id)}>−</button>
                <span class="number">{counts.get(card.id)}</span>
                <button aria-label={`Add one ${card.name}`} disabled={isFull(card)} onClick={() => add(card)}>+</button>
              </li>
            ))}
          </ul>
        </details>
        {problems.length > 0 && <ul class="problem" role="status">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
      </section>
      <CardBrowser
        collection={me.collection}
        ownedOnly
        onPick={add}
        isDisabled={isFull}
        caption={(card, owned) => `${counts.get(card.id) ?? 0} in deck${owned === Infinity ? "" : `, ${owned} owned`}`}
      />
      {leaving && (
        <Dialog
          label="Save your changes?"
          closeLabel="Keep editing"
          onClose={() => setLeaving(null)}
          actions={
            <>
              <ActionButton
                class="primary"
                disabled={cannotSave}
                onClick={async () => {
                  await save();
                  onClose();
                  await leaving.go();
                }}
              >
                {problems.length > 0 ? "Save unfinished" : "Save"}
              </ActionButton>
              <ActionButton
                onClick={async () => {
                  onClose();
                  await leaving.go();
                }}
              >
                Don't save
              </ActionButton>
            </>
          }
        >
          <h2>Save your changes?</h2>
          <p>{name.trim() ? `${name.trim()} has changes that aren't saved.` : "The deck needs a name before it can be saved."}</p>
        </Dialog>
      )}
    </main>
  );
}
