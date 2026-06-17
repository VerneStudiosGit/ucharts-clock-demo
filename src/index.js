import "dotenv/config";
import WebSocket from "ws";
import { Beacon } from "unbroker-beacon";
import { mintBeaconToken } from "./beaconToken.js";
import { buildClockPayload } from "./nyClock.js";

const {
  ACTIVE = "1",
  BEACON_PUBLIC_KEY,
  BEACON_JWT_SECRET,
  BEACON_CHANNEL = "public.clock.ny",
  BEACON_URL = "wss://beacon.cloud.unbroker.app",
  PUBLISH_INTERVAL_MS = "1000",
} = process.env;

// Master on/off switch. Set ACTIVE=0 (then redeploy) to pause publishing
// without deleting the service; ACTIVE=1 turns it back on. When off the process
// stays alive but idle — no Beacon connection, no publishing — so the platform
// doesn't treat the exit as a crash and restart-loop.
const isActive =
  ACTIVE.trim() === "1" || ACTIVE.trim().toLowerCase() === "true";

if (!isActive) {
  console.log(
    `ACTIVE=${ACTIVE} → publisher idle (not publishing). ` +
      `Set ACTIVE=1 and redeploy to start.`
  );
  // Keep the process alive so the service stays "running" but does nothing.
  const keepAlive = setInterval(() => {}, 1 << 30);
  const stopIdle = () => {
    clearInterval(keepAlive);
    process.exit(0);
  };
  process.on("SIGINT", stopIdle);
  process.on("SIGTERM", stopIdle);
} else {
  start();
}

function start() {
  if (!BEACON_PUBLIC_KEY || !BEACON_JWT_SECRET) {
    console.error(
      "Missing credentials. Set BEACON_PUBLIC_KEY and BEACON_JWT_SECRET " +
        "(copy .env.example to .env and fill them in)."
    );
    process.exit(1);
  }

  const interval = Number(PUBLISH_INTERVAL_MS) || 1000;

  // Token provider — called by the SDK on every (re)connect, so the connection
  // survives token expiry. We grant publish on just this one channel.
  const token = () =>
    mintBeaconToken(
      "ucharts-clock-demo",
      { subscribe: [], publish: [BEACON_CHANNEL] },
      BEACON_JWT_SECRET
    );

  const beacon = new Beacon({
    publicKey: BEACON_PUBLIC_KEY,
    token,
    url: BEACON_URL,
    WebSocketImpl: WebSocket, // Node < 22 has no global WebSocket
    onError: (err) => console.error("[beacon] transport error:", err),
  });

  const channel = beacon.channel(BEACON_CHANNEL);

  console.log(`Publishing NY clock to "${BEACON_CHANNEL}" every ${interval}ms`);
  console.log(`Endpoint: ${BEACON_URL}`);

  async function tick() {
    const payload = buildClockPayload();
    try {
      await channel.publish(payload);
      console.log(`→ ${payload.serverTime}  market=${payload.market.status}`);
    } catch (err) {
      console.error("[publish] failed:", err);
    }
  }

  tick();
  const timer = setInterval(tick, interval);

  function shutdown() {
    clearInterval(timer);
    beacon.close();
    console.log("\nStopped.");
    process.exit(0);
  }

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
