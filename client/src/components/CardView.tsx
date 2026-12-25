import { Fragment } from "preact";
import { creatureCard, getCard, isToken, maxHpOf, type Ability, type Card, type Creature } from "@kingsbridge/shared";
import { Art } from "./Art.tsx";
import { abilityMarks, cardMarks, creatureMarks, type Mark } from "./marks.ts";
import { CostView, DamageView, MarkView, PipIcon } from "./Symbols.tsx";

/** Rules in words, each after the symbols that stand for it on small cards. */
const Rules = ({ marks, note }: { marks: Mark[]; note?: boolean }) => (
  <>{marks.map((mark) => <p key={mark.label} class={note ? "note" : ""}><MarkView mark={mark} silent /> {mark.label}</p>)}</>
);

function AbilityView({ ability, from }: { ability: Ability; from?: string }) {
  return (
    <li>
      <div class="ability">
        <span>{ability.name}{from && from !== ability.name && <small> ({from})</small>}</span>
        <CostView cost={ability.cost} />
        <DamageView damage={ability.damage} />
      </div>
      <Rules marks={abilityMarks(ability)} note />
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
        <Rules marks={cardMarks(card)} note />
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
        <Rules marks={cardMarks(card)} />
      </div>
    </article>
  );
}

/** A creature in play: what it can do now, with its enchantments added up, and then each enchantment. */
export function CreatureView({ creature }: { creature: Creature }) {
  const card = creatureCard(creature);
  const enchantments = creature.enchantments.map(({ id, cardId }) => ({ id, card: getCard(cardId) }));
  const marks = creatureMarks(creature);
  return (
    <article class="card creature in-play">
      <header>
        {isToken(card.id) ? <span>Summoned</span> : <CostView cost={card.cost} free="Free" />}
        <strong>{creature.hp} / {maxHpOf(creature)} HP</strong>
      </header>
      <h3>{card.name}</h3>
      <Art cardId={card.id} />
      {marks.length > 0 && <div class="totals"><Rules marks={marks} /></div>}
      <ul>
        {card.abilities.map((ability, i) => <AbilityView key={i} ability={ability} />)}
        {enchantments.map(({ id, card: one }) => one.kind === "enchantment" && one.ability && <AbilityView key={id} ability={one.ability} from="Enchantment" />)}
      </ul>
      {enchantments.length > 0 && (
        <section class="enchantments" aria-label="Enchantments">
          <h4>Enchantments</h4>
          {enchantments.map(({ id, card: one }) => (
            <div key={id}>
              <strong>{one.name}</strong>
              {cardMarks(one).map((mark) => <MarkView key={mark.label} mark={mark} />)}
              {one.kind === "enchantment" && one.ability && <span>ability, above</span>}
            </div>
          ))}
        </section>
      )}
    </article>
  );
}
