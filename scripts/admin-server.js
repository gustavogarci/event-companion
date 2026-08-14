#!/usr/bin/env node
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { apply } = require("./apply-config");

const ROOT = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT || 8787);
const PASSWORD = process.env.ADMIN_PASSWORD || "admin";
const sessions = new Set();

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
  ".mp3": "audio/mpeg",
};

function send(res, status, body, headers = {}) {
  const data = typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": headers["Content-Type"] || "application/json; charset=utf-8",
    ...headers,
  });
  res.end(data);
}

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || "").split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k) out[k] = decodeURIComponent(rest.join("="));
  }
  return out;
}

function isAuthed(req) {
  const tok = parseCookies(req).ec_admin;
  return tok && sessions.has(tok);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", c => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); }
      catch (e) { reject(e); }
    });
    req.on("error", reject);
  });
}

function pinsToMapJs(locations) {
  return "window.EVENT_MAP = " + JSON.stringify(locations, null, 2) + ";\n";
}

async function maybeGithubCommit(files, message) {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO; // owner/name
  const branch = process.env.GITHUB_BRANCH || "main";
  if (!token || !repo) return { skipped: true };
  const headers = {
    Authorization: "Bearer " + token,
    Accept: "application/vnd.github+json",
    "User-Agent": "event-companion-admin",
  };
  const results = [];
  for (const file of files) {
    const rel = path.relative(ROOT, file).replace(/\\/g, "/");
    const content = fs.readFileSync(file).toString("base64");
    const getUrl = `https://api.github.com/repos/${repo}/contents/${rel}?ref=${encodeURIComponent(branch)}`;
    let sha;
    const getRes = await fetch(getUrl, { headers });
    if (getRes.ok) {
      const info = await getRes.json();
      sha = info.sha;
    }
    const putRes = await fetch(`https://api.github.com/repos/${repo}/contents/${rel}`, {
      method: "PUT",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        content,
        branch,
        sha,
      }),
    });
    results.push({ file: rel, ok: putRes.ok, status: putRes.status });
  }
  return { skipped: false, results };
}

function serveStatic(req, res) {
  let urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  if (urlPath === "/") urlPath = "/index.html";
  const file = path.join(ROOT, urlPath.replace(/^\/+/, ""));
  if (!file.startsWith(ROOT)) return send(res, 403, { error: "forbidden" });
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    return send(res, 404, { error: "not found" });
  }
  const ext = path.extname(file);
  send(res, 200, fs.readFileSync(file), { "Content-Type": MIME[ext] || "application/octet-stream" });
}

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin || "*");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return send(res, 204, "");

  try {
    if (req.url === "/api/login" && req.method === "POST") {
      const body = await readBody(req);
      if (String(body.password || "") !== PASSWORD) {
        return send(res, 401, { error: "bad password" });
      }
      const tok = crypto.randomBytes(24).toString("hex");
      sessions.add(tok);
      res.setHeader("Set-Cookie", `ec_admin=${tok}; Path=/; HttpOnly; SameSite=Lax`);
      return send(res, 200, { ok: true, defaultPassword: !process.env.ADMIN_PASSWORD });
    }

    if (req.url === "/api/me" && req.method === "GET") {
      return send(res, 200, { ok: isAuthed(req) });
    }

    if (req.url.startsWith("/api/") && !isAuthed(req)) {
      return send(res, 401, { error: "auth required" });
    }

    if (req.url === "/api/save-config" && req.method === "POST") {
      const body = await readBody(req);
      const cfg = body.config;
      if (!cfg || !cfg.id) return send(res, 400, { error: "config.id required" });
      const packDir = path.join(ROOT, "events", cfg.id);
      fs.mkdirSync(packDir, { recursive: true });
      const packCfg = path.join(packDir, "config.json");
      const rootCfg = path.join(ROOT, "config.json");
      const json = JSON.stringify(cfg, null, 2) + "\n";
      fs.writeFileSync(packCfg, json);
      fs.writeFileSync(rootCfg, json);
      apply(rootCfg);
      const gh = await maybeGithubCommit([packCfg], `config: update ${cfg.id}`);
      return send(res, 200, { ok: true, github: gh });
    }

    if (req.url === "/api/save-pins" && req.method === "POST") {
      const body = await readBody(req);
      const locations = body.locations;
      const eventId = body.eventId || "sample-fest";
      if (!locations || !Array.isArray(locations.pins)) {
        return send(res, 400, { error: "locations.pins required" });
      }
      const packDir = path.join(ROOT, "events", eventId);
      fs.mkdirSync(packDir, { recursive: true });
      const locPath = path.join(packDir, "map-locations.json");
      const jsPath = path.join(packDir, "map-data.js");
      fs.writeFileSync(locPath, JSON.stringify(locations, null, 2) + "\n");
      fs.writeFileSync(jsPath, pinsToMapJs(locations));
      fs.copyFileSync(locPath, path.join(ROOT, "map-locations.json"));
      fs.copyFileSync(jsPath, path.join(ROOT, "map-data.js"));
      const gh = await maybeGithubCommit([locPath, jsPath], `map: pins for ${eventId}`);
      return send(res, 200, { ok: true, github: gh });
    }

    serveStatic(req, res);
  } catch (err) {
    console.error(err);
    send(res, 500, { error: String(err.message || err) });
  }
});

server.listen(PORT, () => {
  if (!process.env.ADMIN_PASSWORD) {
    console.warn("ADMIN_PASSWORD is unset — using default \"admin\". Set it before any real event.");
  }
  console.log(`Config Studio at http://localhost:${PORT}/admin.html`);
});
