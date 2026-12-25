import { randomInt } from "node:crypto";
import express, { type NextFunction, type Request, type Response, type Router } from "express";
import { DECK_SIZE, isStarterName, type Me } from "@kingsbridge/shared";
import {
  checkPassword, clientAddress, COOKIE, hashPassword, hashToken, isHttps, isSameOrigin, MAX_PASSWORD, MIN_PASSWORD, newToken, RateLimit, sessionToken,
} from "./auth.ts";
import type { Settings } from "./settings.ts";
import { Refused, type Store, type User } from "./store.ts";

export interface ApiOptions {
  /** Called when someone signs out, to close their open connections. */
  onLogout?: (tokenHash: string) => void;
}


/** Accounts, decks and cards. Matches go over the WebSocket. */
export function createApi(store: Store, settings: Settings, options: ApiOptions = {}): Router {
  const api = express.Router();
  const registrations = new RateLimit(settings.maxRegistrations, 3600_000);
  const failures = new RateLimit(settings.maxFailedLogins, 600_000);

  api.use((req, _res, next) => {
    // Other websites can't make a signed-in browser change anything here.
    if (req.method !== "GET" && !isSameOrigin(req)) throw new Refused("This request came from another site", 403);
    next();
  });
  api.use(express.json({ limit: "20kb" }));

  const signIn = (req: Request, res: Response, user: User): void => {
    const token = newToken();
    store.addSession(hashToken(token), user.id, Date.now() + settings.sessionTime);
    res.cookie(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: isHttps(req), maxAge: settings.sessionTime, path: "/" });
    res.json(store.me(user.id));
  };

  const credentials = (req: Request): { username: string; password: string } => {
    const { username, password } = fieldsOf(req);
    if (typeof username !== "string" || typeof password !== "string" || password.length > MAX_PASSWORD) {
      throw new Refused("Enter a name and a password");
    }
    return { username: username.trim(), password };
  };

  api.post("/register", async (req, res) => {
    const { username, password } = credentials(req);
    if (!/^[A-Za-z0-9_-]{2,20}$/.test(username)) throw new Refused("Names have 2 to 20 letters, digits, - or _");
    if (password.length < MIN_PASSWORD) throw new Refused(`Passwords need at least ${MIN_PASSWORD} characters`);
    if (settings.inviteCode && fieldsOf(req).invite !== settings.inviteCode) throw new Refused("That invite code isn't right", 403);
    if (!registrations.allows(clientAddress(req))) throw new Refused("Too many new accounts. Try again later", 429);
    const user = store.createUser(username, await hashPassword(password));
    if (!user) throw new Refused("That name is taken", 409);
    signIn(req, res, user);
  });

  api.post("/login", async (req, res) => {
    const { username, password } = credentials(req);
    const keys = [`address ${clientAddress(req)}`, `name ${username.toLowerCase()}`];
    if (keys.some((key) => failures.isBlocked(key))) throw new Refused("Too many tries. Wait ten minutes", 429);
    // Counted before the slow check, so that many tries at once don't slip through.
    for (const key of keys) failures.count(key);
    const found = store.findLogin(username);
    if (!(await checkPassword(password, found?.passwordHash)) || !found) throw new Refused("Wrong name or password", 401);
    for (const key of keys) failures.forgive(key);
    signIn(req, res, found);
  });

  api.post("/logout", (req, res) => {
    const token = sessionToken(req);
    if (token) {
      store.endSession(hashToken(token));
      options.onLogout?.(hashToken(token));
    }
    res.clearCookie(COOKIE, { path: "/" }).json({ ok: true });
  });

  api.get("/invite", (_req, res) => {
    res.json({ needed: settings.inviteCode !== "" });
  });

  // Everything below needs an account.
  const signedIn = (change: (user: User, req: Request) => unknown) => (req: Request, res: Response): void => {
    const token = sessionToken(req);
    const user = token && store.findSession(hashToken(token));
    if (!user) throw new Refused("Sign in first", 401);
    const result = change(user, req);
    const me: Me = store.me(user.id);
    res.json(result === undefined ? me : { ...(result as object), me });
  };

  api.get("/me", signedIn(() => undefined));

  api.post("/starter", signedIn((user, req) => {
    const { name } = fieldsOf(req);
    if (!isStarterName(name)) throw new Refused("Choose one of the starter decks");
    store.chooseStarter(user.id, name);
  }));

  const deckOf = (req: Request): [string, string[]] => {
    const { name, cards } = fieldsOf(req);
    if (typeof name !== "string" || !Array.isArray(cards) || cards.length > DECK_SIZE * 2 || !cards.every((card) => typeof card === "string")) {
      throw new Refused("That isn't a deck");
    }
    return [name, cards];
  };
  api.post("/decks", signedIn((user, req) => store.saveDeck(user.id, null, ...deckOf(req))));
  api.put("/decks/:id", signedIn((user, req) => store.saveDeck(user.id, idOf(req), ...deckOf(req))));
  api.delete("/decks/:id", signedIn((user, req) => store.deleteDeck(user.id, idOf(req))));

  // From the system's own generator, so packs can't be predicted.
  api.post("/shop/pack", signedIn((user) => ({ cards: store.buyPack(user.id, () => randomInt(2 ** 32) / 2 ** 32) })));
  api.post("/shop/card", signedIn((user, req) => {
    const { card } = fieldsOf(req);
    if (typeof card !== "string") throw new Refused("Choose a card");
    store.buyCard(user.id, card);
  }));
  api.post("/shop/deck", signedIn((user, req) => {
    const { name } = fieldsOf(req);
    if (!isStarterName(name)) throw new Refused("Choose one of the starter decks");
    store.buyDeck(user.id, name);
  }));
  api.post("/shop/sell", signedIn((user, req) => {
    const { card } = fieldsOf(req);
    if (typeof card !== "string") throw new Refused("Choose a card");
    store.sellCard(user.id, card);
  }));

  return api;
}

const fieldsOf = (req: Request): Record<string, unknown> => (req.body ?? {}) as Record<string, unknown>;

function idOf(req: Request): number {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id)) throw new Refused("That deck doesn't exist", 404);
  return id;
}

/** Answers refusals with their message, and hides the details of anything unexpected. */
export function answerErrors(error: unknown, _req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) return next(error);
  if (error instanceof Refused) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  // Bad JSON or a body that is too large.
  const status = (error as { status?: unknown }).status;
  if (typeof status === "number" && status >= 400 && status < 500) {
    res.status(status).json({ error: "That request wasn't understood" });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "Something went wrong on the server" });
}
