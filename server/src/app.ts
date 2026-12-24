import { join } from "node:path";
import express, { type Express } from "express";
import { GAME_NAME, type Health } from "@last-liege/shared";

/** Builds the web app: the API under /api, and the built client for everything else. */
export function createApp(clientDir: string): Express {
  const app = express();
  app.disable("x-powered-by");

  app.get("/api/health", (_req, res) => {
    const health: Health = { ok: true, game: GAME_NAME };
    res.json(health);
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  app.use(express.static(clientDir));
  // Client screens have their own addresses, so page requests all get index.html.
  app.get("/{*path}", (req, res, next) => {
    if (!req.accepts("html") || /\.\w+$/.test(req.path)) return next();
    res.sendFile(join(clientDir, "index.html"));
  });
  return app;
}
