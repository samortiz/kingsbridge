import { Worker } from "node:worker_threads";

/** Starts a TypeScript file in its own thread. `data` arrives there as `workerData.data`. */
export const startThread = (entry: string, data?: unknown): Worker =>
  new Worker(new URL("./bootstrap.mjs", import.meta.url), { workerData: { entry, data }, execArgv: [] });
