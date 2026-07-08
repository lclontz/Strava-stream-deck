# Strava Stats for Stream Deck

A Stream Deck plugin that shows live stats from your Strava account on your keys.

## Actions

| Key | Shows | Press |
| --- | --- | --- |
| **Recent Activity** | Distance of your latest run (or ride) and the day it happened | Refresh now |
| **Weekly Distance** | Total distance + activity count for the current week | Refresh now |
| **Activity Details** | Your latest activity's distance, pace (or speed for rides), moving time, and elevation gain | Cycle through the metrics |
| **Totals** | Year-to-date, all-time, and last-4-weeks distance + activity count | Cycle through the periods |

Every key can be configured independently: **sport** (Run or Ride), **units**
(miles or kilometers), and for the weekly key, whether the week starts on
Monday or Sunday. Keys refresh automatically every 10 minutes; API responses
are cached for 5 minutes and shared between keys, so the plugin stays well
inside Strava's rate limits.

## Setup

Strava requires every app to use its own (free) API application — this takes
about two minutes, once:

1. Go to [strava.com/settings/api](https://www.strava.com/settings/api) and
   create an API application (any name/website is fine).
2. Set **Authorization Callback Domain** to `localhost`. This is required for
   the plugin's sign-in flow.
3. Drag any Strava Stats action onto your Stream Deck. In the key's settings
   panel, paste your **Client ID** and **Client Secret**, then click
   **Connect to Strava…**.
4. Your browser opens Strava's approval page. Click **Authorize** — the plugin
   catches the redirect on `localhost:8340`, stores your tokens, and every
   Strava key updates.

Credentials and tokens are stored in Stream Deck's global settings on your
machine and are shared by all Strava keys, so you only connect once.

## Building from source

Requires Node.js 20+.

```bash
npm install
npm run build        # bundles to com.lclontz.strava.sdPlugin/bin/plugin.js
npm run pack         # produces a .streamDeckPlugin installer via @elgato/cli
```

For development, `npm run watch` rebuilds on change; use
`npx @elgato/cli link com.lclontz.strava.sdPlugin` once to symlink the plugin
into Stream Deck, then `npx @elgato/cli restart com.lclontz.strava` after each
build.

## Project layout

```
src/
  plugin.ts                 entry point — registers the four actions
  actions/                  one class per key type (base.ts has shared polling/auth plumbing)
  strava/
    client.ts               Strava API client with token refresh + response cache
    oauth.ts                guided OAuth flow (local one-shot callback server on port 8340)
    format.ts               distance/pace/duration/week-boundary formatting
com.lclontz.strava.sdPlugin/
  manifest.json             Stream Deck plugin manifest (SDK v2, Node 20)
  ui/                       property inspector (shared by all actions)
  imgs/                     icons
  bin/                      build output (generated, not committed)
```

## Notes

- Uses the [Strava API v3](https://developers.strava.com/docs/reference/):
  `GET /athlete/activities` for recent/weekly keys and
  `GET /athletes/{id}/stats` for the totals key.
- Scopes requested: `read`, `activity:read_all`, `profile:read_all`.
- The plugin never sends your data anywhere except to strava.com.
