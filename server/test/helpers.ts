import type { AddressInfo } from "node:net";
import { WebSocket } from "ws";
import { STARTER_DECKS, type ClientMessage, type LobbyMessage, type MatchMessage, type Me, type ServerMessage } from "@last-liege/shared";
import { createGameServer, type GameServer } from "../src/app.ts";
import { openDatabase } from "../src/db.ts";
import type { LobbyOptions } from "../src/lobby.ts";
import type { Settings } from "../src/settings.ts";
import type { Store } from "../src/store.ts";

export interface TestServer extends GameServer {
  url: string;
}

export async function startServer(
  options: { settings?: Partial<Settings>; path?: string; clientDir?: string; lobby?: (store: Store, settings: Settings) => LobbyOptions } = {},
): Promise<TestServer> {
  const db = openDatabase(options.path ?? ":memory:");
  const server = createGameServer({
    clientDir: options.clientDir ?? "/nonexistent",
    db,
    settings: { maxRegistrations: 1000, messageRate: 1000, ...options.settings },
    lobby: options.lobby,
  });
  await new Promise<void>((resolve) => server.http.listen(0, "127.0.0.1", resolve));
  return {
    ...server,
    url: `http://127.0.0.1:${(server.http.address() as AddressInfo).port}`,
    close: async () => {
      await server.close();
      db.close();
    },
  };
}

export interface Reply {
  status: number;
  body: { error?: string } & Partial<Me> & Record<string, unknown>;
  cookie: string;
}

/** Sends a request the way our own page would, unless `origin` says otherwise. */
export async function request(url: string, method: string, path: string, body?: unknown, cookie = "", origin = url): Promise<Reply> {
  const res = await fetch(url + path, {
    method,
    headers: { "content-type": "application/json", origin, cookie },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: (await res.json()) as Reply["body"], cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "" };
}

type Message<T extends ServerMessage["type"]> = ServerMessage & { type: T };

/** A signed-in player with an open connection. */
export class TestPlayer {
  readonly messages: ServerMessage[] = [];
  readonly url: string;
  readonly cookie: string;
  me: Me;
  closed: number | null = null;
  #socket: WebSocket | null = null;
  readonly #waiting = new Set<() => void>();

  constructor(url: string, cookie: string, me: Me) {
    this.url = url;
    this.cookie = cookie;
    this.me = me;
  }

  static async join(url: string, username: string, starter: keyof typeof STARTER_DECKS = "fire"): Promise<TestPlayer> {
    const { cookie, body, status } = await request(url, "POST", "/api/register", { username, password: "correct horse" });
    if (status !== 200) throw new Error(body.error);
    const chosen = await request(url, "POST", "/api/starter", { name: starter }, cookie);
    const player = new TestPlayer(url, cookie, chosen.body as unknown as Me);
    await player.connect();
    return player;
  }

  get deck(): number {
    return this.me.decks[0]!.id;
  }

  async connect(origin = this.url): Promise<void> {
    const socket = new WebSocket(`${this.url.replace("http", "ws")}/ws`, { origin, headers: { cookie: this.cookie } });
    this.#socket = socket;
    this.closed = null;
    const wake = () => this.#waiting.forEach((check) => check());
    socket.on("message", (data) => {
      const message = JSON.parse(String(data)) as ServerMessage;
      if (message.type === "me") this.me = message.me;
      this.messages.push(message);
      wake();
    });
    socket.on("close", (code) => {
      this.closed = code;
      wake();
    });
    await new Promise((resolve, reject) => socket.once("open", resolve).once("error", reject));
  }

  disconnect(): void {
    this.#socket?.close();
  }

  send(message: ClientMessage | Record<string, unknown>): void {
    this.#socket!.send(JSON.stringify(message));
  }

  last<T extends ServerMessage["type"]>(type: T): Message<T> | undefined {
    return this.messages.findLast((message): message is Message<T> => message.type === type);
  }

  /** Waits until the last message of a type looks right. */
  async until<T extends ServerMessage["type"]>(type: T, fits: (message: Message<T>) => unknown = () => true): Promise<Message<T>> {
    return new Promise((resolve, reject) => {
      const check = () => {
        const message = this.last(type);
        if (!message || !fits(message)) return;
        clearTimeout(timer);
        this.#waiting.delete(check);
        resolve(message);
      };
      const timer = setTimeout(() => {
        this.#waiting.delete(check);
        reject(new Error(`No such ${type} message. The last was ${JSON.stringify(this.last(type))?.slice(0, 500)}`));
      }, 4000);
      this.#waiting.add(check);
      check();
    });
  }

  match = (fits?: (message: MatchMessage) => unknown) => this.until("match", fits);
  lobby = (fits?: (message: LobbyMessage) => unknown) => this.until("lobby", fits);

  /** Waits for the reply to something that should be refused. */
  async refusal(message: ClientMessage | Record<string, unknown>): Promise<string> {
    const before = this.messages.length;
    this.send(message);
    await this.until("error", (error) => this.messages.lastIndexOf(error) >= before);
    return this.last("error")!.message;
  }

  act(action: MatchMessage["legal"][number]): void {
    const { id, version } = this.last("match")!;
    this.send({ type: "action", match: id, version, action });
  }
}

/** Two players in a match, through a room code. */
export async function startMatch(url: string): Promise<[TestPlayer, TestPlayer]> {
  const [ann, ben] = await Promise.all([TestPlayer.join(url, "Ann", "fire"), TestPlayer.join(url, "Ben", "water")]);
  ann.send({ type: "createRoom", deck: ann.deck });
  const { room } = await ann.lobby(({ room }) => room);
  ben.send({ type: "joinRoom", code: room!.toLowerCase(), deck: ben.deck });
  await Promise.all([ann.match(({ fresh }) => fresh), ben.match(({ fresh }) => fresh)]);
  return [ann, ben];
}

/** Puts whoever has to act first. */
export const inTurn = ([a, b]: [TestPlayer, TestPlayer]): [TestPlayer, TestPlayer] => {
  const { view } = a.last("match")!;
  return view.toAct === view.you ? [a, b] : [b, a];
};
