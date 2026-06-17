import "dotenv/config";
import WebSocket from "ws";
import { Beacon } from "unbroker-beacon";
import { mintBeaconToken } from "./beaconToken.js";
import { buildClockPayload } from "./nyClock.js";

const {
  BEACON_PUBLIC_KEY,
  BEACON_JWT_SECRET,
  BEACON_CHANNEL = "public.clock.ny",
  BEACON_URL = "wss://beacon.cloud.unbroker.app",
  PUBLISH_INTERVAL_MS = "1000",
} = process.env;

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
    console.log(
      `→ ${payload.serverTime}  market=${payload.market.status}`
    );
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
