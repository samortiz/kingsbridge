import {
  describeAbility, forecast, getCard, sameTarget, type Action, type Attack, type Fate, type InstantCard, type PlayerId, type PlayerView, type ResourceInPlay,
} from "@kingsbridge/shared";
import { Art } from "../components/Art.tsx";
import { cardMarks } from "../components/marks.ts";
import { IconView, MarkView, PipIcon } from "../components/Symbols.tsx";
import { targetName } from "./TurnBanner.tsx";

type Respond = Action & { type: "respond" };
/** Good and bad are meant for the player who is looking. */
interface Verdict { text: string; mood: "good" | "bad" | "plain" }

/** What happens to a target when no instant is played. */
function verdictNow({ isMine, dies, target }: Fate): Verdict {
  if (dies) return { text: target.kind === "king" ? "Will fall" : "Will die", mood: isMine ? "bad" : "good" };
  return { text: "Survives", mood: isMine ? "good" : "plain" };
}

/** What an instant changes about that. */
export function verdictWith(after: Fate, before: Fate): Verdict {
  const it = after.target.kind === "king" ? "the king" : "it";
  if (after.isMine) {
    if (before.dies && !after.dies) return { text: `Saves ${it}`, mood: "good" };
    if (after.dies) return before.dies ? { text: "Still dies", mood: "bad" } : { text: "Kills your own", mood: "bad" };
    if (after.damage > before.damage) return { text: `Hurts it ${after.damage - before.damage} more`, mood: "bad" };
    return { text: after.damage === 0 ? "No damage" : `${before.damage - after.damage} less damage`, mood: "plain" };
  }
  if (after.dies) return before.dies ? { text: "Dies anyway", mood: "plain" } : { text: `Kills ${it}`, mood: "good" };
  return { text: "Still survives", mood: "plain" };
}

function FateRow({ view, names, fate, from = fate.hp, verdict, hasArt }: {
  view: PlayerView; names: Record<PlayerId, string>; fate: Fate; verdict: Verdict; hasArt?: boolean;
  /** Its HP now, if the instant changes that before the attack lands. */
  from?: number;
}) {
  const { target, isMine, left } = fate;
  const creature = target.kind === "creature" ? view.creatures.find(({ card }) => card.id === target.id)! : null;
  const owner = target.kind === "king" ? target.player : creature!.card.owner;
  return (
    <span class={`fate player-${owner}`}>
      {hasArt && (creature ? <Art cardId={creature.card.cardId} /> : <IconView icon="king" />)}
      <span class="who">{isMine ? (creature ? `Your ${getCard(creature.card.cardId).name}` : "Your king") : targetName(view, names, target)}</span>
      <span class="hp">{from} → <strong>{left}</strong> HP</span>
      <span class={`verdict ${verdict.mood}`}>{verdict.text}</span>
    </span>
  );
}

/** Everything there is to know about an attack before answering it: what it does now, and what each instant would change. */
export function AttackAnswer({ view, legal, names, attack, onAction }: {
  view: PlayerView; legal: readonly Action[]; names: Record<PlayerId, string>; attack: Attack; onAction: (action: Action) => void;
}) {
  const now = forecast(view, attack);
  const cardOf = (action: Respond) => getCard(view.hand.find(({ id }) => id === action.card)!.cardId) as InstantCard;
  // Copies of a card do the same, so one button is enough.
  const offered = new Map<string, Respond>();
  for (const action of legal) {
    if (action.type !== "respond") continue;
    const key = JSON.stringify([cardOf(action).id, action.protect, action.pay]);
    if (!offered.has(key)) offered.set(key, action);
  }
  const options = [...offered.values()].map((action) => {
    const card = cardOf(action);
    const rows = forecast(view, attack, { card, protect: action.protect })
      .map((fate, i) => ({ fate, from: now[i]!.hp, verdict: verdictWith(fate, now[i]!), isChanged: fate.dies !== now[i]!.dies }))
      // A shield is about the target it covers, unless it also decides about another one.
      .filter(({ fate, isChanged }) => !action.protect || isChanged || sameTarget(fate.target, action.protect));
    return { action, card, rows, isDecisive: rows.some(({ verdict, isChanged }) => isChanged && verdict.mood === "good") };
  });
  // Those that save or kill something come first.
  options.sort((a, b) => Number(b.isDecisive) - Number(a.isDecisive));
  const later = attack.effects.filter(({ op }) => ["burn", "infect", "blind", "tapTarget", "chain"].includes(op));

  return (
    <>
      <div class="now" role="group" aria-label="Without an instant">
        <small>Without an instant</small>
        {now.map((fate, i) => <FateRow key={i} view={view} names={names} fate={fate} verdict={verdictNow(fate)} hasArt />)}
        {describeAbility({ name: "", cost: { pips: [], mix: false }, damage: [], effects: later, target: { who: "none" } }).map((line) => <small key={line}>{line}</small>)}
      </div>
      {options.map(({ action, card, rows, isDecisive }, i) => (
        <button key={i} class={`answer ${isDecisive ? "decisive" : ""}`} data-answer onClick={() => onAction(action)}>
          <span class="card-line">
            <strong>{card.name}</strong>
            <span class="marks">{cardMarks(card).map((mark) => <MarkView key={mark.label} mark={mark} />)}</span>
            <Payment resources={view.me.resources} pay={action.pay} />
          </span>
          {rows.map(({ fate, from, verdict }, j) => <FateRow key={j} view={view} names={names} fate={fate} from={from} verdict={verdict} />)}
        </button>
      ))}
      <button class="pass" data-answer onClick={() => onAction({ type: "pass" })}>Pass: no instant</button>
    </>
  );
}

/** The resources that will be tapped. */
export function Payment({ resources, pay }: { resources: readonly ResourceInPlay[]; pay: readonly number[] }) {
  const cards = resources.filter(({ card }) => pay.includes(card.id)).map(({ card }) => getCard(card.cardId));
  return (
    <span class="cost">
      {cards.map((card, i) => card.kind === "resource" && (
        <span key={i} class="cost" title={card.name}>{card.gives.map((type, j) => <PipIcon key={j} type={type} />)}</span>
      ))}
    </span>
  );
}
