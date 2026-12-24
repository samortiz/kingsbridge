import { getCard, type Ability } from "@kingsbridge/shared";
import { Art } from "../components/Art.tsx";
import { abilityMarks, cardMarks } from "../components/marks.ts";
import { CostView, DamageView, IconView, MarkView, PipIcon } from "../components/Symbols.tsx";

/** What an ability costs and does, in symbols. */
export function AbilityLine({ ability }: { ability: Ability }) {
  return (
    <span class="use" title={ability.name}>
      <CostView cost={ability.cost} />
      <DamageView damage={ability.damage} />
      {abilityMarks(ability).map((mark) => <MarkView key={mark.label} mark={mark} />)}
    </span>
  );
}

/** A card in the hand: all its rules, in symbols. */
export function SmallCard({ cardId }: { cardId: string }) {
  const card = getCard(cardId);
  if (card.kind === "resource") {
    return (
      <>
        <span class="name">{card.name}</span>
        <span class="big">{card.gives.map((type, i) => <PipIcon key={i} type={type} />)}</span>
        <small>Resource</small>
      </>
    );
  }
  const abilities = card.kind === "creature" ? card.abilities : card.kind === "enchantment" && card.ability ? [card.ability] : [];
  const marks = cardMarks(card);
  return (
    <>
      <span class="price-hp">
        <CostView cost={card.cost} free="Free" />
        {card.kind === "creature" ? <strong class="hp">{card.hp}<IconView icon="heart" /></strong> : <small>{card.kind}</small>}
      </span>
      <span class="name">{card.name}</span>
      <Art cardId={cardId} />
      {abilities.length > 0 && <span class="uses">{abilities.map((ability, i) => <AbilityLine key={i} ability={ability} />)}</span>}
      {marks.length > 0 && <span class="marks">{marks.map((mark) => <MarkView key={mark.label} mark={mark} />)}</span>}
    </>
  );
}
