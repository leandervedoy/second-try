import { expect, test } from "bun:test";

import { CONDITION_INFO, CONDITIONS, SHARE_MAX_PERCENT, SHARE_MIN_PERCENT, timeLeft } from "./vedoy";

test("every grade's usual share stays inside the 30–80% Vedoy allows", () => {
  expect([SHARE_MIN_PERCENT, SHARE_MAX_PERCENT]).toEqual([30, 80]);
  for (const c of CONDITIONS) {
    const [low, high] = CONDITION_INFO[c].share;
    expect(low).toBeGreaterThanOrEqual(SHARE_MIN_PERCENT);
    expect(high).toBeLessThanOrEqual(SHARE_MAX_PERCENT);
    expect(low).toBeLessThan(high);
  }
});

test("a better grade never gives a lower share than a worse one", () => {
  const shares = CONDITIONS.map((c) => CONDITION_INFO[c].share);
  for (let i = 1; i < shares.length; i++) {
    const better = shares[i - 1];
    const worse = shares[i];
    if (!better || !worse) throw new Error("missing grade");
    expect(better[0]).toBeGreaterThanOrEqual(worse[0]);
    expect(better[1]).toBeGreaterThanOrEqual(worse[1]);
  }
});

const now = new Date("2026-12-19T12:00:00Z").getTime();

test("time left in a bidding round counts days and hours, then hours and minutes, then minutes", () => {
  expect(timeLeft("2026-12-21T16:30:00Z", now)).toBe("2 days 4 hours left");
  expect(timeLeft("2026-12-20T12:00:00Z", now)).toBe("1 day left");
  expect(timeLeft("2026-12-19T15:12:00Z", now)).toBe("3 hours 12 min left");
  expect(timeLeft("2026-12-19T12:35:00Z", now)).toBe("35 min left");
});

test("a bidding round past its deadline reads as ended", () => {
  expect(timeLeft("2026-12-19T11:59:00Z", now)).toBe("Ended");
});
