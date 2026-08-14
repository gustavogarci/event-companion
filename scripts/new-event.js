#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const id = process.argv[2];
if (!id || !/^[a-z0-9][a-z0-9-]*$/i.test(id)) {
  console.error("Usage: node scripts/new-event.js <event-id>");
  console.error("  event-id should be lowercase letters, numbers, and hyphens.");
  process.exit(1);
}

const dest = path.join(ROOT, "events", id);
if (fs.existsSync(dest)) {
  console.error("Already exists:", dest);
  process.exit(1);
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    const s = path.join(src, name);
    const d = path.join(dst, name);
    if (fs.statSync(s).isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

copyDir(path.join(ROOT, "events", "_template"), dest);

const cfgPath = path.join(dest, "config.json");
const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
cfg.id = id;
cfg.name = cfg.name === "New Event" ? id : cfg.name;
cfg.shortName = cfg.shortName === "New Event" ? id : cfg.shortName;
fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + "\n");

console.log("Created", dest);
console.log("Next:");
console.log("  1. Drop events.json (and optional map.webp + logos) into that folder");
console.log("  2. npm run admin   — edit name, dates, flags, place map pins");
console.log("  3. node scripts/use-event.js " + id);
console.log("  4. New Vercel project, same repo, EVENT_ID=" + id + ", pin to a git tag");
