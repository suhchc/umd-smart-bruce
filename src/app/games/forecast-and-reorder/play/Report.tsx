import {
  FORECAST_REORDER_FORECAST,
  FORECAST_REORDER_POLICIES,
  type ForecastReorderResult,
  type Policy,
  type ReorderDay,
  type ReorderOrder,
} from "@/lib/forecastReorderTypes";
import { bodyClass, headingClass, panelClass, policyLabels } from "../ui";

const headerCell = "px-3 py-2 text-left text-sm font-semibold";
const numberCell = "px-3 py-2 text-right text-sm tabular-nums";
const rowClass = "border-t border-zinc-200 dark:border-zinc-800";
const tableRegionClass = "mt-3 overflow-x-auto rounded-md border border-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-zinc-800 dark:focus-visible:outline-blue-300";
const tableHeaderClass = "bg-zinc-100 dark:bg-zinc-900";

export function ComparisonReport({ results }: { results: Record<Policy, ForecastReorderResult> }) {
  const original = results.original.summary;
  const revised = results.revised.summary;
  const summary = [
    ["Requests filled", `${original.totalFilled} of ${original.totalDemand}`, `${revised.totalFilled} of ${revised.totalDemand}`],
    ["Fill rate", `${(original.fillRate * 100).toFixed(0)}%`, `${(revised.fillRate * 100).toFixed(0)}%`],
    ["Lost sales", original.totalLost, revised.totalLost],
    ["Average end-of-day stock", original.averageOnHand.toFixed(1), revised.averageOnHand.toFixed(1)],
    ["Ending stock on hand", original.finalOnHand, revised.finalOnHand],
    ["Ending stock on order", original.finalOnOrder, revised.finalOnOrder],
    ["Ending inventory position", original.finalInventoryPosition, revised.finalInventoryPosition],
  ] as const;

  return (
    <div className="mt-6 space-y-5">
      <section className="rounded-xl border border-blue-200 bg-blue-50 p-5 dark:border-blue-900 dark:bg-blue-950/50" aria-labelledby="canvas-heading">
        <h2 id="canvas-heading" className={headingClass}>Return to the Week 12 Canvas checkpoint</h2>
        <p className={bodyClass + " mt-2"}>Keep this report open while you take the Canvas quiz. Use the summary and daily records to select every statement supported by your runs.</p>
      </section>
      <section className={panelClass} aria-labelledby="comparison-heading">
        <h2 id="comparison-heading" className={headingClass}>Policy results</h2>
        <p className={bodyClass + " mt-2"}>Average stock uses the five end-of-day balances. Fill rate is the share of requested units filled.</p>
        <div className={tableRegionClass}>
          <table className="w-full">
            <caption className="sr-only">Original and revised policy results</caption>
            <thead className={tableHeaderClass}>
              <tr>
                <th scope="col" className={headerCell}>Measure</th>
                <th scope="col" className={numberCell + " font-semibold"}>Original <span className="block font-normal">ROP {FORECAST_REORDER_POLICIES.original}</span></th>
                <th scope="col" className={numberCell + " font-semibold"}>Revised <span className="block font-normal">ROP {FORECAST_REORDER_POLICIES.revised}</span></th>
              </tr>
            </thead>
            <tbody>
              {summary.map(([metric, baseline, updated]) => (
                <tr key={metric} className={rowClass}>
                  <th scope="row" className={headerCell + " font-medium"}>{metric}</th>
                  <td className={numberCell}>{baseline}</td>
                  <td className={numberCell}>{updated}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className={panelClass} aria-labelledby="demand-heading">
        <h2 id="demand-heading" className={headingClass}>Forecast and actual demand</h2>
        <p className={bodyClass + " mt-2"}>Both policies used the same forecast and faced the same demand each day.</p>
        <div className={tableRegionClass}>
          <table className="w-full">
            <caption className="sr-only">Daily forecast and actual demand in units</caption>
            <thead className={tableHeaderClass}>
              <tr>
                <th scope="col" className={headerCell}>Day</th>
                <th scope="col" className={numberCell + " font-semibold"}>Forecast</th>
                <th scope="col" className={numberCell + " font-semibold"}>Actual</th>
              </tr>
            </thead>
            <tbody>
              {results.original.days.map(({ day, demand }) => (
                <tr className={rowClass} key={day}>
                  <th scope="row" className={headerCell + " font-medium"}>Day {day}</th>
                  <td className={numberCell}>{FORECAST_REORDER_FORECAST}</td>
                  <td className={numberCell}>{demand}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className={panelClass} aria-labelledby="records-heading">
        <h2 id="records-heading" className={headingClass}>Daily inventory and orders</h2>
        <p className={bodyClass + " mt-2"}>
          The position shown is measured before any new order at that decision point.
          Orders due after Day 5 remain on order at the end of the run.
        </p>
        <p className={bodyClass + " mt-2 md:hidden"}>Scroll across each table to see all columns.</p>
        <div className="mt-5 space-y-6">
          {([results.original, results.revised]).map(({ policy, initialOrder, days }) => (
            <section key={policy} aria-labelledby={policy + "-record-heading"}>
              <h3 id={policy + "-record-heading"} className="font-semibold">{policyLabels[policy]}</h3>
              <p className={bodyClass + " mt-1"}>Before Day 1 · {orderDescription(initialOrder)}</p>
              <DailyLog policy={policy} days={days} />
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}

function orderDescription(order: ReorderOrder | null) {
  return order
    ? `${order.quantity} units due Day ${order.arrivalDay}`
    : "No new order";
}

export function DailyLog({ policy, days }: { policy: Policy; days: ReorderDay[] }) {
  const label = policyLabels[policy] + " daily inventory and orders";

  return (
    <div className={tableRegionClass} tabIndex={0} role="region" aria-label={label}>
      <table className="w-full min-w-[39rem]">
        <caption className="sr-only">{label}</caption>
        <thead className={tableHeaderClass}>
          <tr>
            <th scope="col" className={headerCell}>Day</th>
            <th scope="col" className={numberCell + " font-semibold"}>Received</th>
            <th scope="col" className={numberCell + " font-semibold"}>Demand</th>
            <th scope="col" className={numberCell + " font-semibold"}>Filled</th>
            <th scope="col" className={numberCell + " font-semibold"}>Lost</th>
            <th scope="col" className={numberCell + " font-semibold"}>Closing stock</th>
            <th scope="col" className={numberCell + " font-semibold"}>In transit at check</th>
            <th scope="col" className={numberCell + " font-semibold"}>Position</th>
            <th scope="col" className={headerCell}>New order</th>
          </tr>
        </thead>
        <tbody>
          {days.map(({ day, received, demand, filled, lost, closingOnHand, onOrderAtDecision, inventoryPosition, order }) => (
            <tr key={day} className={rowClass}>
              <th scope="row" className={headerCell + " whitespace-nowrap font-medium"}>Day {day}</th>
              <td className={numberCell}>{received}</td>
              <td className={numberCell}>{demand}</td>
              <td className={numberCell}>{filled}</td>
              <td className={numberCell}>{lost}</td>
              <td className={numberCell}>{closingOnHand}</td>
              <td className={numberCell}>{onOrderAtDecision}</td>
              <td className={numberCell}>{inventoryPosition}</td>
              <td className="px-3 py-2 text-sm">{order ? orderDescription(order) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
