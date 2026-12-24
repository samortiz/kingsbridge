import type { ComponentChildren } from "preact";
import type { Card } from "@kingsbridge/shared";
import { CardView } from "./CardView.tsx";
import { Dialog } from "./Dialog.tsx";

/** One card, large. */
export function CardDialog({ card, onClose, children }: { card: Card; onClose: () => void; children?: ComponentChildren }) {
  return (
    <Dialog label={card.name} onClose={onClose} actions={children}>
      <CardView card={card} />
    </Dialog>
  );
}
