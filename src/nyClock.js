import moment from "moment-timezone";

const NY = "America/New_York";

/**
 * Builds the clock payload for "now" in New York time.
 *
 * `serverTime` matches the format the StrikeSwift clock already parses:
 * "YYYY-MM-DDTHH:mm:ss-04:00" (ISO 8601 with the NY offset, -04:00 in EDT /
 * -05:00 in EST). `market.status` is "open" during regular US equity hours
 * (Mon–Fri, 09:30–16:00 ET), otherwise "closed".
 *
 * @returns {{ serverTime: string, market: { status: "open" | "closed" } }}
 */
export function buildClockPayload() {
  const now = moment().tz(NY);
  return {
    serverTime: now.format("YYYY-MM-DDTHH:mm:ssZ"),
    market: { status: isMarketOpen(now) ? "open" : "closed" },
  };
}

function isMarketOpen(now) {
  const day = now.day(); // 0 = Sunday, 6 = Saturday
  if (day === 0 || day === 6) return false;

  // Minutes since midnight ET.
  const minutes = now.hours() * 60 + now.minutes();
  const open = 9 * 60 + 30; // 09:30
  const close = 16 * 60; // 16:00
  return minutes >= open && minutes < close;
}
