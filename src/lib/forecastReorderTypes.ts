import { simpleMovingAverage } from "./forecasting";

// The Canvas quiz and existing instructor sessions use these versioned inputs.
export const FORECAST_REORDER_CASE = {
  version: "forecast-reorder-v1",
  history: [14, 16, 22, 28],
  initialOnHand: 48,
  initialOnOrder: 28,
  safetyStock: 10,
  lotSize: 60,
  originalLeadTime: 2,
  actualLeadTime: 3,
  days: 5,
} as const;

export const FORECAST_REORDER_FORECAST = simpleMovingAverage(
  [...FORECAST_REORDER_CASE.history],
  3,
);

export const FORECAST_REORDER_POLICIES = {
  original: FORECAST_REORDER_FORECAST * FORECAST_REORDER_CASE.originalLeadTime
    + FORECAST_REORDER_CASE.safetyStock,
  revised: FORECAST_REORDER_FORECAST * FORECAST_REORDER_CASE.actualLeadTime
    + FORECAST_REORDER_CASE.safetyStock,
} as const;

export type Policy = keyof typeof FORECAST_REORDER_POLICIES;
export type ForecastReorderPrediction = "shortage" | "no-shortage";

export interface ReorderOrder {
  placedDay: number;
  arrivalDay: number;
  quantity: number;
  inventoryPosition: number;
}

export interface ReorderDay {
  day: number;
  openingOnHand: number;
  received: number;
  demand: number;
  filled: number;
  lost: number;
  closingOnHand: number;
  onOrderAtDecision: number;
  inventoryPosition: number;
  order: ReorderOrder | null;
}

export interface ForecastReorderSummary {
  totalDemand: number;
  totalFilled: number;
  totalLost: number;
  fillRate: number;
  finalOnHand: number;
  averageOnHand: number;
  finalOnOrder: number;
  finalInventoryPosition: number;
}

export interface ForecastReorderResult {
  policy: Policy;
  initialOrder: ReorderOrder | null;
  days: ReorderDay[];
  summary: ForecastReorderSummary;
}

export interface ForecastReorderSessionSummary {
  id: string;
  name: string;
  caseVersion: string;
  code: string;
  isOpen: boolean;
  createdAt: string;
}

export interface ForecastReorderPlay {
  session: { id: string; name: string; caseVersion: string };
  completed: Policy[];
  run: {
    policy: Policy;
    day: number;
    days: ReorderDay[];
    initialOrder: ReorderOrder | null;
    prediction?: ForecastReorderPrediction;
  } | null;
  comparison: Record<Policy, ForecastReorderResult> | null;
}

export type ForecastReorderActionState = { error?: string };
