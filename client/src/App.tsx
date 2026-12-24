import type { ComponentChildren } from "preact";
import { useEffect } from "preact/hooks";
import { GAME_NAME, type Me } from "@last-liege/shared";
import { chosenDeck } from "./chosenDeck.ts";
import { ActionButton } from "./components/ActionButton.tsx";
import { begin, send, signOut, useNet, type NetState } from "./net.ts";
import { Link, navigate, usePath } from "./router.tsx";
import { CardSheet } from "./screens/CardSheet.tsx";
import { CollectionScreen } from "./screens/CollectionScreen.tsx";
import { Decks } from "./screens/Decks.tsx";
import { LocalMatch } from "./screens/LocalMatch.tsx";
import { OnlineMatch } from "./screens/OnlineMatch.tsx";
import { Play } from "./screens/Play.tsx";
import { Shop } from "./screens/Shop.tsx";
import { SignIn } from "./screens/SignIn.tsx";
import { StarterChoice } from "./screens/StarterChoice.tsx";

const TABS = [["/", "Play"], ["/decks", "Decks"], ["/collection", "Cards"], ["/shop", "Shop"]] as const;

function Shell({ me, net, path, children }: { me: Me; net: NetState; path: string; children: ComponentChildren }) {
  return (
    <>
      <header class="top">
        <strong>{GAME_NAME}</strong>
        <nav>{TABS.map(([to, name]) => <Link key={to} to={to} current={to === path}>{name}</Link>)}</nav>
        <span class="coins" title="Coins">{me.coins} coins</span>
        <span class="player">{me.name}</span>
        <ActionButton onClick={signOut}>Sign out</ActionButton>
      </header>
      {!net.connected && <p class="notice" role="alert">Connecting to the server...</p>}
      {net.lobby?.incoming.map(({ id, name }) => (
        <div key={id} class="notice" role="alert">
          <strong>{name}</strong> challenges you to a match.
          <button class="primary" onClick={() => send({ type: "answerChallenge", player: id, deck: chosenDeck(me) })}>Accept</button>
          <button onClick={() => send({ type: "answerChallenge", player: id, deck: null })}>Decline</button>
        </div>
      ))}
      {children}
    </>
  );
}

function Online({ net, path }: { net: NetState; path: string }) {
  const { me } = net;
  if (me === undefined) return <main class="page"><p>Loading...</p></main>;
  if (me === null) return <SignIn />;
  if (net.match) return <OnlineMatch match={net.match} connected={net.connected} />;
  if (!me.starter) return <StarterChoice />;

  const joinCode = /^\/join\/(\w+)$/.exec(path)?.[1]?.toUpperCase();
  const screen =
    path === "/decks" ? <Decks me={me} />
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
