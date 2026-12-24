import { useState } from "preact/hooks";
import {
  CARD_PRICES, getCard, isBasic, MAX_COPIES, PACK_PRICE, rarityOf, REWARDS, SELL_SHARE, type Card, type Me, type OpenedCard,
} from "@kingsbridge/shared";
import { ActionButton } from "../components/ActionButton.tsx";
import { CardBrowser } from "../components/CardBrowser.tsx";
import { CardDialog } from "../components/CardDialog.tsx";
import { CardView } from "../components/CardView.tsx";
import { buyPack, change } from "../net.ts";

export function Shop({ me }: { me: Me }) {
  const [opened, setOpened] = useState<OpenedCard[]>([]);
  // Counts the packs, so that every new one is dealt out again.
  const [pack, setPack] = useState(0);
  const [card, setCard] = useState<Card | null>(null);
  const rarity = card && rarityOf(card);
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

      <h2>Single cards</h2>
      <p class="muted">Extra copies from packs, beyond the {MAX_COPIES} a deck can hold, are worth {SELL_SHARE * 100}% of the price. You can sell your own cards for the same under Cards.</p>
      <CardBrowser
        collection={me.collection}
        onPick={setCard}
        isDisabled={isBasic}
        caption={(one, count) => {
          const kind = rarityOf(one);
          return kind ? `${CARD_PRICES[kind]} coins, ${count} owned` : "Free";
        }}
      />
      {card && rarity && (
        <CardDialog card={card} onClose={() => setCard(null)}>
          <ActionButton
            class="primary"
            disabled={owned >= MAX_COPIES || me.coins < CARD_PRICES[rarity]}
            onClick={() => change("POST", "/shop/card", { card: card.id })}
          >
            {owned >= MAX_COPIES ? `You have all ${MAX_COPIES}` : `Buy for ${CARD_PRICES[rarity]} coins`}
          </ActionButton>
          <span>{owned} owned, {me.coins} coins</span>
        </CardDialog>
      )}
    </main>
  );
}
