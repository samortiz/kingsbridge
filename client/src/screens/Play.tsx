import { useState } from "preact/hooks";
import { BOT_DECKS, BOT_LEVELS, REWARDS, ROOM_CODE_LENGTH, type BotDeck, type LobbyMessage, type Me } from "@kingsbridge/shared";
import { useChosenDeck } from "../chosenDeck.ts";
import { DeckSelect } from "../components/DeckSelect.tsx";
import { Link, navigate } from "../router.tsx";
import { send, showError } from "../net.ts";

const BOT_DECK_NAMES: Record<BotDeck, string> = { starter: "A starter deck", strong: "A strong deck" };

/** Copying needs a secure page, which a LAN address isn't, so there is an old-fashioned way too. */
async function copy(text: string, input: HTMLInputElement | null): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    input?.select();
    if (!document.execCommand("copy")) showError("Copy the link yourself");
  }
}

function Room({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}/join/${code}`;
  return (
    <>
      <p>Waiting for your friend. The code is <strong class="code">{code}</strong></p>
      <label>Or send this link<input id="room-link" readOnly value={link} onFocus={(e) => e.currentTarget.select()} /></label>
      <div class="actions">
        <button class="primary" onClick={() => void copy(link, document.querySelector("#room-link")).then(() => setCopied(true))}>
          {copied ? "Copied" : "Copy link"}
        </button>
        <button onClick={() => send({ type: "leaveRoom" })}>Cancel</button>
      </div>
    </>
  );
}

export function Play({ me, lobby, joinCode = "" }: { me: Me; lobby: LobbyMessage | null; joinCode?: string }) {
  const [deck, setDeck] = useChosenDeck(me);
  const [code, setCode] = useState(joinCode);
  const [botDeck, setBotDeck] = useState<BotDeck>("starter");

  if (!deck) return <main class="page"><p>You have no complete deck. <Link to="/decks">Make one</Link> to play.</p></main>;

  return (
    <main class="page">
      <label class="deck-choice">
        Play with
        <DeckSelect me={me} deck={deck} onChange={setDeck} />
      </label>
      <div class="panels">
        <section class="panel">
          <h2>Play a friend</h2>
          {lobby?.room ? <Room code={lobby.room} /> : (
            <>
              <button class="primary" onClick={() => send({ type: "createRoom", deck })}>Create a room</button>
              <form
                class="inline"
                onSubmit={(event) => {
                  event.preventDefault();
                  send({ type: "joinRoom", code, deck });
                  if (joinCode) navigate("/");
                }}
              >
                <label>Room code<input value={code} required minLength={ROOM_CODE_LENGTH} maxLength={ROOM_CODE_LENGTH} autocomplete="off" autocapitalize="characters" onInput={(e) => setCode(e.currentTarget.value.toUpperCase())} /></label>
                <button class={joinCode ? "primary" : ""}>Join</button>
              </form>
            </>
          )}
        </section>

        <section class="panel">
          <h2>Online now</h2>
          {lobby?.outgoing && (
            <p>Waiting for {lobby.outgoing.name} to answer... <button onClick={() => send({ type: "cancelChallenge" })}>Cancel</button></p>
          )}
          <ul class="people">
            {lobby?.online.map(({ id, name, playing }) => (
              <li key={id}>
                <span>{name}</span>
                {playing ? <small>In a match</small>
                  : <button disabled={lobby.outgoing !== null} onClick={() => send({ type: "challenge", player: id, deck })}>Challenge</button>}
              </li>
            ))}
          </ul>
          {lobby?.online.length === 0 && <p class="muted">Nobody else is here right now.</p>}
          <label class="check">
            <input type="checkbox" checked={me.hidden} onChange={(e) => send({ type: "hide", hidden: e.currentTarget.checked })} />
            Hide me from this list
          </label>
        </section>

        <section class="panel">
          <h2>Play the computer</h2>
          <label>
            It plays with
            <select value={botDeck} onChange={(e) => setBotDeck(e.currentTarget.value as BotDeck)}>
              {BOT_DECKS.map((kind) => <option key={kind} value={kind}>{BOT_DECK_NAMES[kind]}</option>)}
            </select>
          </label>
          <div class="actions levels">
            {BOT_LEVELS.map((level) => (
              <button key={level} onClick={() => send({ type: "playBot", deck, level, botDeck })}>
                {level[0]!.toUpperCase() + level.slice(1)}
                <small>{REWARDS.computer[level][botDeck]} coins</small>
              </button>
            ))}
          </div>
          <p class="muted">The coins are for a win. A loss pays {REWARDS.computer.loss}.</p>
          <p class="muted">There is no clock, and you can come back to the match later.</p>
        </section>

        <section class="panel">
          <h2>One computer, two players</h2>
          <p><Link to="/local">Play on this screen</Link></p>
        </section>
      </div>
    </main>
  );
}
