import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { CHOICES, ROUNDS, benchmarks, calculate, costScale, expected, getRoundInfo, makeScenario, realized } from "./shippingModel";
import { makeRecord, renderText } from "./shippingEvidence";
import type { ShippingAttempt } from "./shippingEvidence";

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value)
    .sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)
    .map(([key, entry]) => [key, canonical(entry)]));
}

// Reference hashes calculated with the OM 667 desktop 1.1.0 model.js and
// figure.js. Canonicalization ignores property order and compares every value.
function digest(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex");
}

describe("Shipping Lab desktop compatibility", () => {
  it("matches inputs, realized costs and delivery for all 123 round-plan-delay combinations, and expected metrics", () => {
    const outcomes = ROUNDS.map((round) => {
      const info = getRoundInfo(round);
      const records = info.modes.ocean.delayDays.flatMap((oceanDelay) =>
        info.modes.air.delayDays.map((airDelay) => realized(round, { oceanDelay, airDelay })));
      return { info, expected: expected(round), records };
    });
    expect(outcomes.map(({ records }) => records.length)).toEqual([1, 20, 20]);
    expect(digest(outcomes)).toBe("f86bb41ed17d9d4d2129d3ddd549a5eb8be8eb7cccfd42f270d216ea27b813e0");
    const expectedCosts = ROUNDS.map((round) => CHOICES.map((choice) => Number(expected(round)[choice].totalCost.toFixed(2))));
    expect(expectedCosts).toEqual([[2180, 5465, 8750], [5045, 6855.5, 8666], [11127.5, 9944.75, 8762]]);
    expect(ROUNDS.map(costScale)).toEqual([10000, 20000, 30000]);
  });

  it("matches the seeded outcomes and same-event policy totals for 514 scenario codes", () => {
    const codes = Array.from({ length: 512 }, (_, index) => index.toString(16).toUpperCase().padStart(8, "0"));
    codes.push("A1B2C3D4", "FFFFFFFF");
    const scenarios = codes.map((code) => ({ code, events: makeScenario(code), benchmarks: benchmarks(code) }));
    expect(digest(scenarios)).toBe("af75b0c159c58ffc0b57e8c55ab0ae2f0d62a3e8982e531f2a0a444ec3bbb23a");
  });

  it("matches the checker-accepted first-run and comparison records and both desktop summaries", () => {
    const scenarioCode = "A1B2C3D4";
    const sessionCode = "S-12345678";
    const studentName = "Zoë O’Connor";
    const events = makeScenario(scenarioCode);
    const policies = [
      { label: "first-run", suffix: "F", choices: ["ocean", "split", "ocean"] },
      { label: "replay", suffix: "R", choices: ["air", "split", "air"] },
    ] as const;
    const attempts: ShippingAttempt[] = policies.map(({ label, suffix, choices }) => ({
      label,
      runCode: `${sessionCode}-${suffix}`,
      rounds: ROUNDS.map((round) => {
        const choice = choices[round - 1];
        const event = events[round - 1];
        return { round, information: getRoundInfo(round), choice, reason: "Comparing the delivery and cost tradeoff.",
          event, result: calculate(round, choice, event) };
      }),
    }));
    const inputs = { studentName, scenarioCode, sessionCode };
    const first = makeRecord({ ...inputs, exportType: "first-run", attempts: attempts.slice(0, 1) });
    const comparison = makeRecord({ ...inputs, exportType: "comparison", attempts });
    expect(digest(first)).toBe("1126513999e49d59e7e215fbd01b396676c03ae8402b79516d194ebbee931b14");
    expect(digest(comparison)).toBe("b5b2bb142802a9071efbec9fd7485e27c0166798520578e4003659a444c54d6b");
    expect(digest(renderText(first))).toBe("3e103ebaba218c381a16f33ed9f0ec723e7e891a3a1f2d247fe57dc828b9ddf5");
    expect(digest(renderText(comparison))).toBe("640ccfa56ec6fca66bd7db33036a588c5024f9759b1c217d80ce2bb965f3c83d");
    expect(comparison.attempts[0]).toEqual(first.attempts[0]);
    expect(() => makeRecord({ ...inputs, exportType: "first-run", attempts: [{ ...attempts[0], rounds: [] }] })).toThrow();
  });
});
