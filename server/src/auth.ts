import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { promisify } from "node:util";

const derive = promisify<string, Buffer, number, Buffer>(scrypt);
const KEY_LENGTH = 32;
export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 200;

/** "salt.hash", both in base64url. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password.normalize("NFC"), salt, KEY_LENGTH);
  return `${salt.toString("base64url")}.${key.toString("base64url")}`;
}

/** Compared against when the user doesn't exist, so that the answer takes as long. */
const NOBODY = `${randomBytes(16).toString("base64url")}.${randomBytes(KEY_LENGTH).toString("base64url")}`;

export async function checkPassword(password: string, stored = NOBODY): Promise<boolean> {
  const [salt, hash] = stored.split(".").map((part) => Buffer.from(part, "base64url"));
  const key = await derive(password.normalize("NFC"), salt!, KEY_LENGTH);
  return timingSafeEqual(key, hash!);
}

export const newToken = (): string => randomBytes(32).toString("base64url");

/** Only the hash is stored, so a leaked database can't be used to sign in. */
export const hashToken = (token: string): string => createHash("sha256").update(token).digest("base64url");

export const COOKIE = "kingsbridge_session";

export function sessionToken(req: IncomingMessage): string | null {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [name, value] = part.trim().split("=");
    if (name === COOKIE && value) return value;
  }
  return null;
}

const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

/** Forwarded headers are believed only from this computer, where the tunnel runs. */
const fromProxy = (req: IncomingMessage) => LOOPBACK.has(req.socket.remoteAddress ?? "");

export function clientAddress(req: IncomingMessage): string {
  const forwarded = req.headers["cf-connecting-ip"];
  return (fromProxy(req) && typeof forwarded === "string" && forwarded) || (req.socket.remoteAddress ?? "unknown");
}

export const isHttps = (req: IncomingMessage): boolean => fromProxy(req) && req.headers["x-forwarded-proto"] === "https";

/** Whether a request comes from our own pages. Browsers always send Origin where it matters. */
export function isSameOrigin(req: IncomingMessage): boolean {
  const { origin, host } = req.headers;
  return origin !== undefined && URL.canParse(origin) && new URL(origin).host === host;
}

/** Allows `max` tries per key within a period. */
export class RateLimit {
  readonly #max: number;
  readonly #period: number;
  readonly #tries = new Map<string, number[]>();

  constructor(max: number, period: number) {
    this.#max = max;
    this.#period = period;
  }

  #recent(key: string): number[] {
    const since = Date.now() - this.#period;
    // Forget old keys now and then, so this can't grow forever.
    if (this.#tries.size > 5000) {
      for (const [one, times] of this.#tries) if (times.at(-1)! < since) this.#tries.delete(one);
    }
    return (this.#tries.get(key) ?? []).filter((time) => time >= since);
  }

  isBlocked(key: string): boolean {
    return this.#recent(key).length >= this.#max;
  }

  count(key: string): void {
    this.#tries.set(key, [...this.#recent(key), Date.now()]);
  }

  /** Takes back one try. */
  forgive(key: string): void {
    const recent = this.#recent(key).slice(0, -1);
    if (recent.length > 0) this.#tries.set(key, recent);
    else this.#tries.delete(key);
  }

  /** Counts a try, unless there have been too many. */
  allows(key: string): boolean {
    if (this.isBlocked(key)) return false;
    this.count(key);
    return true;
  }
}
