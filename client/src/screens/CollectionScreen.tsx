import { useState } from "preact/hooks";
import { CARDS, isBasic, type Card, type Me } from "@last-liege/shared";
import { CardBrowser } from "../components/CardBrowser.tsx";
import { CardDialog } from "../components/CardDialog.tsx";

export function CollectionScreen({ me }: { me: Me }) {
  const [open, setOpen] = useState<Card | null>(null);
  const kinds = CARDS.filter((card) => !isBasic(card));
  const found = kinds.filter(({ id }) => me.collection[id]).length;
  return (
    <main class="page">
      <h1>Your cards</h1>
      <p>You have {found} of {kinds.length} different cards. Basic resources are free, as many as you like.</p>
      <CardBrowser collection={me.collection} onPick={setOpen} caption={(_, owned) => (owned === Infinity ? "Unlimited" : `${owned} owned`)} />
      {open && <CardDialog card={open} onClose={() => setOpen(null)} />}
    </main>
  );
}
