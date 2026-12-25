import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { GAME_NAME, type Me } from "@kingsbridge/shared";
import { chosenDeck } from "./chosenDeck.ts";
import { ActionButton } from "./components/ActionButton.tsx";
import { DeckSelect } from "./components/DeckSelect.tsx";
import { begin, send, signOut, useNet, type NetState } from "./net.ts";
import { Link, navigate, usePath } from "./router.tsx";
import { CardSheet } from "./screens/CardSheet.tsx";
import { CollectionScreen } from "./screens/CollectionScreen.tsx";
import { Decks } from "./screens/Decks.tsx";
import { Ladder } from "./screens/Ladder.tsx";
import { LocalMatch } from "./screens/LocalMatch.tsx";
import { OnlineMatch } from "./screens/OnlineMatch.tsx";
import { Play } from "./screens/Play.tsx";
import { Shop } from "./screens/Shop.tsx";
import { SignIn } from "./screens/SignIn.tsx";
import { StarterChoice } from "./screens/StarterChoice.tsx";

const TABS = [["/", "Play"], ["/ladder", "Ladder"], ["/decks", "Decks"], ["/collection", "Cards"], ["/shop", "Shop"]] as const;

/** False while the server still runs an older version than this page. */
const hasLadder = (me: Me): boolean => Array.isArray(me.ladder);

/** Someone wants to play. The deck picked here is only for this match. */
function ChallengeNotice({ me, id, name }: { me: Me; id: number; name: string }) {
  const [picked, setPicked] = useState<number | null>(null);
  const deck = picked ?? chosenDeck(me);
  return (
    <div class="notice challenge" role="alert">
      <span><strong>{name}</strong> challenges you to a match.</span>
      {deck ? <label>Play with <DeckSelect me={me} deck={deck} onChange={setPicked} /></label> : <span>You need a complete deck to accept.</span>}
      <button class="primary" disabled={!deck} onClick={() => send({ type: "answerChallenge", player: id, deck })}>Accept</button>
      <button onClick={() => send({ type: "answerChallenge", player: id, deck: null })}>Decline</button>
    </div>
  );
}

function Shell({ me, net, path, children }: { me: Me; net: NetState; path: string; children: ComponentChildren }) {
  return (
    <>
      <header class="top">
        <strong>{GAME_NAME}</strong>
        <nav>{TABS.filter(([to]) => to !== "/ladder" || hasLadder(me)).map(([to, name]) => <Link key={to} to={to} current={to === path}>{name}</Link>)}</nav>
        <span class="coins" title="Coins">{me.coins} coins</span>
        <span class="player">{me.name}</span>
        <ActionButton onClick={signOut}>Sign out</ActionButton>
      </header>
      {!net.connected && <p class="notice" role="alert">Connecting to the server...</p>}
      {net.lobby?.incoming.map(({ id, name }) => (
        <ChallengeNotice key={id} me={me} id={id} name={name} />
      ))}
      {children}
    </>
  );
}

function Online({ net, path }: { net: NetState; path: string }) {
  const { me } = net;
  if (me === undefined) return <main class="page"><p>Loading...</p></main>;
  if (me === null) return <SignIn />;
  if (net.match) return <OnlineMatch me={me} match={net.match} connected={net.connected} />;
  if (!me.starter) return <StarterChoice />;

  const joinCode = /^\/join\/(\w+)$/.exec(path)?.[1]?.toUpperCase();
  const screen =
    path === "/decks" ? <Decks me={me} />
    : path === "/ladder" && hasLadder(me) ? <Ladder me={me} />
    : path === "/collection" ? <CollectionScreen me={me} />
    : path === "/shop" ? <Shop me={me} />
    : path === "/" || joinCode ? <Play me={me} lobby={net.lobby} joinCode={joinCode} />
    : <main class="page"><h1>There is nothing here</h1><button onClick={() => navigate("/")}>Go to the start</button></main>;
  return <Shell me={me} net={net} path={path}>{screen}</Shell>;
}

export function App() {
  const net = useNet();
  const path = usePath();
  // These two work without the server.
  const isOffline = path === "/local" || path === "/cards";
  useEffect(() => {
    if (!isOffline && net.me === undefined) void begin();
  }, [isOffline]);

  return (
    <>
      {path === "/local" ? <LocalMatch /> : path === "/cards" ? <CardSheet /> : <Online net={net} path={path} />}
      {net.error && <p class="toast" role="alert">{net.error}</p>}
    </>
  );
}
