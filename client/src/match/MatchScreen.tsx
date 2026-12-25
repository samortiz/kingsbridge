import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import {
  damageTo, getCard, opponentOf, previewDamage, sameTarget,
  type Action, type CardInstance, type Creature, type PlayerId, type PlayerView, type ResourceInPlay, type TargetRef,
} from "@kingsbridge/shared";
import { CardView, CreatureView } from "../components/CardView.tsx";
import { Dialog } from "../components/Dialog.tsx";
import { CostView, PipIcon } from "../components/Symbols.tsx";
import { AbilityMenu } from "./AbilityMenu.tsx";
import { AnswerPopup } from "./AnswerPopup.tsx";
import { Board } from "./Board.tsx";
import { useFit } from "./fit.ts";
import type { Floating } from "./floating.ts";
import { COMPACT, LOW, NO_HOVER, useMedia, useWakeLock } from "../screen.ts";
import { playCall, SoundButton } from "../sound.tsx";
import { Resources } from "./Resources.tsx";
import { AbilityLine, SmallCard } from "./SmallCard.tsx";
import { targetName, TurnBanner } from "./TurnBanner.tsx";
import {
  abilityOptions, actionFor, aim, canAddBonus, chooseAbility, chooseBonus, chooseSpace, chooseTarget, chosenAbility, costOf,
  draftFor, isPaid, isPickable, isUsable, jumpFor, kingAmounts, kingTypes, needsConfirming, onlyAction, pickResource, quickAbility, resourcePicks, select, selectKing,
  spacesFor, targetsFor, toggleKingResource,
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
  /** Two people share this screen, so "you" would be unclear. */
  oneScreen?: boolean;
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

/** Milliseconds before the only possible action is done. */
const FORCED_DELAY = 700;
/** Milliseconds a finger has to stay on a card to read it. */
const HOLD_TIME = 450;

export function MatchScreen(props: MatchProps) {
  const { view, legal, names, bottom, covered } = props;
  // A choice only means something in the position it was made in, so it is forgotten as soon as that changes.
  const [chosen, setChosen] = useState<{ selection: Selection; view: PlayerView } | null>(null);
  const selection = chosen?.view === view ? chosen.selection : null;
  const setSelection = (next: Selection | null) => setChosen(next && { selection: next, view });
  // Cards being read, by id. A clicked card comes back after pointing at others.
  const [pointed, setPointed] = useState<number | null>(null);
  const [clicked, setClicked] = useState<number | null>(null);
  /** The card shown on top of everything, where there is no panel for it. */
  const [reading, setReading] = useState<Creature | CardInstance | null>(null);
  const [menu, setMenu] = useState(false);
  const isCompact = useMedia(COMPACT);
  const isLow = useMedia(LOW);
  const hasMenuButton = isCompact || isLow;
  const noHover = useMedia(NO_HOVER);
  useWakeLock();
  // In the hand, or offered by Salvage.
  const main = useRef<HTMLElement>(null);
  useFit(main, ".hand-card", [view, covered === undefined]);
  const find = (id: number | null) =>
    view.creatures.find(({ card }) => card.id === id) ?? view.hand.find((card) => card.id === id)
    ?? (view.pending?.type === "salvage" ? view.pending.cards?.find((card) => card.id === id) : undefined);
  const looking = find(pointed) ?? find(clicked);
  const pointing = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(pointing.current), []);
  /** Waits a moment, so that crossing other cards on the way to the panel doesn't replace what is in it. */
  const look = (id: number | null) => {
    clearTimeout(pointing.current);
    // A finger can't point: cards are read by tapping them. Browsers may still report it when a card moves under the last tap.
    if (noHover) return;
    pointing.current = setTimeout(() => {
      if (id !== null) setPointed(id);
      else if (find(clicked)) setPointed(null);
    }, 150);
  };
  const keep = (id: number) => {
    clearTimeout(pointing.current);
    setPointed(null);
    setClicked(id);
  };
  const player = view.you;
  const isWaiting = !props.oneScreen && !view.winner && !props.result && view.toAct !== player;
  const call = view.pending?.type === "attack" ? "instant" : "turn";
  const wasWaiting = useRef(isWaiting);
  useEffect(() => {
    if (wasWaiting.current && !isWaiting && !view.winner && !props.result) playCall(call);
    wasWaiting.current = isWaiting;
  }, [isWaiting]);
  const options = covered ? [] : legal;
  const read = isCompact || noHover ? setReading : undefined;

  useLayoutEffect(() => {
    // There is no panel here, only a Read button for the last card.
    if (isCompact) {
      // Or the button would come back a moment after the move, and the board would shrink.
      clearTimeout(pointing.current);
      setPointed(null);
      setClicked(null);
    }
  }, [view]);

  const act = (action: Action) => {
    setSelection(null);
    props.onAction(action);
  };
  /** Does what was chosen as soon as it is complete and clear, or else shows it with a button. */
  const go = (next: Selection) => {
    const action = actionFor(view, options, next);
    if (action && !needsConfirming(view, options, next) && isPaid(view, action)) act(action);
    else setSelection(next);
  };

  // Nothing left to choose: go on, after a moment to see what happened.
  const [forced] = options.length === 1 && ["draw", "keep", "pass"].includes(options[0]!.type) ? options : [];
  useEffect(() => {
    if (!forced || view.winner || props.result) return;
    const timer = setTimeout(() => act(forced), FORCED_DELAY);
    return () => clearTimeout(timer);
  }, [view, Boolean(forced)]);

  // Holding a finger on a card opens it, because a tap may play it.
  const holding = useRef<ReturnType<typeof setTimeout>>(undefined);
  const wasHeld = useRef(false);
  const stopHolding = () => clearTimeout(holding.current);
  useEffect(() => stopHolding, []);
  const onHold = (event: PointerEvent) => {
    stopHolding();
    wasHeld.current = false;
    if (event.pointerType === "mouse" || covered) return;
    const item = (event.target as Element).closest<HTMLElement>("[data-card], [data-creature]");
    const held = find(Number(item?.dataset.card ?? item?.dataset.creature ?? NaN));
    if (!held) return;
    holding.current = setTimeout(() => {
      wasHeld.current = true;
      setReading(held);
    }, HOLD_TIME);
  };
  const onClickAfterHold = (event: Event) => {
    if (!wasHeld.current) return;
    wasHeld.current = false;
    event.stopPropagation();
    event.preventDefault();
  };

  /** A click on nothing in particular cancels. Buttons decide for themselves. */
  const onBackground = (event: Event) => {
    if (selection && !(event.target as Element).closest("button, input, label, dialog, .ability-menu")) setSelection(null);
  };

  const action = selection && actionFor(view, options, selection);
  const ready = action !== null && isPaid(view, action);
  // Its price is shown, and can be paid differently, before the last choice is made.
  const draft = selection && draftFor(view, options, selection);
  const paying = draft && "pay" in draft ? draft.pay : [];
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
    if (!isUsable(options, source)) return setSelection(null);
    // From a chosen ability back to all of them.
    if (same) return setSelection(selection.ability === undefined ? null : select(source));
    const only = onlyAction(options, source);
    if (only) return act(only);
    setSelection(source.kind === "king" ? selectKing(view, options) : select(source));
  };

  const targets = selection ? targetsFor(view, options, selection) : [];
  const isCreature = selection?.source.kind === "creature";
  /** Where the creature would be for each target. */
  const aims = isCreature ? targets.map((target) => ({ target, aimed: aim(view, options, selection, target) })) : [];
  const targetsNow = aims.filter(({ aimed }) => aimed.space === selection?.space).map(({ target }) => target);
  const onPiece = (ref: TargetRef) => {
    const creature = ref.kind === "creature" ? view.creatures.find(({ card }) => card.id === ref.id)! : null;
    if (creature) keep(creature.card.id);
    if (selection && targets.some((target) => sameTarget(target, ref))) {
      if (selection.source.kind === "king") return go({ ...selection, target: ref });
      // For an area, or something without a target, the action is already complete, and this is the click that starts it.
      if (action && ready && !selection.target && targetsNow.some((target) => sameTarget(target, ref))) return act(action);
      return go(chooseTarget(view, options, selection, ref));
    }
    if (!creature) {
      if (ref.kind === "king" && ref.player === player) pick({ kind: "king" });
      else setSelection(null);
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
    if (isPickable(view, selection, resource)) return go(pickResource(view, selection, id));
    if (selection.source.kind === "king") return setSelection(toggleKingResource(options, selection, resource));
    const pay = paying.includes(id) ? paying.filter((one) => one !== id) : [...paying, id];
    setSelection({ ...selection, pay });
  };
  const isActive = (resource: ResourceInPlay) => {
    if (!selection) return false;
    if (isPickable(view, selection, resource)) return true;
    const mine = view.me.resources.includes(resource);
    const hasPrice = draft && "pay" in draft && (draft.type === "kingAttack" || (costOf(view, draft)?.pips.length ?? 0) > 0);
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
          <span class="discarded">{state.resourceDeckCount} resources to come</span>
          <span class="discarded">{state.discard.length} discarded</span>
          {state.hasDrawn && <span class="badge">Has drawn</span>}
        </div>
        <Resources
          resources={state.resources}
          isActive={isActive}
          marked={[...(selection?.choose ?? []), ...paying]}
          onClick={onResource}
        />
        {hasMenuButton && owner !== bottom && <button class="menu-button" onClick={() => setMenu(true)}>Menu</button>}
      </section>
    );
  };

  const selected: TargetRef | undefined =
    selection?.source.kind === "creature" ? { kind: "creature", id: selection.source.id }
    : selection?.source.kind === "king" ? { kind: "king", player }
    : undefined;
  const previews = attack
    ? attack.targets.map((target) => ({ target, amount: damageTo(view, attack, target) }))
    : action ? previewDamage(view, player, action, view.me.resources)
    : selection?.source.kind === "king" ? targets.flatMap((target) => {
      const possible = actionFor(view, options, { ...selection, target });
      return possible ? previewDamage(view, player, possible, view.me.resources) : [];
    })
    : aims.flatMap(({ target, aimed }) => {
      const possible = actionFor(view, options, aimed);
      return possible ? previewDamage(view, player, possible, view.me.resources).filter((hit) => sameTarget(hit.target, target)) : [];
    });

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

  const choosing = !props.result && !view.winner && !view.pending ? selection : null;
  const hasMenu = choosing?.source.kind === "creature" && choosing.ability === undefined;
  const selectedCreature = hasMenu ? view.creatures.find(({ card }) => sameTarget(selected!, { kind: "creature", id: card.id })) : undefined;
  const readButton = isCompact && looking && !covered && <button data-read onClick={() => setReading(looking)}>Read {nameOf(looking)}</button>;

  const isPlaying = !props.result && !view.winner;
  const banner = isPlaying && <TurnBanner view={view} names={names} oneScreen={Boolean(props.oneScreen)} clock={props.clock != null && <Clock until={props.clock} />} />;
  const uncover = covered && <button class="primary" data-confirm onClick={covered.onUncover}>Show my hand</button>;
  const pending = <Pending {...props} onAction={act} onLook={look} onRead={read} />;
  const draw = (
    <button class="primary" data-draw onClick={() => act({ type: "draw" })}>
      Draw {view.me.drawCount} and end your round
    </button>
  );
  // With a panel beside the board, these are in the corner of the board instead, close to the hand.
  const isAnswering = !isCompact && isPlaying && legal.length > 0 && (view.pending?.type === "attack" || view.pending?.type === "raise");
  const canDraw = isPlaying && !covered && legal.length > 0 && !view.pending && !selection;

  const controls = (
    <section class={`controls player-${player}`} aria-live="polite">
      {props.notice && <p class="notice" role="alert">{props.notice}</p>}
      {!isAnswering && banner}
      {!isPlaying ? null
        : covered ? isCompact && uncover
        : legal.length === 0 || isAnswering ? null
        : view.pending ? pending
        : selection ? (
          <Choices view={view} legal={options} selection={selection} action={action} draft={draft} ready={ready} setSelection={setSelection} act={act} />
        ) : (
          <>
            <p class="hint">{forced ? "No moves left. Your round ends by itself." : `Choose a card, a creature or your king.${noHover ? " Hold one to read it." : ""}`}</p>
            {isCompact && draw}
          </>
        )}
      {readButton}
    </section>
  );

  return (
    <main class={`match ${bottom === "B" ? "turned" : ""} ${isWaiting ? "waiting" : ""} ${selection ? "choosing" : ""}`} ref={main} onClick={onBackground}
      onPointerDown={onHold} onPointerUp={stopHolding} onPointerCancel={stopHolding} onClickCapture={onClickAfterHold}
      onContextMenu={(event) => noHover && event.preventDefault()}>
      <div class="table">
        {side(opponentOf(bottom))}
        <Board
          view={view}
          names={names}
          bottom={bottom}
          spaces={selection ? spacesFor(view, options, selection) : new Map()}
          targets={targets}
          far={isCreature && !selection.space ? targets.filter((target) => !targetsNow.includes(target)) : []}
          previews={previews}
          selected={selected}
          chosen={{ space: selection?.space, target: selection?.target }}
          usable={(ref) =>
            !selection && (ref.kind === "king" ? ref.player === player && isUsable(options, { kind: "king" }) : isUsable(options, { kind: "creature", id: ref.id }))}
          floating={props.floating}
          asking={Boolean(selection?.asking)}
          onSpace={(space) => selection && go(chooseSpace(view, options, selection, selection.space === space ? undefined : space))}
          onPiece={onPiece}
          onLook={look}
        />
        {selectedCreature && (
          <AbilityMenu
            name={nameOf(selectedCreature)}
            creature={selectedCreature.card.id}
            options={abilityOptions(view, options, choosing!)}
            onChoose={(index) => go(quickAbility(view, options, choosing!, index))}
            onMoveFirst={(index) => setSelection({ ...chooseAbility(choosing!, index), moving: true })}
          />
        )}
        {isAnswering ? <AnswerPopup view={view}>{banner}{uncover || pending}</AnswerPopup>
          : !isCompact && isPlaying && (covered || canDraw) && <div class="board-corner">{uncover || draw}</div>}
        {side(bottom)}

        {isCompact && controls}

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
                onClick={(event) => {
                  // The second click of a double click would land on whatever card is here next.
                  if (event.detail > 1) return;
                  keep(instance.id);
                  if (isCompact && !isUsable(options, source)) setReading(instance);
                  pick(source);
                }}
                onPointerEnter={() => look(instance.id)}
                onPointerLeave={() => look(null)}
                onFocus={() => look(instance.id)}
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
          {controls}
          <div class="detail">{looking && !covered ? <Detail of={looking} /> : <p>{noHover ? "Tap a card or creature to read it here." : "Point at a card or creature to read it here. Click it to keep it here."}</p>}</div>
          <Log lines={props.log} />
          {!isLow && <div class="actions">{buttons}</div>}
        </aside>
      )}
      {!isPlaying && (
        <section class={`game-over ${view.winner === player || (props.oneScreen && view.winner !== "draw") ? "won" : ""}`} role="alertdialog" aria-label="Game over">
          {props.result ?? <Result {...props} />}
        </section>
      )}
      {hasMenuButton && menu && (
        <Dialog label="Menu" onClose={() => setMenu(false)} actions={buttons}><Log lines={props.log} /></Dialog>
      )}
      {reading && <Dialog label={nameOf(reading)} onClose={() => setReading(null)}><Detail of={reading} /></Dialog>}
    </main>
  );
}

const cardOf = (of: Creature | CardInstance) => getCard(("card" in of ? of.card : of).cardId);
const nameOf = (of: Creature | CardInstance) => cardOf(of).name;

const Detail = ({ of }: { of: Creature | CardInstance }) => ("card" in of ? <CreatureView creature={of} /> : <CardView card={cardOf(of)} />);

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
  onLook: (id: number | null) => void;
  /** Where cards can't be read by pointing at them. */
  onRead?: (card: CardInstance) => void;
}) {
  const { pending } = view;
  const paid = (pay: number[]) => <Payment resources={view.me.resources} pay={pay} />;

  if (pending?.type === "salvage") {
    return (
      <div class="salvage">
        <div class="offers">
          {pending.cards?.map((card) => (
            <div key={card.id} class="offer">
              <button
                class="hand-card usable"
                data-answer
                onClick={() => onAction({ type: "keep", card: card.id })}
                onPointerEnter={() => onLook(card.id)}
                onPointerLeave={() => onLook(null)}
                onFocus={() => onLook(card.id)}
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
        <p>Your {targetName(view, names, { kind: "creature", id: pending.creature })} was killed. Bring it back?</p>
        {raise && <button class="primary" data-answer onClick={() => onAction(raise)}>Bring it back {paid(raise.pay)}</button>}
        <button data-answer onClick={() => onAction({ type: "pass" })}>Let it die</button>
      </>
    );
  }

  if (pending?.type !== "attack") return null;
  const { attack } = pending;
  const offered = new Set<string>();
  return (
    <>
      {legal.map((action, i) => {
        if (action.type !== "respond") return null;
        // Copies of a card do the same, so one button is enough.
        const same = JSON.stringify([view.hand.find(({ id }) => id === action.card)!.cardId, action.protect, action.pay]);
        if (offered.has(same)) return null;
        offered.add(same);
        const card = getCard(view.hand.find(({ id }) => id === action.card)!.cardId);
        if (card.kind !== "instant") return null;
        const effect = card.use.op === "shield" && action.protect
          ? ` on ${targetName(view, names, action.protect)}: ${damageTo(view, attack, action.protect)} becomes ${damageTo(view, attack, action.protect, card.use.options)}`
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
  /** The action so far, for its price. */
  draft: Action | null;
  ready: boolean;
  setSelection: (selection: Selection | null) => void;
  act: (action: Action) => void;
}

/** What to do with the selected card, creature or king. */
function Choices({ view, legal, selection, action, draft, ready, setSelection, act }: ChoicesProps) {
  const { source } = selection;
  const instance = source.kind === "hand" ? view.hand.find(({ id }) => id === source.id)
    : source.kind === "creature" ? view.creatures.find(({ card }) => card.id === source.id)?.card : undefined;
  const card = instance && getCard(instance.cardId);
  const cost = draft && costOf(view, draft);
  const ability = chosenAbility(view, selection);
  const jump = source.kind === "creature" && !ability ? jumpFor(view, legal, selection) : undefined;
  const stolenFrom = selection.target?.kind === "creature" && source.kind === "creature" && action?.type === "useCreature" && action.ability?.enchantment
    ? view.creatures.find(({ card: one }) => one.id === (selection.target as { id: number }).id)?.enchantments ?? [] : [];

  const hint = useMemo(() => {
    if (selection.asking) return "Click the space to move to.";
    if (selection.moving && !selection.space) return "Click the space to move to first.";
    if (ability && action && !selection.target) return "Press Use, or click a target.";
    if (action) return null;
    if (source.kind === "king") return selection.pay?.length ? "Click an enemy next to your king to attack it. Click resources to use more or fewer." : "Choose resources to attack with.";
    if (source.kind === "creature") return ability ? "Click a target. With a dashed line: it moves closer first." : "Choose an ability, or click a space to move there.";
    if (card?.kind === "creature") return "Click a space next to your king.";
    if (card?.kind === "enchantment") return "Click one of your creatures.";
    const picks = resourcePicks(view, selection);
    if (picks.mine && picks.theirs) return "Choose one of your resources and one of your opponent's.";
    if (picks.mine) return `Choose ${picks.mine} of your tapped resources.`;
    if (picks.theirs) return "Choose one of your opponent's resources.";
    return "Click one of your tapped creatures.";
  }, [view, selection, action]);

  const types = source.kind === "king" ? kingTypes(legal, selection) : [];
  const amounts = types.length > 0 ? kingAmounts(view, legal, selection) : [];

  return (
    <>
      <p><strong>{card?.name ?? "King's attack"}</strong> {hint}</p>

      {ability && <span class="price"><strong>{ability.name}</strong> <AbilityLine ability={ability} /></span>}

      {canAddBonus(legal, selection) && (
        <label>
          <input type="checkbox" checked={Boolean(selection.withBonus)}
            onChange={(event) => setSelection(chooseBonus(view, legal, selection, event.currentTarget.checked))} />
          Add Shock
        </label>
      )}

      {stolenFrom.length > 1 && (
        <span class="group" role="group" aria-label="Enchantment to take">
          {stolenFrom.map(({ id, cardId }) => {
            const isOn = action?.type === "useCreature" && action.ability?.enchantment === id;
            return <button key={id} class={isOn ? "on" : ""} aria-pressed={isOn} onClick={() => act(actionFor(view, legal, { ...selection, enchantment: id })!)}>{getCard(cardId).name}</button>;
          })}
        </span>
      )}

      {types.length > 0 && (
        <>
          <span class="group" role="group" aria-label="Damage type">
            {types.map((type) => (
              <button key={type} class={selection.damageType === type ? "on" : ""} aria-pressed={selection.damageType === type}
                onClick={() => setSelection(selectKing(view, legal, type))}>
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
        <span class="price">Cost <CostView cost={cost} />{!isPaid(view, draft!) && <em> Choose resources that match.</em>}</span>
      )}
      {action && (
        <button class="primary" data-confirm disabled={!ready} onClick={() => act(action)}>{source.kind === "hand" ? "Play" : "Use"}</button>
      )}
      {jump && <span class="price"><strong>{jump.name}</strong> <AbilityLine ability={jump} /> to a yellow space</span>}
      <button data-cancel onClick={() => setSelection(null)}>Cancel</button>
    </>
  );
}
