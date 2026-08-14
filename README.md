# Event Companion

A white-label, mobile-first festival schedule PWA. One shared engine, one folder per event, feature flags you can flip without editing `app.js`.

Not a fork of anyone else's project. The schedule UI started life as the Otherworld 2026 companion ([Stay Moist](https://www.staymoist.ca)), which itself was inspired by [Isaiiaas/OtherworldWWW](https://github.com/Isaiiaas/OtherworldWWW). Credit where it's due — this repo is a standalone engine.

## What you get

- By Day / By Group / Map views
- Search and filters (chips are discovered from the schedule JSON)
- Favorites with backup/restore
- Optional second dataset (e.g. a DJ lineup)
- Themes via CSS tokens
- Installable PWA with offline cache
- Config Studio (`admin.html`) for name, dates, flags, and map pins

## Quick start

```bash
node scripts/use-event.js sample-fest
python3 -m http.server 8000
```

Open http://localhost:8000. For Config Studio:

```bash
ADMIN_PASSWORD=admin node scripts/admin-server.js
```

Then http://localhost:8787/admin.html.

## New event

1. `node scripts/new-event.js my-fest-2027`
2. Drop `events.json` (and optional `map.webp`, logos) into `events/my-fest-2027/`
3. Open Config Studio — set name, dates, turn map/music/themes on or off, place pins
4. `node scripts/use-event.js my-fest-2027`
5. Create a **new Vercel project** from this same GitHub repo
   - Environment variable: `EVENT_ID=my-fest-2027`
   - Build command: `node scripts/use-event.js`
   - Output directory: `.` (root)
   - New domain
6. **Pin that project to a git tag** (e.g. `v1.0.0`), not “deploy every push to `main`”

That last step is how old events stay frozen. A design change on `main` does not restyle last year’s site unless you bump that project’s tag.

```
events/
  _template/       # copied by new-event.js
  sample-fest/     # demo pack
  my-fest-2027/    # yours
```

Each pack holds `config.json`, schedule JSON, and optional map/logos/`theme.css`.

## Feature flags

In `config.json` → `features`:

| Flag | Off means |
|---|---|
| `map` | No map tab or pin preview |
| `music` | No second dataset / `/music` |
| `activities` | Music-only events |
| `favorites` | No stars or backup |
| `themes` | No theme picker (default theme still applies) |
| `liveNow` | No now-line, jump-to-now, happening-now |
| `neighbourhoods` | No neighbourhood filter |
| `easterEgg` | No logo long-press |
| `devTools` | No simulate-time panel |
| `about` | No About block |
| `analytics` | No Vercel insights |

`filters` turns **categories** on or off (type, tags, neighbourhoods, time of day, duration, happening-now). The chip *values* come from the JSON — if an event has `"tags": ["Techno"]`, that chip appears.

## Themes

App layout lives in the engine. Look is tokens in `themes.css`. Per event: logo, `themeColor`, `defaultTheme`, `enabledThemes`. Optional pack file `theme.css` for extra brand overrides. Share a theme with `?theme=sky`.

Otherworld camp themes remain in the CSS file if you want them; they are not the default picker list.

## Deploy freeze (tags, not forks)

| Event | Vercel project | Git ref |
|---|---|---|
| Last year’s fest | its own project | tag `v1.0.0` |
| Next fest | new project, same repo | tag `v1.2.0` |

Ship features on `main`, tag a release, point only the events that should get it at the new tag.

## License

[PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0/). Free for personal, community, and nonprofit festival tools. Not for selling the app or running it as a paid product without permission.
