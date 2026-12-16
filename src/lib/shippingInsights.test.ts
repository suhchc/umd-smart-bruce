
import { describe, expect, it } from "vitest";
import { makeRecord } from "./shippingEvidence";
import { classShippingInsights, fictionalShippingDebrief } from "./shippingInsights";
import { calculate, getRoundInfo, makeScenario, ROUNDS, type Choice, type RoundResult } from "./shippingModel";

const completedAt = new Date("2027-02-21T16:00:00Z");

function record(session: string, scenarioCode: string, choices: Choice[], label: "first-run" | "practice" = "first-run") {
  const sessionCode = `S-${session}`;
  const events = makeScenario(scenarioCode);
  const rounds = ROUNDS.map((round): RoundResult => {
    const choice = choices[round - 1];
    const event = events[round - 1];
    return {
      round, information: getRoundInfo(round), choice, event,
      reason: "Fictional test decision",
      result: calculate(round, choice, event),
    };
  });
  return makeRecord({
    studentName: "Fictional student",
    scenarioCode, sessionCode, exportType: label,
    attempts: [{ label, runCode: `${sessionCode}-${label === "first-run" ? "F" : "P"}`, rounds }],
  });
}

describe("Shipping Lab class insights", () => {
  it("summarizes complete original first runs of currently enrolled students", () => {
    const example = record("00112233", "6D15D870", ["ocean", "split", "air"]);
    const other = record("00112244", "00000004", ["ocean", "ocean", "ocean"]);
    const results = classShippingInsights(new Set(["A", "B", "C", "D"]), [
      { userId: "A", completedAt, original: example },
      { userId: "B", completedAt, original: other },
      { userId: "C", completedAt: null, original: other },
      { userId: "D", completedAt, original: record("00112266", "00000004", ["split", "air", "air"], "practice") },
      { userId: "former", completedAt, original: record("00112277", "00000004", ["split", "air", "air"]) },
    ]);

    expect(results.completeCount).toBe(2);
    const [first, second, third] = results.rounds;
    expect(first).toMatchObject({ round: 1, count: 2, sameService: 2, costReversals: 0 });
    expect(first.modes[0]).toEqual({ choice: "ocean", count: 2, cost: 2180, emissions: 500, delivery: 100 });
    expect(first.modes[1]).toEqual({ choice: "split", count: 0, cost: null, emissions: null, delivery: null });
    expect(first.delivery).toEqual([{ share: 0, count: 0 }, { share: 50, count: 0 }, { share: 100, count: 2 }]);
    expect(second.modes[1]).toEqual({ choice: "split", count: 1, cost: 5420, emissions: 2250, delivery: 100 });
    expect(third.costReversals).toBeGreaterThanOrEqual(1);
    expect(third.modes[2]).toEqual({ choice: "air", count: 1, cost: 8600, emissions: 4000, delivery: 100 });
  });

  it("handles an empty roster and preserves the no-observation state", () => {
    const results = classShippingInsights(new Set(), []);
    expect(results.completeCount).toBe(0);
    expect(results.rounds[2].modes.every(({ count, cost }) => count === 0 && cost === null)).toBe(true);
  });

  it("uses the shipping model to compare two identical decisions under different delays", () => {
    const debrief = fictionalShippingDebrief();
    expect(debrief.round).toBe(3);
    expect(debrief.before.totalCost).toBeCloseTo(11_127.50);
    expect(debrief.cases.map(({ oceanDelay, result }) =>
      [oceanDelay, result.arrivals.ocean, result.totalCost, result.onTimePct, result.emissions]))
      .toEqual([[0, 24, 2030, 100, 500], [21, 45, 26000, 0, 500]]);
  });
});
