import { LADDER, openTiers, REWARDS, type LadderOpponent, type LadderTier, type Me } from "@kingsbridge/shared";
import { useChosenDeck } from "../chosenDeck.ts";
import { Art } from "../components/Art.tsx";
import { DeckSelect } from "../components/DeckSelect.tsx";
import { PipIcon } from "../components/Symbols.tsx";
import { Link } from "../router.tsx";
import { send } from "../net.ts";

const LEVEL_NAMES = { easy: "Easy", normal: "Normal", hard: "Hard" } as const;

function Opponent({ opponent, tier, isBeaten, isOpen, deck }: { opponent: LadderOpponent; tier: LadderTier; isBeaten: boolean; isOpen: boolean; deck: number }) {
  const { id, name, motto, types, portrait } = opponent;
  const again = REWARDS.computer[tier.level][tier.level === "easy" ? "starter" : "strong"];
  return (
    <li class={`rung ${isBeaten ? "beaten" : ""} ${isOpen ? "" : "locked"}`} data-opponent={id}>
      <Art cardId={portrait} />
      <div class="about">
        <h3>{name} {types.map((type) => <PipIcon key={type} type={type} />)}</h3>
        <p class="muted">{motto}</p>
        <p>{isBeaten ? `Beaten. Another win pays ${again} coins.` : <><strong class="coins">{tier.reward} coins</strong> for the first win</>}</p>
      </div>
      <button class={isBeaten ? "" : "primary"} disabled={!isOpen} aria-label={`Fight ${name}`} onClick={() => send({ type: "playLadder", deck, opponent: id })}>
        {!isOpen ? "Locked" : isBeaten ? "Again" : "Fight"}
      </button>
    </li>
  );
}

/** Named computer opponents, one tier after the other. */
export function Ladder({ me }: { me: Me }) {
  const [deck, setDeck] = useChosenDeck(me);
  const open = openTiers(me.ladder);
  const all = LADDER.flatMap(({ opponents }) => opponents);
  const beaten = all.filter(({ id }) => me.ladder.includes(id)).length;
  if (!deck) return <main class="page"><p>You have no complete deck. <Link to="/decks">Make one</Link> to play.</p></main>;
  return (
    <main class="page ladder">
      <h1>The ladder</h1>
      <p>{beaten === all.length ? "You have beaten everyone. The throne is yours!" : `${beaten} of ${all.length} beaten. Beat everyone in a tier to open the next one.`}</p>
      <label class="deck-choice">Play with <DeckSelect me={me} deck={deck} onChange={setDeck} /></label>
      {LADDER.map((tier, i) => (
        <section key={tier.name} class="panel" aria-label={tier.name}>
          <h2>{i + 1}. {tier.name} <small>{LEVEL_NAMES[tier.level]}</small></h2>
          <ul>
            {tier.opponents.map((opponent) => (
              <Opponent key={opponent.id} opponent={opponent} tier={tier} deck={deck} isBeaten={me.ladder.includes(opponent.id)} isOpen={i < open} />
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
