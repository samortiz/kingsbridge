/** The drawing on a card. Resources have none: they show their symbols. Its name is always next to it, so it needs no text. */
export function Art({ cardId }: { cardId: string }) {
  return <img class="art" src={`/art/${cardId}.webp`} alt="" draggable={false} />;
}
