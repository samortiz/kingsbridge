import { Fragment } from "preact";
import { describeAbility, describeCard, type Ability, type Card } from "@kingsbridge/shared";
import { Art } from "./Art.tsx";
import { CostView, DamageView, PipIcon } from "./Symbols.tsx";

function AbilityView({ ability }: { ability: Ability }) {
  const notes = describeAbility(ability);
  return (
    <li>
      <div class="ability">
        <span>{ability.name}</span>
        <CostView cost={ability.cost} />
        <DamageView damage={ability.damage} />
      </div>
      {notes.length > 0 && <p class="note">{notes.join(". ")}.</p>}
    </li>
  );
}

/** A complete card face, drawn from the card data. */
export function CardView({ card }: { card: Card }) {
  if (card.kind === "resource") {
    return (
      <article class="card resource">
        <div class={card.choice ? "gives choice" : "gives"}>
          {card.gives.map((type, i) => (
            <Fragment key={i}>
              {card.choice && i > 0 && <span>or</span>}
              <PipIcon type={type} />
            </Fragment>
          ))}
        </div>
        <h3>{card.name}</h3>
        {describeCard(card).map((line) => <p key={line} class="note">{line}</p>)}
      </article>
    );
  }

  const abilities = card.kind === "creature" ? card.abilities : card.kind === "enchantment" && card.ability ? [card.ability] : [];
  const raise = card.kind === "creature" ? card.traits.raise : undefined;
  const attackBonus = card.kind === "enchantment" ? card.traits.attackBonus : undefined;
  const extraCost = raise?.cost ?? attackBonus?.cost;
  return (
    <article class={`card ${card.kind}`}>
      <header>
        <CostView cost={card.cost} free="Free" />
        <strong>{card.kind === "creature" ? `${card.hp} HP` : card.kind}</strong>
      </header>
      <h3>{card.name}</h3>
      <Art cardId={card.id} />
      <ul>{abilities.map((ability, i) => <AbilityView key={i} ability={ability} />)}</ul>
      <div class="rules">
        {extraCost && (
          <div class="ability">
            <span>{raise ? "Raise" : card.name}</span>
            <CostView cost={extraCost} />
          </div>
        )}
        {describeCard(card).map((line) => <p key={line}>{line}</p>)}
      </div>
    </article>
  );
}
