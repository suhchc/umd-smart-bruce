import { CHOICES, expected, getRoundInfo, realized, type Choice, type RoundResult } from "./shippingModel";
import { money, names, number, type ShippingRecord } from "./shippingEvidence";

export function defaultAlternative(choice: Choice): Choice {
  return choice === "ocean" ? "air" : "ocean";
}

export function costReversal(row: RoundResult, alternative = defaultAlternative(row.choice)) {
  const forecast = expected(row.round);
  const actual = realized(row.round, row.event);
  return (forecast[row.choice].totalCost - forecast[alternative].totalCost) *
    (actual[row.choice].totalCost - actual[alternative].totalCost) < 0;
}

export function serviceTie(row: RoundResult) {
  const actual = realized(row.round, row.event);
  return CHOICES.every(plan => actual[plan].onTimePct === actual.ocean.onTimePct);
}

export function reflection(row: RoundResult, alternative = defaultAlternative(row.choice)) {
  if (row.round === 1) return "All three plans met the deadline. How do early arrivals affect holding cost, and what else changes when you use air?";
  if (costReversal(row, alternative)) {
    return "The lower expected cost and the lower actual cost belong to different plans. With only the information available at dispatch, would you make the same choice again?";
  }
  if (serviceTie(row)) return "All three plans delivered the same share on time. Did they expose the company to the same delivery risk at dispatch?";
  if (row.choice === "split") return "Only half the order arrived on time. Which products would you have prioritized, and why?";
  if (row.choice === "air" && row.result.onTimePct === 100) {
    return "Air protected the deadline. How did that change total cost and emissions compared with the alternative?";
  }
  if (row.choice === "ocean" && row.result.onTimePct === 0) {
    return "Ocean arrived late. What information would have justified expediting part of the shipment?";
  }
  return "Which delay changed the value of faster freight? What would you check before booking the next order?";
}

// These calculations use only the probabilities disclosed at dispatch.
export function delayBreakdown(round: number, choice: Choice) {
  const info = getRoundInfo(round);
  let fullOnTimeProbability = 1;
  const lines = (["ocean", "air"] as const).flatMap(mode => {
    if (choice !== mode && choice !== "split") return [];
    const { baseDays, delayDays, probabilities } = info.modes[mode];
    const units = info.quantity / (choice === "split" ? 2 : 1);
    let onTime = 0;
    const rows = delayDays.map((delay, index) => {
      const probability = probabilities[index];
      const daysLate = Math.max(0, baseDays + delay - info.deadline);
      if (!daysLate) onTime += probability;
      const lateCharge = units * info.latePerDay * daysLate;
      return { mode, units, delay, probability, daysLate, lateCharge, weightedCharge: probability * lateCharge };
    });
    fullOnTimeProbability *= onTime;
    return rows;
  });
  return { lines, fullOnTimeProbability };
}

// Stable, plain text for pasting into a memo. No UI state or replay evidence.
export function compactAppendix(record: ShippingRecord) {
  const first = record.attempts[0];
  if (record.exportType !== "first-run" || first?.label !== "first-run" || first.rounds.length !== 3) {
    throw new Error("Appendix A requires a completed first run.");
  }
  const lines = [
    "Appendix A — Sustainable Shipping Lab",
    `${record.studentName} | ${first.runCode} | Model ${record.gameVersion} | Scenario ${record.scenarioCode}`,
    `First-run total · ${money(first.totals.totalCost)} | ${number(first.totals.emissions)} kg CO₂e | ${number(first.totals.onTimePct)}% of units on time`,
    "For each plan, the arrow goes from expected to actual. Freight emissions are fixed for that plan.",
  ];
  for (const row of first.rounds) {
    const before = expected(row.round);
    const after = realized(row.round, row.event);
    lines.push("", `Round ${row.round} · Chose ${names[row.choice]} · Due day ${row.information.deadline}`,
      `Ocean arrived day ${row.result.arrivals.ocean} | Air arrived day ${row.result.arrivals.air}`,
      `Reason at dispatch — ${row.reason}`);
    for (const plan of CHOICES) {
      const a = before[plan], b = after[plan];
      lines.push(`${names[plan]} | ${money(a.totalCost)} → ${money(b.totalCost)} | ${number(b.emissions)} kg CO₂e | ${number(a.onTimePct)}% → ${number(b.onTimePct)}% on time`);
    }
  }
  return lines.join("\n");
}
