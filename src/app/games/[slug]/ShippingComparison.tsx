"use client";

import { useId, useState } from "react";
import { differences, money, names, number } from "@/lib/shippingEvidence";
import { defaultAlternative, reflection } from "@/lib/shippingLearning";
import { CHOICES, expected, realized, type Choice, type Comparison, type RoundResult } from "@/lib/shippingModel";

const tableCell = "border-b border-zinc-200 px-3 py-2.5 text-left dark:border-zinc-700";
const muted = "text-sm text-zinc-600 dark:text-zinc-300";

export function ShippingPlanTable({ title, values, highlightedPlan, planLabel }: {
  title: string;
  values: Comparison;
  highlightedPlan: Choice;
  planLabel: "Committed plan" | "Plan being calculated";
}) {
  return (
    <div role="region" aria-label={title} tabIndex={0} className="mt-4 overflow-x-auto rounded-sm focus-visible:outline-2 focus-visible:outline-blue-600">
      <table className="w-full min-w-164 text-sm tabular-nums">
        <caption className="pb-2 text-left font-semibold">{title}</caption>
        <thead className="bg-zinc-100 dark:bg-zinc-800">
          <tr>
            {["Plan", "Freight", "Holding", "Late charges", "Total cost", "Freight kg CO₂e", "Share of units on time"].map((label) => (
              <th scope="col" className={tableCell} key={label}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {CHOICES.map((plan) => {
            const value = values[plan];
            const highlighted = plan === highlightedPlan;
            return (
              <tr key={plan} className={highlighted ? "bg-blue-50 dark:bg-blue-950/40" : undefined}>
                <th scope="row" className={tableCell}>
                  {names[plan]}
                  {highlighted && <span className="block text-xs font-normal">{planLabel}</span>}
                </th>
                <td className={tableCell}>{money(value.shippingCost)}</td>
                <td className={tableCell}>{money(value.holdingCost)}</td>
                <td className={tableCell}>{money(value.lateCost)}</td>
                <td className={`${tableCell} font-semibold`}>{money(value.totalCost)}</td>
                <td className={tableCell}>{number(value.emissions)}</td>
                <td className={tableCell}>{number(value.onTimePct)}%</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ShippingComparison({ row, instructor = false }: { row: RoundResult; instructor?: boolean }) {
  const [alternative, selectAlternative] = useState<Choice>(() => defaultAlternative(row.choice));
  const label = useId();
  const selector = useId();
  const forecasts = expected(row.round);
  const outcomes = realized(row.round, row.event);
  const forecast = forecasts[row.choice];
  const otherForecast = forecasts[alternative];
  const actual = outcomes[row.choice];
  const otherActual = outcomes[alternative];
  const before = differences(forecast, otherForecast);
  const after = differences(actual, otherActual);
  const rows = [
    ["Expected total cost", money(forecast.totalCost), money(otherForecast.totalCost), before[0] === "No change" ? money(0) : before[0]],
    ["Actual total cost", money(actual.totalCost), money(otherActual.totalCost), after[0] === "No change" ? money(0) : after[0]],
    ["Freight emissions", `${number(actual.emissions)} kg CO₂e`, `${number(otherActual.emissions)} kg CO₂e`, after[1] === "No change" ? "0 kg CO₂e" : after[1]],
    ["Expected share on time", `${number(forecast.onTimePct)}%`, `${number(otherForecast.onTimePct)}%`, before[2] === "No change" ? "0 pp" : before[2]],
    ["Actual share on time", `${number(actual.onTimePct)}%`, `${number(otherActual.onTimePct)}%`, after[2] === "No change" ? "0 pp" : after[2]],
  ];

  return (
    <div className="mt-4 space-y-4">
      <dl className="grid grid-cols-3 gap-2 rounded-lg bg-zinc-100 p-3 text-center dark:bg-zinc-800">
        <div><dt className={muted}>Deadline</dt><dd className="font-semibold">Day {row.information.deadline}</dd></div>
        <div><dt className={muted}>Ocean arrival</dt><dd className="font-semibold">Day {actual.arrivals.ocean}</dd><dd className={muted}>{row.event.oceanDelay} extra days</dd></div>
        <div><dt className={muted}>Air arrival</dt><dd className="font-semibold">Day {actual.arrivals.air}</dd><dd className={muted}>{row.event.airDelay} extra days</dd></div>
      </dl>
      <div className="rounded-lg border-l-4 border-l-[#ffcb05] bg-zinc-50 p-4 dark:bg-zinc-950">
        <p><strong>Committed plan</strong> · {names[row.choice]}</p>
        <p className="mt-1 wrap-anywhere whitespace-pre-wrap">{row.reason}</p>
      </div>
      <section aria-labelledby={label}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 id={label} className="text-lg font-semibold">Compare shipping plans</h3>
            <p className={muted}>Both plans face the same realized delays. Emissions depend on the freight mode.</p>
          </div>
          <div className="flex w-full flex-col gap-1 sm:w-auto">
            <label className="text-sm font-semibold" htmlFor={selector}>Alternative plan</label>
            <select id={selector} value={alternative} onChange={(event) => selectAlternative(event.target.value as Choice)} className="rounded-md border border-zinc-400 bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-blue-600 dark:bg-zinc-950">
              {CHOICES.filter((choice) => choice !== row.choice).map((choice) => <option key={choice} value={choice}>{names[choice]}</option>)}
            </select>
          </div>
        </div>
        <dl className="mt-3 divide-y divide-zinc-200 text-sm tabular-nums sm:hidden dark:divide-zinc-700" aria-live="polite">
          {rows.map(([measure, chosen, other, delta]) => (
            <div key={measure} className="py-2">
              <dt className="font-semibold">{measure}</dt>
              <dd className="mt-1 flex justify-between gap-1"><span>{names[row.choice]}</span><span>{chosen}</span></dd>
              <dd className="flex justify-between gap-1"><span>{names[alternative]}</span><span>{other}</span></dd>
              <dd className="mt-1 flex justify-between gap-1 rounded bg-blue-50 px-1 py-1 font-semibold dark:bg-blue-950/40"><span>Difference</span><span>{delta}</span></dd>
            </div>
          ))}
        </dl>
        <div tabIndex={0} role="region" aria-label="Plan difference table" className="mt-3 hidden sm:block overflow-x-auto rounded-sm focus-visible:outline-2 focus-visible:outline-blue-600">
          <table className="w-full min-w-122 text-sm tabular-nums">
            <caption className="sr-only">Expected and actual outcomes for the committed plan and the selected alternative</caption>
            <thead className="bg-zinc-100 dark:bg-zinc-800">
              <tr>
                <th scope="col" className={tableCell}>Measure</th>
                <th scope="col" className={tableCell}>Committed plan<span className="block font-normal">{names[row.choice]}</span></th>
                <th scope="col" className={tableCell}>Alternative<span className="block font-normal">{names[alternative]}</span></th>
                <th scope="col" className={`${tableCell} bg-blue-50 dark:bg-blue-950/40`}>Difference</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([measure, chosen, other, delta]) => (
                <tr key={measure}>
                  <th scope="row" className={`${tableCell} font-medium`}>{measure}</th>
                  <td className={tableCell}>{chosen}</td>
                  <td className={tableCell}>{other}</td>
                  <td className={`${tableCell} bg-blue-50 font-semibold dark:bg-blue-950/40`}>{delta}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={`mt-2 ${muted}`}>Difference is the committed plan minus the alternative. <abbr title="percentage points">pp</abbr> means percentage points.</p>
      </section>
      {!instructor && (
        <section className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-700 dark:bg-amber-950/60" aria-label="Reflection question">
          <p className="text-sm font-semibold">Consider for your Canvas reflection</p>
          <p className="mt-1 text-sm" aria-live="polite">{reflection(row, alternative)}</p>
        </section>
      )}
      <details className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-700">
        <summary className="cursor-pointer rounded-sm font-semibold focus-visible:outline-2 focus-visible:outline-blue-600">Show all three plans and cost details</summary>
        <ShippingPlanTable title="Expected outcomes before commitment" values={forecasts} highlightedPlan={row.choice} planLabel="Committed plan" />
        <ShippingPlanTable title="Realized outcomes under the same arrivals" values={outcomes} highlightedPlan={row.choice} planLabel="Committed plan" />
      </details>
    </div>
  );
}
