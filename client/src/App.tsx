import { useEffect, useState } from "preact/hooks";
import { GAME_NAME, type Health } from "@last-liege/shared";
import { CardSheet } from "./screens/CardSheet.tsx";
import { LocalMatch } from "./screens/LocalMatch.tsx";

function Home() {
  const [status, setStatus] = useState("Connecting to the server...");

  useEffect(() => {
    fetch("/api/health")
      .then((res) => {
        if (!res.ok) throw new Error(`Status ${res.status}`);
        return res.json() as Promise<Health>;
      })
      .then(() => setStatus("Connected to the server"))
      .catch(() => setStatus("Can't reach the server"));
  }, []);

  return (
    <main class="home">
      <h1>{GAME_NAME}</h1>
      <p role="status">{status}</p>
      <p><a href="/local">Play on this screen</a></p>
      <p><a href="/cards">See all cards</a></p>
    </main>
  );
}

export function App() {
  switch (location.pathname) {
    case "/cards":
      return <CardSheet />;
    case "/local":
      return <LocalMatch />;
    default:
      return <Home />;
  }
}
