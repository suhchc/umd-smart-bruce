
import { costReversal, serviceTie } from "./shippingLearning";
import type { ShippingRecord } from "./shippingEvidence";
import { calculate, CHOICES, expected, ROUNDS, type Choice } from "./shippingModel";

type EnrolledRun = {
  userId: string;
  completedAt: Date | null;
  original: ShippingRecord | null;
};

export const DELIVERY_SHARES = [0, 50, 100] as const;

// Filter by the current roster and count at most one original run per student.
export function classShippingInsights(enrolledIds: ReadonlySet<string>, runs: readonly EnrolledRun[]) {
  const originalRounds = new Map<string, ShippingRecord["attempts"][number]["rounds"]>();
  for (const { userId, completedAt, original } of runs) {
    const attempt = original?.attempts[0];
    if (enrolledIds.has(userId) && completedAt && original?.exportType === "first-run" &&
      attempt?.label === "first-run" && attempt.rounds.length === ROUNDS.length) {
      originalRounds.set(userId, attempt.rounds);
    }
  }
  const completeCount = originalRounds.size;

  return {
    completeCount,
    rounds: ROUNDS.map((round) => {
      const rows = Array.from(originalRounds.values()).flatMap((history) =>
        history.filter((row) => row.round === round));
      return {
        round,
        count: rows.length,
        modes: CHOICES.map((choice) => {
          const outcomes = rows.filter((row) => row.choice === choice).map((row) => row.result);
          const count = outcomes.length;
          const mean = (field: "totalCost" | "emissions" | "onTimePct") =>
            count ? outcomes.reduce((total, result) => total + result[field], 0) / count : null;
          return { choice, count, cost: mean("totalCost"), emissions: mean("emissions"), delivery: mean("onTimePct") };
        }),
        delivery: DELIVERY_SHARES.map((share) => ({
          share,
          count: rows.filter((row) => row.result.onTimePct === share).length,
        })),
        sameService: rows.filter((row) => serviceTie(row)).length,
        costReversals: rows.filter((row) => costReversal(row)).length,
      };
    }),
  };
}

export function fictionalShippingDebrief() {
  const round = 3;
  const choice: Choice = "ocean";
  const before = expected(round)[choice];
  const cases = [0, 21].map((oceanDelay) => ({
    oceanDelay,
    result: calculate(round, choice, { oceanDelay, airDelay: 0 }),
  }));
  return { round, choice, before, cases };
}
