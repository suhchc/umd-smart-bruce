// Shipping Lab model 1.1.0. Keep the inputs and seeded draw order compatible
// with the OM 667 desktop game and record checker.
export const VERSION = "1.1.0";
export const ROUNDS = [1, 2, 3] as const;
export const CHOICES = ["ocean", "split", "air"] as const;
const MODES = ["ocean", "air"] as const;

export type Choice = typeof CHOICES[number];
export type Round = typeof ROUNDS[number];
type Mode = typeof MODES[number];

export interface ShippingEvent {
  oceanDelay: number;
  airDelay: number;
}

interface ModeInfo {
  unitCost: number;
  emissionsPerUnit: number;
  baseDays: number;
  delayDays: number[];
  probabilities: number[];
}

export interface RoundInfo {
  round: Round;
  title: string;
  quantity: number;
  deadline: number;
  modes: Record<Mode, ModeInfo>;
  holdingPerDay: number;
  latePerDay: number;
}

export interface Metrics {
  shippingCost: number;
  holdingCost: number;
  lateCost: number;
  totalCost: number;
  emissions: number;
  onTimePct: number;
}

export interface Totals extends Metrics {
  onTimeUnits: number;
  quantity: number;
}

export interface Result extends Totals {
  arrivals: Record<Mode, number>;
}

export interface RoundResult {
  round: Round;
  information: RoundInfo;
  choice: Choice;
  reason: string;
  event: ShippingEvent;
  result: Result;
}

export type Comparison = Record<Choice, Metrics>;

const TITLES = ["Learn the tradeoff", "Choose under uncertainty", "Respond to greater pressure"];
const sumKeys = ["shippingCost", "holdingCost", "lateCost", "totalCost", "emissions", "onTimeUnits", "quantity"] as const;
const metricKeys = ["totalCost", "emissions", "onTimePct", "shippingCost", "holdingCost", "lateCost"] as const;

export function validName(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 120 &&
    value === value.trim() && !Array.from(value).some((character) => {
      const point = character.charCodeAt(0);
      return point < 32 || point === 127;
    });
}

export function getRoundInfo(round: number): RoundInfo {
  if (round !== 1 && round !== 2 && round !== 3) throw new Error("Round must be 1, 2, or 3.");
  const oceanProbabilities = [[1], [0.45, 0.20, 0.15, 0.12, 0.08], [0.25, 0.20, 0.20, 0.20, 0.15]];
  return {
    round,
    title: TITLES[round - 1],
    quantity: 1000,
    deadline: round === 3 ? 25 : 30,
    modes: {
      ocean: {
        unitCost: 2,
        emissionsPerUnit: 0.5,
        baseDays: 24,
        delayDays: round === 1 ? [0] : [0, 4, 8, 14, 21],
        probabilities: oceanProbabilities[round - 1],
      },
      air: {
        unitCost: 8,
        emissionsPerUnit: 4,
        baseDays: 5,
        delayDays: round === 1 ? [0] : [0, 3, 10, 24],
        probabilities: round === 1 ? [1] : [0.65, 0.20, 0.10, 0.05],
      },
    },
    holdingPerDay: 0.03,
    latePerDay: 1.2,
  };
}

export function makeScenario(code: string): ShippingEvent[] {
  if (!/^[0-9A-F]{8}$/.test(code)) throw new Error("Scenario code must be eight uppercase hexadecimal characters.");
  let state = parseInt(code, 16) >>> 0;

  function draw() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function pick(mode: ModeInfo) {
    const roll = draw();
    let cumulative = 0;
    for (let i = 0; i < mode.delayDays.length - 1; i++) {
      cumulative += mode.probabilities[i];
      if (roll < cumulative) return mode.delayDays[i];
    }
    return mode.delayDays[mode.delayDays.length - 1];
  }

  return ROUNDS.map((round) => {
    if (round === 1) return { oceanDelay: 0, airDelay: 0 };
    const { modes } = getRoundInfo(round);
    return { oceanDelay: pick(modes.ocean), airDelay: pick(modes.air) };
  });
}

function emptyTotals(): Totals {
  return { shippingCost: 0, holdingCost: 0, lateCost: 0, totalCost: 0, emissions: 0, onTimeUnits: 0, quantity: 0, onTimePct: 0 };
}

export function calculate(round: number, choice: Choice, event: ShippingEvent): Result {
  const info = getRoundInfo(round);
  if (!CHOICES.includes(choice)) throw new Error("Choose ocean, split, or air.");
  if (![event.oceanDelay, event.airDelay].every((delay) => Number.isInteger(delay) && delay >= 0)) {
    throw new Error("Delays must be nonnegative whole days.");
  }

  const airShare = { ocean: 0, split: 0.5, air: 1 }[choice];
  const result: Result = {
    ...emptyTotals(),
    quantity: info.quantity,
    arrivals: {
      ocean: info.modes.ocean.baseDays + event.oceanDelay,
      air: info.modes.air.baseDays + event.airDelay,
    },
  };

  for (const modeName of MODES) {
    const mode = info.modes[modeName];
    const quantity = info.quantity * (modeName === "air" ? airShare : 1 - airShare);
    const arrival = result.arrivals[modeName];
    result.shippingCost += quantity * mode.unitCost;
    result.holdingCost += quantity * Math.max(0, info.deadline - arrival) * info.holdingPerDay;
    result.lateCost += quantity * Math.max(0, arrival - info.deadline) * info.latePerDay;
    result.emissions += quantity * mode.emissionsPerUnit;
    if (arrival <= info.deadline) result.onTimeUnits += quantity;
  }

  result.totalCost = result.shippingCost + result.holdingCost + result.lateCost;
  result.onTimePct = 100 * result.onTimeUnits / result.quantity;
  return result;
}

export function aggregate(results: readonly Totals[]): Totals {
  const total = emptyTotals();
  for (const result of results) {
    for (const key of sumKeys) total[key] += result[key];
  }
  total.onTimePct = total.quantity ? 100 * total.onTimeUnits / total.quantity : 0;
  return total;
}

function mapChoices<T>(value: (choice: Choice) => T): Record<Choice, T> {
  return { ocean: value("ocean"), split: value("split"), air: value("air") };
}

export function benchmarks(code: string): Record<Choice, Totals> {
  const events = makeScenario(code);
  return mapChoices((choice) => aggregate(ROUNDS.map((round) => calculate(round, choice, events[round - 1]))));
}

export function realized(round: number, event: ShippingEvent): Record<Choice, Result> {
  return mapChoices((choice) => calculate(round, choice, event));
}

function possibleDelays(round: number) {
  const { modes: { ocean, air } } = getRoundInfo(round);
  return ocean.delayDays.flatMap((oceanDelay, o) => air.delayDays.map((airDelay, a) => ({
    event: { oceanDelay, airDelay },
    weight: ocean.probabilities[o] * air.probabilities[a],
  })));
}

export function expected(round: number): Comparison {
  const outcomes = possibleDelays(round).map(({ event, weight }) => ({ values: realized(round, event), weight }));
  return mapChoices((choice) => {
    const result: Metrics = { shippingCost: 0, holdingCost: 0, lateCost: 0, totalCost: 0, emissions: 0, onTimePct: 0 };
    for (const { values, weight } of outcomes) {
      for (const key of metricKeys) result[key] += weight * values[choice][key];
    }
    return result;
  });
}

export function costScale(round: number): number {
  const highestCost = Math.max(...possibleDelays(round).flatMap(({ event }) =>
    Object.values(realized(round, event)).map((result) => result.totalCost)));
  return Math.ceil(highestCost / 5000) * 5000;
}
