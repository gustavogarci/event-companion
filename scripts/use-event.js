#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const { apply } = require("./apply-config");

const ROOT = path.resolve(__dirname, "..");
const PACK_FILES = [
  "config.json",
  "events.json",
  "music.json",
  "camp-aliases.json",
  "map.webp",
  "map.png",
  "map-data.js",
  "map-locations.json",
  "theme.css",
  "logo.png",
  "logo_music.png",
  "og-image.png",
];

function copyIfExists(from, to) {
  if (!fs.existsSync(from)) return false;
  fs.copyFileSync(from, to);
  return true;
}

function useEvent(id) {
  const pack = path.join(ROOT, "events", id);
  if (!fs.existsSync(pack)) {
    console.error("No event pack at", pack);
    process.exit(1);
  }
  let copied = 0;
  for (const file of PACK_FILES) {
    if (copyIfExists(path.join(pack, file), path.join(ROOT, file))) copied++;
  }
  const cfg = path.join(ROOT, "config.json");
  if (!fs.existsSync(cfg)) {
    console.error("Pack has no config.json");
    process.exit(1);
  }
  apply(cfg);
  console.log(`Activated event "${id}" (${copied} files copied).`);
}

const id = process.argv[2] || process.env.EVENT_ID || "sample-fest";
useEvent(id);
