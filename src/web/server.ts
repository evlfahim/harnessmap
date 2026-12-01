#!/usr/bin/env node
/**
 * HarnessMap local web UI — read-only dashboard server.
 * Serves a static frontend plus a small JSON API over the local SQLite store.
 * No external dependencies beyond better-sqlite3.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";
import { openStore } from "../core/store.js";
import { annotateSnapshot } from "../core/rationale.js";
import { diffSnapshots } from "../core/diff.js";
import { costSummary, costTrend, toolPromptBreakdown } from "../core/costs.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const WEB_DIR = __dirname; // dist/web — index.html copied here at build time
const DEFAULT_DB = process.env.HARNESSMAP_DB ?? "harnessmap.db";
const argvPort = process.argv[2];
const argvDb = process.argv[3];
const EXPLICIT_PORT = process.env.PORT ?? (argvPort && /^\d+$/.test(argvPort) ? argvPort : undefined);
const DEFAULT_PORT = 4173;
const DB_PATH = process.env.HARNESSMAP_DB
  ?? (process.env.PORT ? argvPort : (argvPort && /^\d+$/.test(argvPort) ? argvDb : argvPort))
  ?? DEFAULT_DB;

function listenWithFallback(port: number, explicit: boolean, attempt = 0): Promise<number> {
  return new Promise((resolve, reject) => {
    const onError = (err: NodeJS.ErrnoException) => {
      if (err.code === "EADDRINUSE" && !explicit && attempt < 20) {
        server.removeListener("error", onError);
        return resolve(listenWithFallback(port + 1, explicit, attempt + 1));
      }
      reject(err);
    };
    server.once("error", onError);
    server.listen(port, () => {
      server.removeListener("error", onError);
      resolve(port);
    });
  });
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function sendJson(res: ServerResponse, status: number, body: unknown) {
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(payload);
}

function sendText(res: ServerResponse, status: number, body: string, type = "text/plain; charset=utf-8") {
  res.writeHead(status, { "content-type": type });
  res.end(body);
}

async function serveStatic(res: ServerResponse, pathname: string) {
  const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  if (rel.includes("..")) return sendText(res, 400, "bad path");
  try {
    const data = await readFile(join(WEB_DIR, rel));
    res.writeHead(200, { "content-type": MIME[extname(rel)] ?? "application/octet-stream" });
    res.end(data);
  } catch {
    sendText(res, 404, "not found");
  }
}

function snapshotPayload(store: ReturnType<typeof openStore>, id: number) {
  const rec = store.getSnapshot(id);
  if (!rec) return null;
  const annotated = annotateSnapshot(rec.data);
  const summary = costSummary(rec.data);
  const trend = costTrend(rec.data.costs);
  const breakdown = toolPromptBreakdown(rec.data);
  return {
    id: rec.id,
    takenAt: rec.takenAt,
    profile: rec.profile,
    version: rec.version,
    createdAt: rec.createdAt,
    snapshot: annotated,
    costs: { summary, trend, breakdown },
  };
}

const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    const path = url.pathname;

    if (path.startsWith("/api/")) {
      const store = openStore(DB_PATH);
      try {
        if (path === "/api/snapshots") {
          const list = store.listSnapshots(50).map((r) => ({
            id: r.id, takenAt: r.takenAt, profile: r.profile, version: r.version, createdAt: r.createdAt,
          }));
          return sendJson(res, 200, { snapshots: list });
        }
        const snapMatch = path.match(/^\/api\/snapshot\/(\d+)$/);
        if (snapMatch) {
          const payload = snapshotPayload(store, Number(snapMatch[1]));
          if (!payload) return sendJson(res, 404, { error: "snapshot not found" });
          return sendJson(res, 200, payload);
        }
        if (path === "/api/diffs") {
          return sendJson(res, 200, { diffs: store.listDiffs(20) });
        }
        if (path === "/api/rollbacks") {
          return sendJson(res, 200, { rollbacks: store.listRollbacks(20) });
        }
        if (path === "/api/diff") {
          const fromId = Number(url.searchParams.get("from"));
          const toId = Number(url.searchParams.get("to"));
          const from = store.getSnapshot(fromId);
          const to = store.getSnapshot(toId);
          if (!from || !to) return sendJson(res, 404, { error: "snapshot not found" });
          return sendJson(res, 200, diffSnapshots(from.data, to.data));
        }
        return sendJson(res, 404, { error: "unknown api route" });
      } finally {
        store.close();
      }
    }

    return await serveStatic(res, path);
  } catch (err) {
    return sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
});

const explicit = Boolean(EXPLICIT_PORT);
const startPort = Number(EXPLICIT_PORT ?? DEFAULT_PORT);
listenWithFallback(startPort, explicit)
  .then((port) => {
    if (port !== startPort) console.log(`Port ${startPort} in use, using ${port} instead.`);
    console.log(`HarnessMap web UI on http://localhost:${port} (db: ${DB_PATH})`);
  })
  .catch((err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE") {
      console.error(`Error: port ${startPort} is already in use. Set PORT or pass a port argument to use a different one.`);
      process.exit(1);
    }
    console.error(`Error: could not start web UI: ${err.message}`);
    process.exit(1);
  });
