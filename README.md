# ucharts-clock-demo

Tiny Node.js publisher that sends the **current New York time** (and US market
open/closed status) to an [Unbroker Beacon](https://unbroker.cloud/docs/beacon)
channel once per second.

It's the data source for a dev-only experiment: the StrikeSwift web app clock,
which normally reads Firebase, instead subscribes to this Beacon channel.

## How it works

- Computes NY time + market status locally with `moment-timezone` (no external
  data dependency).
- Mints a short-lived HS256 JWT from the project's `BEACON_JWT_SECRET`, granting
  `publish` on a single channel (see `src/beaconToken.js`).
- Connects to Beacon over one WebSocket (`unbroker-beacon` + `ws`) and publishes
  every second.

Payload shape (matches what the StrikeSwift clock already parses):

```json
{ "serverTime": "2026-06-17T14:30:45-04:00", "market": { "status": "open" } }
```

## Run

```bash
npm install
cp .env.example .env   # then fill in BEACON_PUBLIC_KEY and BEACON_JWT_SECRET
npm start
```

## Subscriber (keyless)

The web client subscribes to `public.clock.ny` in **keyless mode** (public key
only, no token). For that to work the Beacon project must allow **anonymous
access** for the `public.*` pattern and allow-list the client's origin
(e.g. `http://localhost:3000`) in the Unbroker Cloud dashboard.

## Config

| Env var               | Default                          | Purpose                                  |
| --------------------- | -------------------------------- | ---------------------------------------- |
| `ACTIVE`              | `1`                              | `1` publishes; `0` stays idle (off switch) |
| `BEACON_PUBLIC_KEY`   | —                                | Project public key (`pk_live_…`)         |
| `BEACON_JWT_SECRET`   | —                                | Signs publish tokens (keep secret)       |
| `BEACON_CHANNEL`      | `public.clock.ny`                | Channel to publish on                    |
| `BEACON_URL`          | `wss://beacon.cloud.unbroker.app`| Gateway endpoint                         |
| `PUBLISH_INTERVAL_MS` | `1000`                           | Tick interval                            |

## Deploy (Unbroker Cloud)

It's a **worker** (no HTTP port — it only opens an outbound WebSocket).

- **Build command:** `npm ci`
- **Start command:** `npm start`

Set `ACTIVE=0` and redeploy to pause; set `ACTIVE=1` and redeploy to resume.
