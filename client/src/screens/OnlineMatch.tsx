import { useEffect, useState } from "preact/hooks";
import type { EndReason, MatchMessage } from "@kingsbridge/shared";
import { MatchScreen } from "../match/MatchScreen.tsx";
import { send, type OnlineMatch as Current } from "../net.ts";

function outcome({ view, names, result }: MatchMessage): string {
  if (view.winner === null) return "The match was abandoned.";
  if (view.winner === "draw") return "Both kings have fallen: it's a draw.";
  const won = view.winner === view.you;
  const opponent = names[view.you === "A" ? "B" : "A"];
  const why: Record<EndReason, string> = {
    king: "",
    concede: won ? `${opponent} gave up.` : "You gave up.",
    away: won ? `${opponent} didn't come back.` : "You were away too long.",
    idle: won ? `${opponent} stopped playing.` : "You ran out of time too often.",
    abandoned: "",
  };
  return `${won ? "You win!" : `${opponent} wins.`} ${why[result!.reason]}`;
}

function Result({ message }: { message: MatchMessage }) {
  const { result, view, bot } = message;
  const asked = result!.rematch[view.you];
  const invited = result!.rematch[view.you === "A" ? "B" : "A"];
  return (
    <>
      <p class="result">{outcome(message)}</p>
      {result!.coins > 0 && <p class="coins">+{result!.coins} coins</p>}
      {invited && !asked && <p>Your opponent wants to play again.</p>}
      {result!.opponentLeft && !bot ? <p>Your opponent has left.</p> : (
        <button class="primary" disabled={asked} onClick={() => send({ type: "rematch" })}>{asked ? "Waiting for your opponent..." : "Play again"}</button>
      )}
      <button data-finish onClick={() => send({ type: "leaveMatch" })}>Done</button>
    </>
  );
}

/** The seconds until a moment, for a sentence that counts down. */
function useSeconds(until: number | null): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (until === null) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [until]);
  return until === null ? 0 : Math.max(0, Math.ceil((until - now) / 1000));
}

export function OnlineMatch({ match, connected }: { match: Current; connected: boolean }) {
  const { message } = match;
  const { view, names, result } = message;
  // After an action, wait for the server's answer before allowing another.
  const [sent, setSent] = useState<string | null>(null);
  const position = `${message.id}/${message.version}`;
  const away = useSeconds(match.opponentAway);
  useEffect(() => setSent(null), [match]);

  const notice = !connected ? "The connection was lost. Trying again..."
    : match.opponentAway !== null && !result ? `${names[view.you === "A" ? "B" : "A"]} lost the connection and has ${away} seconds to return.` : null;
  return (
    <MatchScreen
      view={view}
      legal={connected && sent !== position ? message.legal : []}
      names={names}
      bottom={view.you}
      log={match.log}
      floating={match.floating}
      clock={match.clock}
      notice={notice}
      result={result && <Result message={message} />}
      onAction={(action) => {
        setSent(position);
        send({ type: "action", match: message.id, version: message.version, action });
      }}
    />
  );
}
