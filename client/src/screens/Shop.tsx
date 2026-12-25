import { useState } from "preact/hooks";
import {
  CARD_PRICES, DECK_OFFER_LIMIT, DECK_PRICE, deckOffer, getCard, MAX_COPIES, PACK_PRICE, rarityOf, REWARDS, SELL_SHARE, type Card, type Me, type OpenedCard,
  type StarterName,
} from "@kingsbridge/shared";
import { ActionButton } from "../components/ActionButton.tsx";
import { CardBrowser } from "../components/CardBrowser.tsx";
import { CardDialog } from "../components/CardDialog.tsx";
import { CardView } from "../components/CardView.tsx";
import { typeName } from "../components/DeckTools.tsx";
import { STARTER_NAMES, StarterPanel } from "../components/StarterPanel.tsx";
import { buyPack, change } from "../net.ts";
import { Link } from "../router.tsx";

/** On a phone, the news about a bought deck would be above the screen. */
const show = (element: HTMLElement | null) => element?.scrollIntoView({ block: "center" });

export function Shop({ me }: { me: Me }) {
  const [opened, setOpened] = useState<OpenedCard[]>([]);
  // Counts the packs, so that every new one is dealt out again.
  const [pack, setPack] = useState(0);
  const [card, setCard] = useState<Card | null>(null);
  const [boughtDeck, setBoughtDeck] = useState<StarterName | null>(null);
  const offers = STARTER_NAMES.flatMap((name) => {
    const offer = deckOffer(name, me.collection);
    return offer ? [{ name, count: Object.values(offer.missing).reduce((sum, one) => sum + one, 0) }] : [];
  });
  const rarity = card && rarityOf(card);
  const canBuy = (one: Card, count: number) => {
    const kind = rarityOf(one);
    return kind !== null && count < MAX_COPIES && me.coins >= CARD_PRICES[kind];
  };
  const owned = card ? (me.collection[card.id] ?? 0) : 0;

  return (
    <main class="page">
      <h1>Shop</h1>
      <section class="panel">
        <h2>Card pack</h2>
        <p>Five cards: at least three common ones, and at least one that is uncommon or rare.</p>
        <ActionButton
          class="primary"
          disabled={me.coins < PACK_PRICE}
          onClick={async () => {
            setOpened((await buyPack()).cards);
            setPack(pack + 1);
          }}
        >
          Open a pack for {PACK_PRICE} coins
        </ActionButton>
        {me.coins < PACK_PRICE && (
          <p class="muted">You have {me.coins}. A win pays {REWARDS.person.win} against a person, and {REWARDS.computer.easy.starter} to {REWARDS.computer.hard.strong} against the computer.</p>
        )}
        <div class="cards small pack" key={pack} aria-live="polite">
          {opened.map(({ cardId, coins }, i) => (
            <div key={i} class={`opened ${rarityOf(getCard(cardId))}`} style={{ animationDelay: `${i * 0.25}s` }}>
              <CardView card={getCard(cardId)} />
              <span class="caption">{coins > 0 ? `You have ${MAX_COPIES}: +${coins} coins` : rarityOf(getCard(cardId))}</span>
            </div>
          ))}
        </div>
      </section>

      {(offers.length > 0 || boughtDeck) && (
        <>
          <h2>Try a new type</h2>
          {boughtDeck && <p key={boughtDeck} role="status" ref={show}>Your {typeName(boughtDeck)} starter deck is ready to play. You can change it under <Link to="/decks">Decks</Link>.</p>}
          {offers.length > 0 && (
            <p class="muted">A whole deck, ready to play, for about a third of what its cards cost. Only for types you have at most {DECK_OFFER_LIMIT} cards of. You get the cards you don't have yet.</p>
          )}
          <div class="starters">
            {offers.map(({ name, count }) => (
              <StarterPanel key={name} name={name}>
                <ActionButton
                  class="primary"
                  disabled={me.coins < DECK_PRICE}
                  onClick={async () => {
                    if (!confirm(`Buy the ${name} deck for ${DECK_PRICE} coins? You get ${count} new cards.`)) return;
                    await change("POST", "/shop/deck", { name });
                    setBoughtDeck(name);
                  }}
                >
                  Buy the {name} deck for {DECK_PRICE} coins
                </ActionButton>
              </StarterPanel>
            ))}
          </div>
        </>
      )}

      <h2>Single cards</h2>
      <p class="muted">Extra copies from packs, beyond the {MAX_COPIES} a deck can hold, are worth {SELL_SHARE * 100}% of the price. You can sell your own cards for the same under Cards.</p>
      <CardBrowser
        collection={me.collection}
        onPick={setCard}
        hideBasics
        isGrey={(one, count) => !canBuy(one, count)}
        caption={(one, count) => {
          const kind = rarityOf(one);
          if (!kind) return null;
          return (
            <span class="stock">
              <span class={`rarity ${kind}`}>{kind}</span>
              <span class={count > 0 ? "owned some" : "owned"}>{count} owned</span>
              <span class="price">{CARD_PRICES[kind]} coins</span>
            </span>
          );
        }}
      />
      {card && rarity && (
        <CardDialog card={card} onClose={() => setCard(null)}>
          <ActionButton
            class="primary"
            disabled={!canBuy(card, owned)}
            onClick={() => change("POST", "/shop/card", { card: card.id })}
          >
            {owned >= MAX_COPIES ? `You have all ${MAX_COPIES}` : `Buy for ${CARD_PRICES[rarity]} coins`}
          </ActionButton>
          <span class={`rarity ${rarity}`}>{rarity}</span>
          <span><strong>{owned} owned</strong>, {me.coins} coins</span>
        </CardDialog>
      )}
    </main>
  );
}
