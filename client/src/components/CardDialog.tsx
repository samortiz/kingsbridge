import type { ComponentChildren } from "preact";
import type { Card } from "@kingsbridge/shared";
import { CardView } from "./CardView.tsx";
import { Dialog } from "./Dialog.tsx";

/** One card, large, with any cards attached to it. */
export function CardDialog({ card, attached = [], onClose, children }: { card: Card; attached?: Card[]; onClose: () => void; children?: ComponentChildren }) {
  return (
    <Dialog label={card.name} onClose={onClose} actions={children}>
      {[card, ...attached].map((one, i) => <CardView key={i} card={one} />)}
    </Dialog>
  );
}
