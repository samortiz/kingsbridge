import type { Worker } from "node:worker_threads";
import { legalActions, viewFor, type Action, type PlayerId } from "@kingsbridge/shared";
import type { Match } from "../match.ts";
import type { Question } from "./choose.ts";
import { startThread } from "./thread.ts";

/** How long Hard may search, in milliseconds. */
const THINKING_TIME = 1200;

/** The computer player. It thinks in a separate thread, so other matches don't have to wait. */
export class Brain {
  #thread: Worker | null = null;
  #nextId = 0;
  readonly #waiting = new Map<number, (action: Action | null) => void>();
  readonly #delay: number;

  constructor(delay: number) {
    this.#delay = delay;
  }

  /** Chooses for a computer player, after a short pause so that people can follow. */
  think = (match: Match, player: PlayerId): void => {
    const { version, state, setup } = match;
    const legal = legalActions(state, player);
    const question: Question = {
      view: viewFor(state, player), legal, deck: setup.seats[player].deck, level: setup.bot!, seed: `${setup.id}/${version}`, time: THINKING_TIME,
    };
    const pause = new Promise((resolve) => setTimeout(resolve, this.#delay).unref());
    void Promise.all([this.#ask(question), pause]).then(([action]) => {
      if (match.ended || match.version !== version) return;
      // Never leave the match hanging, even if thinking failed.
      const fallback = legal.find(({ type }) => type === "draw" || type === "pass") ?? legal[0]!;
      const error = action ? match.act(player, version, action) : "no answer";
      if (error) {
        console.error(`The computer player couldn't act (${error})`);
        match.act(player, version, fallback);
      }
    });
  };

  #ask(question: Question): Promise<Action | null> {
    this.#thread ??= this.#start();
    const id = this.#nextId++;
    return new Promise((resolve) => {
      this.#waiting.set(id, resolve);
      this.#thread!.postMessage({ id, question });
    });
  }

  #start(): Worker {
    const thread = startThread(new URL("./brain-worker.ts", import.meta.url).href);
    thread.unref();
    thread.on("message", ({ id, action }: { id: number; action: Action | null }) => {
      this.#waiting.get(id)?.(action);
      this.#waiting.delete(id);
    });
    thread.on("error", (error) => console.error("The computer player's thread stopped:", error));
    thread.on("exit", () => {
      if (this.#thread === thread) this.#thread = null;
      for (const resolve of this.#waiting.values()) resolve(null);
      this.#waiting.clear();
    });
    return thread;
  }

  async close(): Promise<void> {
    const thread = this.#thread;
    this.#thread = null;
    await thread?.terminate();
  }
}
