import { useSyncExternalStore } from "preact/compat";
import type { ClientMessage, LobbyMessage, MatchMessage, Me, PackResult, ServerMessage } from "@kingsbridge/shared";
import { playSounds } from "./sound.tsx";
import { floatingNumbers, type Floating } from "./match/floating.ts";

// The browser's side of the server: who is signed in, the lobby, and the current match.

export interface OnlineMatch {
  message: MatchMessage;
  log: string[];
  floating: Floating[];
  /** Deadlines in this computer's time. */
  clock: number | null;
  opponentAway: number | null;
}

export interface NetState {
  /** Undefined until the server has answered, null when signed out. */
  me: Me | null | undefined;
  connected: boolean;
  lobby: LobbyMessage | null;
  match: OnlineMatch | null;
  /** The last refusal, shown for a while. */
  error: string | null;
}

let state: NetState = { me: undefined, connected: false, lobby: null, match: null, error: null };
const listeners = new Set<() => void>();

function update(change: Partial<NetState>): void {
  state = { ...state, ...change };
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useNet = (): NetState => useSyncExternalStore(subscribe, () => state);

let errorTimer = 0;
export function showError(error: string): void {
  clearTimeout(errorTimer);
  update({ error });
  errorTimer = window.setTimeout(() => update({ error: null }), 6000);
}

// Requests

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error("Can't reach the server");
  }
  const answer = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    if (res.status === 401 && state.me) signedOut();
    throw new Error(answer.error ?? "Something went wrong on the server");
  }
  return answer;
}

/** Sends a change that answers with the player's new data. Throws an Error that can be shown. */
export async function change(method: string, path: string, body?: unknown): Promise<Me> {
  const me = await request<Me>(method, path, body);
  update({ me });
  return me;
}

export async function buyPack(): Promise<PackResult> {
  const result = await request<PackResult>("POST", "/shop/pack", {});
  update({ me: result.me });
  return result;
}

export const needsInvite = (): Promise<boolean> => request<{ needed: boolean }>("GET", "/invite").then(({ needed }) => needed);

export async function signIn(path: "/login" | "/register", body: Record<string, string>): Promise<void> {
  await change("POST", path, body);
  connect();
}

export async function signOut(): Promise<void> {
  await request("POST", "/logout", {});
  signedOut();
}

function signedOut(): void {
  const old = socket;
  socket = null;
  old?.close();
  update({ me: null, connected: false, lobby: null, match: null });
}

/** Finds out who is signed in, then connects. Keeps trying while the server can't be reached. */
export async function begin(): Promise<void> {
  const res = await fetch("/api/me").catch(() => null);
  if (res?.ok) {
    update({ me: (await res.json()) as Me });
    connect();
  } else if (res?.status === 401) update({ me: null });
  else {
    showError("Can't reach the server. Trying again...");
    setTimeout(() => void begin(), 3000);
  }
}

// The live connection

const SIGNED_OUT = 4001;
let socket: WebSocket | null = null;
let tries = 0;

function connect(): void {
  const mine = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
  socket = mine;
  mine.onopen = () => {
    tries = 0;
    update({ connected: true });
  };
  mine.onmessage = ({ data }) => {
    if (mine === socket) receive(JSON.parse(String(data)) as ServerMessage);
  };
  mine.onclose = ({ code }) => {
    if (mine !== socket) return;
    if (code === SIGNED_OUT) return signedOut();
    update({ connected: false });
    // Quickly at first, then every 8 seconds.
    setTimeout(() => {
      if (mine === socket) connect();
    }, Math.min(8000, 500 * 2 ** tries++));
  };
}

/** Replaces the connection at once, instead of waiting to find out that it is dead. */
function reconnect(): void {
  const old = socket;
  if (!old) return;
  tries = 0;
  update({ connected: false });
  connect();
  old.close();
}

// Phones freeze pages that aren't visible and drop their connections, often without telling the page.
let hiddenSince = 0;
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") hiddenSince = Date.now();
  else if (socket?.readyState !== WebSocket.OPEN || Date.now() - hiddenSince > 10_000) reconnect();
});
// From Wi-Fi to mobile data, or back from a page further on.
window.addEventListener("online", reconnect);
window.addEventListener("pageshow", ({ persisted }) => persisted && reconnect());

export function send(message: ClientMessage): void {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  else showError("Not connected. Trying again...");
}

function receive(message: ServerMessage): void {
  switch (message.type) {
    case "me":
      return update({ me: message.me });
    case "lobby":
      return update({ lobby: message });
    case "error":
      return showError(message.message);
    case "noMatch":
      return update({ match: null });
    case "match": {
      const before = state.match?.message.id === message.id ? state.match : null;
      // News about the connection doesn't change the position, so keep the same view and any choices being made.
      const isSame = before?.message.version === message.version;
      const now = Date.now();
      playSounds(message.events, message.view.you);
      return update({
        match: {
          message: isSame ? { ...message, view: before!.message.view, legal: before!.message.legal } : message,
          log: message.fresh || !before ? message.log : [...before.log, ...message.log].slice(-200),
          floating: isSame ? before!.floating : before ? floatingNumbers(message.events, before.message.view) : [],
          clock: message.clock === null ? null : now + message.clock,
          opponentAway: message.opponentAway === null ? null : now + message.opponentAway,
        },
      });
    }
  }
}
