import { workerData } from "node:worker_threads";
import { register } from "tsx/esm/api";

// Worker threads don't inherit the TypeScript loader, so load it here before the real file.
register();
await import(workerData.entry);
