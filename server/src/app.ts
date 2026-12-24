import { randomInt } from "node:crypto";
import { createServer, type Server } from "node:http";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import express, { type Express, type Router } from "express";
import { GAME_NAME, STRONG_DECKS, STARTER_DECKS, type BotDeck, type Health } from "@kingsbridge/shared";
import { Brain } from "./ai/brain.ts";
import { answerErrors, createApi } from "./api.ts";
import { Lobby } from "./lobby.ts";
import { DEFAULT_SETTINGS, type Settings } from "./settings.ts";
import { Sockets } from "./sockets.ts";
import { Store } from "./store.ts";

/** The web app: the API under /api, and the built client for everything else. */
function createApp(clientDir: string, api: Router): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
      "Content-Security-Policy":
        "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    });
    next();
  });

  app.get("/api/health", (_req, res) => {
    const health: Health = { ok: true, game: GAME_NAME };
    res.json(health);
  });
  app.use("/api", api);
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  // Vite puts a hash in the names of everything under /assets, so those never change.
  app.use("/assets", express.static(join(clientDir, "assets"), { immutable: true, maxAge: "1y" }));
  app.use(express.static(clientDir));
  // Client screens have their own addresses, so page requests all get index.html.
  app.get("/{*path}", (req, res, next) => {
    if (!req.accepts("html") || /\.\w+$/.test(req.path)) return next();
    res.sendFile(join(clientDir, "index.html"));
  });
  app.use(answerErrors);
  return app;
}

export interface GameServer {
  http: Server;
  store: Store;
  lobby: Lobby;
  close(): Promise<void>;
}

/** Puts all the parts together. The caller decides where to listen. */
export function createGameServer(options: {
  clientDir: string;
  db: DatabaseSync;
  settings?: Partial<Settings>;
}): GameServer {
  const settings = { ...DEFAULT_SETTINGS, ...options.settings };
  const store = new Store(options.db);
  const brain = new Brain(settings.botDelay);
  const botDeck = (kind: BotDeck): string[] => {
    const decks: (readonly string[])[] = Object.values(kind === "strong" ? STRONG_DECKS : STARTER_DECKS);
    return [...decks[randomInt(decks.length)]!];
  };
  const lobby = new Lobby(store, settings, { think: brain.think, botDeck });
  const api = createApi(store, settings, { onLogout: (tokenHash) => sockets.signOut(tokenHash) });
  const http = createServer(createApp(options.clientDir, api));
  const sockets = new Sockets(http, store, lobby, settings.messageRate);
  lobby.restore();
  return {
    http,
    store,
    lobby,
    close: async () => {
      // Timers first: a server that stops must not make absent players lose.
      lobby.close();
      sockets.close();
      await new Promise((resolve) => http.close(resolve));
      await brain.close();
      lobby.close();
    },
  };
}
