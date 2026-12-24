import { useEffect, useState } from "preact/hooks";
import { GAME_NAME, type Health } from "@last-liege/shared";

export function App() {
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
    <main>
      <h1>{GAME_NAME}</h1>
      <p role="status">{status}</p>
    </main>
  );
}
