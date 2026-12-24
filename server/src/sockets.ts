import type { IncomingMessage, Server } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import { readClientMessage, type ServerMessage } from "@kingsbridge/shared";
import { hashToken, isSameOrigin, sessionToken } from "./auth.ts";
import type { Lobby } from "./lobby.ts";
import { Refused, type Store, type User } from "./store.ts";

const PING_EVERY = 25_000;
/** Codes for the browser: don't reconnect. */
const SIGNED_OUT = 4001;

interface Client {
  socket: WebSocket;
  tokenHash: string;
  alive: boolean;
}

/** Live connections with signed-in browsers, at /ws. */
export class Sockets {
  readonly #server = new WebSocketServer({ noServer: true, maxPayload: 16_384, perMessageDeflate: { threshold: 2048 } });
  readonly #clients = new Set<Client>();
  readonly #pings: NodeJS.Timeout;
  readonly #lobby: Lobby;
  readonly #rate: number;

  constructor(http: Server, store: Store, lobby: Lobby, rate: number) {
    this.#lobby = lobby;
    this.#rate = rate;
    http.on("upgrade", (req, socket, head) => {
      const refuse = (status: string) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
      socket.on("error", () => socket.destroy());
      if (req.url !== "/ws") return refuse("404 Not Found");
      if (!isSameOrigin(req)) return refuse("403 Forbidden");
      const token = sessionToken(req);
      const user = token && store.findSession(hashToken(token));
      this.#server.handleUpgrade(req as IncomingMessage, socket, head, (ws) => {
        // Accepted first, because browsers can't read the reason of a refused connection.
        if (!user) return ws.close(SIGNED_OUT, "Signed out");
        this.#accept(ws, user, hashToken(token));
      });
    });
    // Notices connections that died without closing.
    this.#pings = setInterval(() => {
      for (const client of this.#clients) {
        if (!client.alive) client.socket.terminate();
        client.alive = false;
        client.socket.ping();
      }
    }, PING_EVERY);
  }

  #accept(socket: WebSocket, user: User, tokenHash: string): void {
    const client: Client = { socket, tokenHash, alive: true };
    const connection = {
      send: (message: ServerMessage) => {
        if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
      },
    };
    const rate = this.#rate;
    let budget = rate * 10;
    let last = Date.now();
    this.#clients.add(client);
    socket.on("pong", () => (client.alive = true));
    socket.on("error", () => socket.terminate());
    socket.on("close", () => {
      this.#clients.delete(client);
      this.#lobby.disconnect(user, connection);
    });
    socket.on("message", (data, isBinary) => {
      const now = Date.now();
      budget = Math.min(rate * 10, budget + ((now - last) / 1000) * rate) - 1;
      last = now;
      if (budget < 0) return socket.close(1008, "Too many messages");
      const message = isBinary ? null : readClientMessage(String(data));
      if (!message) return connection.send({ type: "error", message: "That message wasn't understood" });
      try {
        this.#lobby.handle(user, message);
      } catch (error) {
        if (!(error instanceof Refused)) console.error(error);
        connection.send({ type: "error", message: error instanceof Refused ? error.message : "Something went wrong on the server" });
      }
    });
    this.#lobby.connect(user, connection);
  }

  /** Closes the tabs of a session that signed out. */
  signOut(tokenHash: string): void {
    for (const client of this.#clients) if (client.tokenHash === tokenHash) client.socket.close(SIGNED_OUT, "Signed out");
  }

  close(): void {
    clearInterval(this.#pings);
    for (const { socket } of this.#clients) socket.terminate();
    this.#server.close();
  }
}
