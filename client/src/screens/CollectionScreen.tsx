import { useState } from "preact/hooks";
import { CARDS, checkSale, isBasic, rarityOf, sellPrice, type Card, type Me } from "@kingsbridge/shared";
import { ActionButton } from "../components/ActionButton.tsx";
import { CardBrowser } from "../components/CardBrowser.tsx";
import { CardDialog } from "../components/CardDialog.tsx";
import { change } from "../net.ts";

function Sell({ me, card }: { me: Me; card: Card }) {
  const rarity = rarityOf(card);
  const owned = me.collection[card.id] ?? 0;
  if (!rarity || owned === 0) return null;
  const { allowed, broken } = checkSale(card.id, me.collection, me.decks);
  const price = sellPrice(rarity);
  const names = broken.map(({ name }) => name).join(", ");
  return (
    <>
      <ActionButton
        disabled={!allowed}
        onClick={async () => {
          const warning = names && ` These decks will be unfinished without it: ${names}.`;
          if (confirm(`Sell one ${card.name} for ${price} coins?${warning}`)) await change("POST", "/shop/sell", { card: card.id });
        }}
      >
        Sell one for {price} coins
      </ActionButton>
      <span>{allowed ? `${owned} owned` : "You must keep one complete deck"}</span>
    </>
  );
}

export function CollectionScreen({ me }: { me: Me }) {
  const [open, setOpen] = useState<Card | null>(null);
  const kinds = CARDS.filter((card) => !isBasic(card));
  const found = kinds.filter(({ id }) => me.collection[id]).length;
  return (
    <main class="page">
      <h1>Your cards</h1>
      <p>You have {found} of {kinds.length} different cards. Basic resources are free and unlimited, so they aren't listed here.</p>
      <CardBrowser collection={me.collection} hideMissing hideBasics onPick={setOpen} caption={(_, owned) => `${owned} owned`} />
      {open && <CardDialog card={open} onClose={() => setOpen(null)}><Sell me={me} card={open} /></CardDialog>}
    </main>
  );
}
