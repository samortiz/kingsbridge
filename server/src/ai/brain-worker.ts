import { parentPort } from "node:worker_threads";
import type { Action } from "@kingsbridge/shared";
import { chooseAction, type Question } from "./choose.ts";

/** Answers questions from the server, one at a time. */
parentPort!.on("message", ({ id, question }: { id: number; question: Question }) => {
  let action: Action | null = null;
  try {
    action = chooseAction(question);
  } catch (error) {
    console.error("The computer player failed:", error);
  }
  parentPort!.postMessage({ id, action });
});
