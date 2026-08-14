#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function replaceMeta(html, config) {
  const name = config.name || "Schedule";
  const shortName = config.shortName || name;
  const title = shortName === name ? name + " Schedule" : shortName + " — " + name;
  const desc = config.tagline || "Community event schedule";
  const url = (config.url || "/").replace(/\/?$/, "/");
  const og = url === "/" ? "/" + (config.branding?.ogImage || "og-image.png")
    : url + (config.branding?.ogImage || "og-image.png");
  const theme = config.branding?.themeColor || "#0a1620";

  let out = html;
  out = out.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  out = out.replace(
    /<meta name="description" content="[^"]*">/,
    `<meta name="description" content="${esc(desc)}">`
  );
  out = out.replace(
    /<meta name="theme-color" content="[^"]*">/,
    `<meta name="theme-color" content="${esc(theme)}">`
  );
  out = out.replace(
    /<meta name="apple-mobile-web-app-title" content="[^"]*">/,
    `<meta name="apple-mobile-web-app-title" content="${esc(shortName)}">`
  );
  out = out.replace(
    /<meta property="og:site_name" content="[^"]*">/,
    `<meta property="og:site_name" content="${esc(shortName)}">`
  );
  out = out.replace(
    /<meta property="og:title" content="[^"]*">/g,
    `<meta property="og:title" content="${esc(title)}">`
  );
  out = out.replace(
    /<meta property="og:description" content="[^"]*">/g,
    `<meta property="og:description" content="${esc(desc)}">`
  );
  out = out.replace(
    /<meta property="og:url" content="[^"]*">/,
    `<meta property="og:url" content="${esc(url)}">`
  );
  out = out.replace(
    /<meta property="og:image" content="[^"]*">/g,
    `<meta property="og:image" content="${esc(og)}">`
  );
  out = out.replace(
    /<meta name="twitter:title" content="[^"]*">/,
    `<meta name="twitter:title" content="${esc(title)}">`
  );
  out = out.replace(
    /<meta name="twitter:description" content="[^"]*">/,
    `<meta name="twitter:description" content="${esc(desc)}">`
  );
  out = out.replace(
    /<meta name="twitter:image" content="[^"]*">/,
    `<meta name="twitter:image" content="${esc(og)}">`
  );
  return out;
}

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

function apply(configPath) {
  const config = readJson(configPath);
  const indexPath = path.join(ROOT, "index.html");
  const html = fs.readFileSync(indexPath, "utf8");
  fs.writeFileSync(indexPath, replaceMeta(html, config));

  const manifestPath = path.join(ROOT, "site.webmanifest");
  const manifest = {
    name: (config.shortName || config.name) + " — " + (config.name || "Schedule"),
    short_name: config.shortName || config.name || "Schedule",
    description: config.tagline || "Community event schedule",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: config.branding?.themeColor || "#0a1620",
    theme_color: config.branding?.themeColor || "#0a1620",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" }
    ]
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  console.log("Applied branding for", config.id || config.name);
}

if (require.main === module) {
  const cfg = process.argv[2]
    ? path.resolve(process.argv[2])
    : path.join(ROOT, "config.json");
  if (!fs.existsSync(cfg)) {
    console.error("No config.json at", cfg);
    process.exit(1);
  }
  apply(cfg);
}

module.exports = { apply };
