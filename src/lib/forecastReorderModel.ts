import "server-only";

import {
  FORECAST_REORDER_CASE,
  FORECAST_REORDER_POLICIES,
  type ForecastReorderResult,
  type Policy,
  type ReorderDay,
  type ReorderOrder,
} from "./forecastReorderTypes";

const MAX_DAILY_DEMAND = 10_000;

function isValidDemand(demand: unknown): demand is number[] {
  return Array.isArray(demand) && demand.length === FORECAST_REORDER_CASE.days &&
    demand.every((count) => Number.isInteger(count) && count >= 0 && count <= MAX_DAILY_DEMAND) &&
    demand.some((count) => count > 0);
}

// Keep the approved quiz path in the private Bruce runtime configuration.
export function readForecastReorderV1Demand(): number[] | null {
  const configured = process.env.FORECAST_REORDER_V1_DEMAND;
  if (!configured) return null;
  try {
    const demand: unknown = JSON.parse(configured);
    return isValidDemand(demand) ? demand : null;
  } catch {
    return null;
  }
}

export function simulateForecastReorder(
  caseVersion: string,
  demandByDay: readonly number[],
  policy: Policy,
): ForecastReorderResult {
  if (caseVersion !== FORECAST_REORDER_CASE.version) {
    throw new Error("Unknown Forecast and Reorder case.");
  }
  if (!isValidDemand(demandByDay)) {
    throw new Error("Invalid Forecast and Reorder session data.");
  }

  const config = FORECAST_REORDER_CASE;
  const reorderPoint = FORECAST_REORDER_POLICIES[policy];
  const arrivals = new Map<number, number>([[1, config.initialOnOrder]]);
  const onOrder = () => [...arrivals.values()].reduce((total, quantity) => total + quantity, 0);
  let onHand: number = config.initialOnHand;
  const placeOrder = (day: number, inventoryPosition: number): ReorderOrder | null => {
    if (inventoryPosition > reorderPoint) return null;

    // An order placed at close arrives after three full intervening days.
    const arrivalDay = day + config.actualLeadTime + 1;
    arrivals.set(arrivalDay, (arrivals.get(arrivalDay) ?? 0) + config.lotSize);
    return { placedDay: day, arrivalDay, quantity: config.lotSize, inventoryPosition };
  };

  const initialOrder = placeOrder(0, onHand + onOrder());
  const days: ReorderDay[] = demandByDay.map((demand, index) => {
    const day = index + 1;
    const openingOnHand = onHand;
    const received = arrivals.get(day) ?? 0;
    arrivals.delete(day);
    const filled = Math.min(openingOnHand + received, demand);
    onHand = openingOnHand + received - filled;
    const onOrderAtDecision = onOrder();
    const inventoryPosition = onHand + onOrderAtDecision;
    const order = placeOrder(day, inventoryPosition);
    return {
      day,
      openingOnHand,
      received,
      demand,
      filled,
      lost: demand - filled,
      closingOnHand: onHand,
      onOrderAtDecision,
      inventoryPosition,
      order,
    };
  });

  const totalDemand = days.reduce((total, day) => total + day.demand, 0);
  const totalFilled = days.reduce((total, day) => total + day.filled, 0);
  const finalOnOrder = onOrder();
  return {
    policy,
    initialOrder,
    days,
    summary: {
      totalDemand,
      totalFilled,
      totalLost: totalDemand - totalFilled,
      fillRate: totalFilled / totalDemand,
      finalOnHand: onHand,
      averageOnHand: days.reduce((total, day) => total + day.closingOnHand, 0) / days.length,
      finalOnOrder,
      finalInventoryPosition: onHand + finalOnOrder,
    },
  };
}
