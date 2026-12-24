import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import {
  damageTo, getCard, opponentOf, previewDamage, sameTarget,
  type Action, type CardInstance, type Creature, type PlayerId, type PlayerView, type ResourceInPlay, type TargetRef,
} from "@kingsbridge/shared";
import { Art } from "../components/Art.tsx";
import { CardDialog } from "../components/CardDialog.tsx";
import { CardView } from "../components/CardView.tsx";
import { Dialog } from "../components/Dialog.tsx";
import { CostView, PipIcon } from "../components/Symbols.tsx";
import { Board } from "./Board.tsx";
import type { Floating } from "./floating.ts";
import { COMPACT, NO_HOVER, useMedia, useWakeLock } from "../screen.ts";
import { SoundButton } from "../sound.tsx";
import { Resources } from "./Resources.tsx";
import {
  abilityOptions, actionFor, canAddBonus, chooseAbility, chooseKingTarget, chooseSpace, costOf, isPaid, isPickable,
  isUsable, kingAmounts, kingTypes, pickResource, resourcePicks, select, spacesFor, targetsFor,
  type Selection, type Source,
} from "./selection.ts";

export interface MatchProps {
  /** The match as the player at the controls sees it. */
  view: PlayerView;
  /** That player's options. Empty while waiting for someone else. */
  legal: readonly Action[];
  names: Record<PlayerId, string>;
  /** Who sits at the bottom of the board. */
  bottom: PlayerId;
  log: readonly string[];
  floating: readonly Floating[];
  onAction: (action: Action) => void;
  /** Left out while leaving isn't possible, as in an online match. */
  onLeave?: () => void;
  /** When the server will choose for whoever has to act, in this computer's time. */
  clock?: number | null;
  /** News about the opponent's connection. */
  notice?: string | null;
  /** Shown instead of the plain result when the match is over. */
  result?: ComponentChildren;
  /** Covers the hand, for two people sharing a screen. */
  covered?: { onUncover: () => void };
}

export function MatchScreen(props: MatchProps) {
  const { view, legal, names, bottom, covered } = props;
  const [selection, setSelection] = useState<Selection | null>(null);
  const [looking, setLooking] = useState<Creature | CardInstance | null>(null);
  /** The card shown on top of everything, where there is no panel for it. */
  const [reading, setReading] = useState<Creature | CardInstance | null>(null);
  const [menu, setMenu] = useState(false);
  const isCompact = useMedia(COMPACT);
  const noHover = useMedia(NO_HOVER);
  useWakeLock();
  const player = view.you;
  const options = covered ? [] : legal;
  const read = isCompact || noHover ? setReading : undefined;

  // A new position makes old choices meaningless. Layout effects run before the player can click again.
  useLayoutEffect(() => {
    setSelection(null);
    setLooking(null);
  }, [view]);

  const act = (action: Action) => {
    setSelection(null);
    props.onAction(action);
  };

  const action = selection && actionFor(view, options, selection);
  const ready = action !== null && isPaid(view, action);
  const paying = action && "pay" in action ? action.pay : [];
  const { attack } = view.pending?.type === "attack" ? view.pending : { attack: undefined };

  useLayoutEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelection(null);
      // On a focused button, Enter already clicks it.
      if (event.key === "Enter" && ready && !(event.target instanceof HTMLButtonElement && event.target.dataset.confirm)) {
        event.preventDefault();
        act(action);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const pick = (source: Source) => {
    const same = selection && JSON.stringify(selection.source) === JSON.stringify(source);
    if (same || !isUsable(options, source)) return setSelection(null);
    const next = select(source);
    if (source.kind === "king") {
      const targets = targetsFor(view, options, next);
      return setSelection(targets.length === 1 ? chooseKingTarget(view, options, next, targets[0]!) : next);
    }
    setSelection(next);
  };

  const targets = selection ? targetsFor(view, options, selection) : [];
  const onPiece = (ref: TargetRef) => {
    const creature = ref.kind === "creature" ? view.creatures.find(({ card }) => card.id === ref.id)! : null;
    if (creature) setLooking(creature);
    if (selection && targets.some((target) => sameTarget(target, ref))) {
      if (selection.source.kind === "king") return setSelection(chooseKingTarget(view, options, selection, ref));
      return setSelection({ ...selection, target: ref, enchantment: undefined, pay: undefined });
    }
    if (!creature) {
      if (ref.kind === "king" && ref.player === player) pick({ kind: "king" });
      return;
    }
    const source: Source = { kind: "creature", id: creature.card.id };
    // Nothing to do with it, so the tap can only mean that the player wants to read it.
    if (isCompact && !isUsable(options, source)) setReading(creature);
    if (creature.card.owner === player) pick(source);
    else setSelection(null);
  };

  const onResource = (resource: ResourceInPlay) => {
    if (!selection) return;
    const { id } = resource.card;
    if (isPickable(view, selection, resource)) return setSelection(pickResource(view, selection, id));
    const pay = paying.includes(id) ? paying.filter((one) => one !== id) : [...paying, id];
    setSelection({ ...selection, pay });
  };
  const isActive = (resource: ResourceInPlay) => {
    if (!selection) return false;
    if (isPickable(view, selection, resource)) return true;
    const mine = view.me.resources.includes(resource);
    const hasPrice = action && "pay" in action && (action.type === "kingAttack" || (costOf(view, action)?.pips.length ?? 0) > 0);
    return Boolean(mine && !resource.tapped && hasPrice);
  };

  const side = (owner: PlayerId) => {
    const state = owner === player ? view.me : view.opponent;
    return (
      <section class={`side ${owner === bottom ? "near" : "far"} player-${owner} ${view.toAct === owner && !view.winner ? "acting" : ""}`} aria-label={names[owner]}>
        <div class="who">
          <strong>{names[owner]}</strong>
          <span>{state.handCount} in hand</span>
          <span>{state.deckCount} in deck</span>
          <span class="discarded">{state.discard.length} discarded</span>
          {state.hasDrawn && <span class="badge">Has drawn</span>}
        </div>
        <Resources
          resources={state.resources}
          isActive={isActive}
          marked={[...(selection?.choose ?? []), ...paying]}
          onClick={onResource}
        />
        {isCompact && owner !== bottom && <button class="menu-button" onClick={() => setMenu(true)}>Menu</button>}
      </section>
    );
  };

  const selected: TargetRef | undefined =
    selection?.source.kind === "creature" ? { kind: "creature", id: selection.source.id }
    : selection?.source.kind === "king" ? { kind: "king", player }
    : undefined;
  const previews = attack
    ? attack.targets.map((target) => ({ target, amount: damageTo(view, attack, target) }))
    : action ? previewDamage(view, player, action, view.me.resources) : [];

  const buttons = (
    <>
      <SoundButton />
      {!view.winner && !props.result && (
        <button onClick={() => { if (confirm(`${names[player]}, do you want to give up this game?`)) { setMenu(false); act({ type: "concede" }); } }}>
          Give up
        </button>
      )}
      {props.onLeave && <button onClick={props.onLeave}>Leave</button>}
    </>
  );

  return (
    <main class="match">
      <div class="table">
        {side(opponentOf(bottom))}
        <Board
          view={view}
          names={names}
          bottom={bottom}
          spaces={selection ? spacesFor(options, selection) : new Map()}
          targets={targets}
          previews={previews}
          selected={selected}
          chosen={{ space: selection?.space, target: selection?.target }}
          usable={(ref) =>
            !selection && (ref.kind === "king" ? ref.player === player && isUsable(options, { kind: "king" }) : isUsable(options, { kind: "creature", id: ref.id }))}
          floating={props.floating}
          onSpace={(space) => selection && setSelection(chooseSpace(view, options, selection, selection.space === space ? undefined : space))}
          onPiece={onPiece}
          onLook={setLooking}
        />
        {side(bottom)}

        <section class={`controls player-${player}`} aria-live="polite">
          {props.notice && <p class="notice" role="alert">{props.notice}</p>}
          {props.clock != null && <Clock until={props.clock} />}
          {props.result ? props.result
            : view.winner ? <Result {...props} />
            : covered ? (
              <>
                <p><strong>{names[player]}</strong>, it's your turn to choose.</p>
                <button class="primary" data-confirm onClick={covered.onUncover}>Show my hand</button>
              </>
            )
            : legal.length === 0 ? <p>Waiting for {names[view.toAct]}...</p>
            : view.pending ? <Pending {...props} onAction={act} onLook={setLooking} onRead={read} />
            : selection ? (
              <Choices view={view} legal={options} selection={selection} action={action} ready={ready} setSelection={setSelection} act={act} />
            ) : (
              <>
                <p><strong>{names[player]}</strong>, choose a card, a creature or your king.</p>
                {options.some(({ type }) => type === "redeal") && (
                  <button onClick={() => act({ type: "redeal" })}>No resources: deal a new hand</button>
                )}
                <button class="primary" data-draw onClick={() => act({ type: "draw" })}>
                  Draw {view.me.drawCount} and end your round
                </button>
              </>
            )}
          {isCompact && looking && !covered && <button data-read onClick={() => setReading(looking)}>Read {nameOf(looking)}</button>}
        </section>

        <section class="hand" aria-label={`${names[player]}'s hand`}>
          {view.hand.map((instance) => {
            const source: Source = { kind: "hand", id: instance.id };
            const isSelected = selection?.source.kind === "hand" && selection.source.id === instance.id;
            if (covered) return <div key={instance.id} class="hand-card back" />;
            return (
              <button
                key={instance.id}
                class={`hand-card ${isUsable(options, source) ? "usable" : ""} ${isSelected ? "selected" : ""}`}
                data-card={instance.id}
                onClick={() => {
                  setLooking(instance);
                  if (isCompact && !isUsable(options, source)) setReading(instance);
                  pick(source);
                }}
                onPointerEnter={() => setLooking(instance)}
                onFocus={() => setLooking(instance)}
              >
                <SmallCard cardId={instance.cardId} />
              </button>
            );
          })}
          {view.hand.length === 0 && <p>No cards in hand</p>}
        </section>
      </div>

      {!isCompact && (
        <aside>
          <div class="detail">{looking && !covered ? <Detail of={looking} /> : <p>{noHover ? "Tap" : "Point at"} a card or creature to read it here.</p>}</div>
          <Log lines={props.log} />
          <div class="actions">{buttons}</div>
        </aside>
      )}
      {isCompact && menu && (
        <Dialog label="Menu" onClose={() => setMenu(false)} actions={buttons}><Log lines={props.log} /></Dialog>
      )}
      {reading && <CardDialog card={cardOf(reading)} attached={attachedTo(reading)} onClose={() => setReading(null)} />}
    </main>
  );
}

const cardOf = (of: Creature | CardInstance) => getCard(("card" in of ? of.card : of).cardId);
const attachedTo = (of: Creature | CardInstance) => ("card" in of ? of.enchantments.map(({ cardId }) => getCard(cardId)) : []);
const nameOf = (of: Creature | CardInstance) => cardOf(of).name;

function SmallCard({ cardId }: { cardId: string }) {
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
  return (
    <>
      <span class="name">{card.name}</span>
      <Art cardId={cardId} />
      <CostView cost={card.cost} free="Free" />
      <small>{card.kind === "creature" ? `${card.hp} HP` : card.kind}</small>
    </>
  );
}

function Detail({ of }: { of: Creature | CardInstance }) {
  return (
    <>
      <CardView card={cardOf(of)} />
      {attachedTo(of).map((card, i) => <CardView key={i} card={card} />)}
    </>
  );
}

function Log({ lines }: { lines: readonly string[] }) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [lines]);
  return <ol class="log" ref={list} aria-label="Game log" tabIndex={0}>{lines.map((line, i) => <li key={i}>{line}</li>)}</ol>;
}

/** Counts down the seconds. */
function Clock({ until }: { until: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.ceil((until - now) / 1000));
  const text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return <span class={`clock ${seconds <= 10 ? "low" : ""}`} role="timer" aria-live="off" title="Time to choose">{text}</span>;
}

function Result({ view, names, onLeave }: MatchProps) {
  return (
    <>
      <p class="result">{view.winner === "draw" ? "Both kings have fallen: it's a draw." : `${names[view.winner!]} wins!`}</p>
      <button class="primary" data-finish onClick={onLeave}>Finish</button>
    </>
  );
}

/** Answers to an attack, a dying Phoenix, or Salvage. */
function Pending({ view, legal, names, onAction, onLook, onRead }: MatchProps & {
  onLook: (card: CardInstance) => void;
  /** Where cards can't be read by pointing at them. */
  onRead?: (card: CardInstance) => void;
}) {
  const { pending } = view;
  const player = view.you;
  const targetName = (ref: TargetRef) =>
    ref.kind === "king" ? `${names[ref.player]}'s king` : getCard(view.creatures.find(({ card }) => card.id === ref.id)!.card.cardId).name;
  const paid = (pay: number[]) => <Payment resources={view.me.resources} pay={pay} />;

  if (pending?.type === "salvage") {
    return (
      <div class="salvage">
        <p><strong>{names[player]}</strong>, keep one of these cards:</p>
        <div class="offers">
          {pending.cards?.map((card) => (
            <div key={card.id} class="offer">
              <button
                class="hand-card usable"
                data-answer
                onClick={() => onAction({ type: "keep", card: card.id })}
                onPointerEnter={() => onLook(card)}
                onFocus={() => onLook(card)}
              >
                <SmallCard cardId={card.cardId} />
              </button>
              {onRead && <button onClick={() => onRead(card)}>Read</button>}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (pending?.type === "raise") {
    const raise = legal.find((action) => action.type === "raise");
    return (
      <>
        <p><strong>{names[player]}</strong>, your {targetName({ kind: "creature", id: pending.creature })} was killed. Bring it back?</p>
        {raise && <button class="primary" data-answer onClick={() => onAction(raise)}>Bring it back {paid(raise.pay)}</button>}
        <button data-answer onClick={() => onAction({ type: "pass" })}>Let it die</button>
      </>
    );
  }

  if (pending?.type !== "attack") return null;
  const { attack } = pending;
  const attackerName = targetName(attack.source);
  return (
    <>
      <p>
        <strong>{names[player]}</strong>, {attack.attacker === player && attack.source.kind === "creature" ? "your " : ""}{attackerName}{" "}
        {attack.source.kind === "king" ? "attacks" : `uses ${attack.ability} on`}{" "}
        {attack.targets.map((target) => `${targetName(target)} (-${damageTo(view, attack, target)})`).join(", ")}
      </p>
      {legal.map((action, i) => {
        if (action.type !== "respond") return null;
        const card = getCard(view.hand.find(({ id }) => id === action.card)!.cardId);
        if (card.kind !== "instant") return null;
        const effect = card.use.op === "shield" && action.protect
          ? ` on ${targetName(action.protect)}: ${damageTo(view, attack, action.protect)} becomes ${damageTo(view, attack, action.protect, card.use.options)}`
          : card.use.op === "boost" ? `: +${card.use.damage.amount} ${card.use.damage.type}` : "";
        return <button key={i} class="primary" data-answer onClick={() => onAction(action)}>{card.name}{effect} {paid(action.pay)}</button>;
      })}
      <button class="pass" data-answer onClick={() => onAction({ type: "pass" })}>Pass</button>
    </>
  );
}

function Payment({ resources, pay }: { resources: readonly ResourceInPlay[]; pay: readonly number[] }) {
  const cards = resources.filter(({ card }) => pay.includes(card.id)).map(({ card }) => getCard(card.cardId));
  return (
    <span class="cost">
      {cards.map((card, i) => card.kind === "resource" && (
        <span key={i} class="cost" title={card.name}>{card.gives.map((type, j) => <PipIcon key={j} type={type} />)}</span>
      ))}
    </span>
  );
}

interface ChoicesProps {
  view: PlayerView;
  legal: readonly Action[];
  selection: Selection;
  action: Action | null;
  ready: boolean;
  setSelection: (selection: Selection | null) => void;
  act: (action: Action) => void;
}

/** What to do with the selected card, creature or king. */
function Choices({ view, legal, selection, action, ready, setSelection, act }: ChoicesProps) {
  const { source } = selection;
  const instance = source.kind === "hand" ? view.hand.find(({ id }) => id === source.id)
    : source.kind === "creature" ? view.creatures.find(({ card }) => card.id === source.id)?.card : undefined;
  const card = instance && getCard(instance.cardId);
  const cost = action && costOf(view, action);
  const stolenFrom = selection.target?.kind === "creature" && source.kind === "creature" && action?.type === "useCreature" && action.ability?.enchantment
    ? view.creatures.find(({ card: one }) => one.id === (selection.target as { id: number }).id)?.enchantments ?? [] : [];

  const hint = useMemo(() => {
    if (action) return null;
    if (source.kind === "king") return "Choose an enemy next to your king.";
    if (source.kind === "creature") return selection.ability === undefined ? "Choose a space to move to, an ability, or both." : "Choose a target.";
    if (card?.kind === "creature") return "Choose a space next to your king.";
    if (card?.kind === "enchantment") return "Choose one of your creatures.";
    const picks = resourcePicks(view, selection);
    if (picks.mine && picks.theirs) return "Choose one of your resources and one of your opponent's.";
    if (picks.mine) return `Choose ${picks.mine} of your tapped resources.`;
    if (picks.theirs) return "Choose one of your opponent's resources.";
    return "Choose one of your tapped creatures.";
  }, [view, selection, action]);

  const types = source.kind === "king" && selection.target ? kingTypes(legal, selection) : [];
  const amounts = types.length > 0 ? kingAmounts(view, legal, selection) : [];

  return (
    <>
      <p><strong>{card?.name ?? "King's attack"}</strong> {hint}</p>

      {source.kind === "creature" && (
        <span class="group" role="group" aria-label="Abilities">
          {abilityOptions(view, legal, selection).map(({ index, name, now, elsewhere }) => (
            <button
              key={index}
              class={selection.ability === index ? "on" : ""}
              data-ability={index}
              aria-pressed={selection.ability === index}
              disabled={!now}
              title={now ? "" : elsewhere ? "Move closer first" : "Nothing to use it on, or not enough resources"}
              onClick={() => setSelection(selection.ability === index
                ? { ...selection, ability: undefined, target: undefined, enchantment: undefined, withBonus: false, pay: undefined }
                : chooseAbility(view, legal, selection, index))}
            >
              {name}{elsewhere && <small> (move first)</small>}
            </button>
          ))}
        </span>
      )}

      {selection.ability !== undefined && action && canAddBonus(view, legal, selection) && (
        <label>
          <input type="checkbox" checked={Boolean(selection.withBonus)}
            onChange={(event) => setSelection({ ...selection, withBonus: event.currentTarget.checked, pay: undefined })} />
          Add Shock
        </label>
      )}

      {stolenFrom.length > 1 && (
        <span class="group" role="group" aria-label="Enchantment to take">
          {stolenFrom.map(({ id, cardId }) => {
            const isOn = action?.type === "useCreature" && action.ability?.enchantment === id;
            return <button key={id} class={isOn ? "on" : ""} aria-pressed={isOn} onClick={() => setSelection({ ...selection, enchantment: id })}>{getCard(cardId).name}</button>;
          })}
        </span>
      )}

      {types.length > 0 && (
        <>
          <span class="group" role="group" aria-label="Damage type">
            {types.map((type) => (
              <button key={type} class={selection.damageType === type ? "on" : ""} aria-pressed={selection.damageType === type}
                onClick={() => setSelection(chooseKingTarget(view, legal, selection, selection.target!, type))}>
                {type}
              </button>
            ))}
          </span>
          <span class="group" role="group" aria-label="Damage">
            {amounts.map(({ amount, pay }) => {
              const isOn = JSON.stringify([...pay].sort()) === JSON.stringify([...(selection.pay ?? [])].sort());
              return <button key={amount} class={isOn ? "on" : ""} aria-pressed={isOn} onClick={() => setSelection({ ...selection, pay })}>{amount}</button>;
            })}
          </span>
        </>
      )}

      {cost && cost.pips.length > 0 && (
        <span class="price">Cost <CostView cost={cost} />{!ready && <em> Choose resources that match.</em>}</span>
      )}
      <button class="primary" data-confirm disabled={!ready} onClick={() => action && act(action)}>
        {source.kind === "hand" ? "Play" : action?.type === "useCreature" && !action.ability ? "Move" : "Use"}
      </button>
      <button data-cancel onClick={() => setSelection(null)}>Cancel</button>
    </>
  );
}
