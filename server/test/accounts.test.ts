import { request as httpRequest } from "node:http";
import { afterAll, beforeAll, expect, test } from "vitest";
import { STARTER_DECKS } from "@kingsbridge/shared";
import { hashPassword } from "../src/auth.ts";
import { request, startServer, TestPlayer, type TestServer } from "./helpers.ts";

let server: TestServer;
beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.close());

const post = (path: string, body: unknown, cookie?: string, origin?: string) => request(server.url, "POST", path, body, cookie, origin);
const password = "correct horse";

test("registering, signing out and signing in again", async () => {
  const joined = await post("/api/register", { username: "Carla", password });
  expect(joined).toMatchObject({ status: 200, body: { name: "Carla", coins: 0, starter: null, decks: [], collection: {} } });
  expect(JSON.stringify(joined.body)).not.toMatch(/hash|password/i);
  expect((await request(server.url, "GET", "/api/me", undefined, joined.cookie)).body.name).toBe("Carla");

  await post("/api/logout", {}, joined.cookie);
  expect((await request(server.url, "GET", "/api/me", undefined, joined.cookie)).status).toBe(401);
  expect((await post("/api/login", { username: "Carla", password: "wrong horse" })).status).toBe(401);
  expect((await post("/api/login", { username: "Nobody", password })).body.error).toBe("Wrong name or password");
  expect((await post("/api/login", { username: "carla", password })).body.name).toBe("Carla");
});

test("bad names, short passwords and taken names are refused", async () => {
  await post("/api/register", { username: "Dora", password });
  expect((await post("/api/register", { username: "Al", password })).body.name).toBe("Al");
  for (const [username, secret] of [["x", password], ["<b>hi</b>", password], ["Dorian", "short"], ["DORA", password], [7, password]]) {
    expect((await post("/api/register", { username, password: secret })).status).toBeGreaterThanOrEqual(400);
  }
});

test("passwords and session tokens aren't stored as they are", async () => {
  const { cookie } = await post("/api/register", { username: "Edgar", password });
  const stored = JSON.stringify([server.store.db.prepare("SELECT * FROM users").all(), server.store.db.prepare("SELECT * FROM sessions").all()]);
  expect(stored).not.toContain(password);
  expect(stored).not.toContain(cookie.split("=")[1]);
});

test("other sites can't act for a signed-in player", async () => {
  const { cookie } = await post("/api/register", { username: "Fay", password });
  expect((await post("/api/starter", { name: "fire" }, cookie, "https://evil.example")).status).toBe(403);
  const player = new TestPlayer(server.url, cookie, {} as never);
  await expect(player.connect("https://evil.example")).rejects.toThrow("403");
});

test("a connection without a session is closed, and signing out closes the tab", async () => {
  const stranger = new TestPlayer(server.url, "", {} as never);
  await stranger.connect();
  await expect.poll(() => stranger.closed).toBe(4001);

  const gina = await TestPlayer.join(server.url, "Gina");
  await post("/api/logout", {}, gina.cookie);
  await expect.poll(() => gina.closed).toBe(4001);
});

test("a starter deck can be chosen once", async () => {
  const { cookie } = await post("/api/register", { username: "Hugo", password });
  expect((await post("/api/starter", { name: "constructor" }, cookie)).status).toBe(400);
  const { body } = await post("/api/starter", { name: "water" }, cookie);
  expect(body).toMatchObject({ starter: "water", decks: [{ name: "Water starter", cards: STARTER_DECKS.water }] });
  expect(body.collection).toMatchObject({ dace: 3, mackerel: 3, "water-x2": 2 });
  expect(body.collection).not.toHaveProperty("water"); // basics are free for everyone
  expect((await post("/api/starter", { name: "fire" }, cookie)).status).toBe(409);
});

test("decks are checked against the rules and the collection", async () => {
  const ida = await TestPlayer.join(server.url, "Ida", "fire");
  const save = (cards: unknown, name = "Mine") => post("/api/decks", { name, cards }, ida.cookie);
  const legal = [...STARTER_DECKS.fire].map((id) => (id === "boost" ? "fire" : id));
  expect((await save(legal)).body.decks).toHaveLength(2);
  expect((await save([...legal, "fire"])).body.error).toContain("this one has 41");
  expect((await save([...legal.slice(0, 36), ...Array<string>(4).fill("phoenix")])).body.error).toContain("the limit is 3");
  expect((await save([...legal.slice(0, 39), "unicorn"])).body.error).toContain("Unknown card");
  expect((await save("fire")).status).toBe(400);
  expect((await save(legal, " ")).status).toBe(400);

  // Nobody can touch another player's deck.
  const jan = await TestPlayer.join(server.url, "Jan");
  const path = `/api/decks/${ida.deck}`;
  expect((await request(server.url, "PUT", path, { name: "Stolen", cards: legal }, jan.cookie)).status).toBe(404);
  expect((await request(server.url, "DELETE", path, undefined, jan.cookie)).status).toBe(404);
  expect(await jan.refusal({ type: "createRoom", deck: ida.deck })).toBe("Choose a deck first");
  expect((await request(server.url, "PUT", path, { name: "Renamed", cards: legal }, ida.cookie)).body.decks![0]).toMatchObject({ name: "Renamed" });
  expect((await request(server.url, "DELETE", path, undefined, ida.cookie)).body.decks).toHaveLength(1);
});

test("unfinished decks can be saved, but not played", async () => {
  const oda = await TestPlayer.join(server.url, "Oda", "fire");
  const save = async (cards: string[]) => (await post("/api/decks", { name: "Draft", cards }, oda.cookie)).body.decks!.at(-1)!.id;
  const short = await save(["fire", "matchstick"]);
  expect(await oda.refusal({ type: "createRoom", deck: short })).toContain("this one has 2");
  const missing = await save([...STARTER_DECKS.fire.slice(0, 39), "matchstick"]);
  expect(await oda.refusal({ type: "playBot", deck: missing, level: "easy", botDeck: "starter" })).toContain("you own 0");
});

test("a new password replaces the old one and signs the player out", async () => {
  const { cookie, body } = await post("/api/register", { username: "Pia", password });
  server.store.setPassword(body.id!, await hashPassword("another horse"));
  expect((await request(server.url, "GET", "/api/me", undefined, cookie)).status).toBe(401);
  expect((await post("/api/login", { username: "Pia", password })).status).toBe(401);
  expect((await post("/api/login", { username: "Pia", password: "another horse" })).status).toBe(200);
});

test("too many wrong passwords block the name for a while, without counting good ones", async () => {
  const strict = await startServer({ settings: { maxFailedLogins: 3 } });
  const login = (secret: string) => request(strict.url, "POST", "/api/login", { username: "Kim", password: secret });
  await request(strict.url, "POST", "/api/register", { username: "Kim", password });
  for (let i = 0; i < 5; i++) expect((await login(password)).status).toBe(200);
  for (let i = 0; i < 3; i++) expect((await login("wrong")).status).toBe(401);
  expect((await login(password)).status).toBe(429);
  await strict.close();
});

test("an invite code can be required", async () => {
  const closed = await startServer({ settings: { inviteCode: "sesame" } });
  const register = (invite?: string) => request(closed.url, "POST", "/api/register", { username: "Lou", password, invite });
  expect((await request(closed.url, "GET", "/api/invite")).body).toEqual({ needed: true });
  expect((await register()).status).toBe(403);
  expect((await register("sesame")).status).toBe(200);
  await closed.close();
});

test("through the tunnel, cookies are for HTTPS only and visitors are told apart", async () => {
  const strict = await startServer({ settings: { maxFailedLogins: 2 } });
  // What cloudflared sends on: its own address as Host, and the visitor's in a header.
  const post = (path: string, visitor: string, body: unknown) => new Promise<{ status: number; cookie: string }>((resolve, reject) => {
    const { hostname, port } = new URL(strict.url);
    const headers = {
      host: "game.example", origin: "https://game.example", "content-type": "application/json",
      "x-forwarded-proto": "https", "cf-connecting-ip": visitor,
    };
    httpRequest({ hostname, port, path, method: "POST", headers }, (res) => {
      res.resume();
      resolve({ status: res.statusCode!, cookie: String(res.headers["set-cookie"]) });
    }).on("error", reject).end(JSON.stringify(body));
  });
  const joined = await post("/api/register", "1.1.1.1", { username: "Max", password });
  expect(joined.status).toBe(200);
  expect(joined.cookie).toMatch(/HttpOnly; Secure; SameSite=Lax/);
  for (const username of ["x1", "x2"]) expect((await post("/api/login", "2.2.2.2", { username, password })).status).toBe(401);
  expect((await post("/api/login", "2.2.2.2", { username: "Max", password })).status).toBe(429);
  expect((await post("/api/login", "3.3.3.3", { username: "Max", password })).status).toBe(200);
  await strict.close();
});
