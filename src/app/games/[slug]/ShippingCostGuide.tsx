"use client";

import { useId, useState } from "react";
import { money, names, number } from "@/lib/shippingEvidence";
import { delayBreakdown } from "@/lib/shippingLearning";
import { ShippingPlanTable } from "./ShippingComparison";
import { CHOICES, type Choice, type Comparison, type RoundInfo } from "@/lib/shippingModel";

const cell = "border-b border-zinc-200 px-3 py-2 text-left dark:border-zinc-700";
const muted = "text-sm text-zinc-600 dark:text-zinc-300";

export function ShippingCostGuide({ info, forecast }: { info: RoundInfo; forecast: Comparison }) {
  const [choice, setChoice] = useState<Choice>("ocean");
  const id = useId();
  const { lines, fullOnTimeProbability } = delayBreakdown(info.round, choice);
  const metrics = forecast[choice];
  const percent = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const risk = Math.max(0, 100 * (1 - fullOnTimeProbability));
  return (
    <details className="mt-4 rounded-lg border border-zinc-200 p-4 dark:border-zinc-700">
      <summary className="cursor-pointer rounded-sm font-semibold focus-visible:outline-2 focus-visible:outline-blue-600">How are the expected results calculated?</summary>
      <div className="mt-3 space-y-4">
        <p className={muted}>Total cost = freight + early holding + late charges. The expected amounts weight each possible arrival by its probability.</p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm font-semibold" htmlFor={id}>Calculate for</label>
          <select id={id} value={choice} onChange={(event) => setChoice(event.target.value as Choice)} className="rounded-md border border-zinc-400 bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-blue-600 dark:bg-zinc-950">
            {CHOICES.map((plan) => <option key={plan} value={plan}>{names[plan]}</option>)}
          </select>
        </div>
        <div tabIndex={0} role="region" aria-label="Expected late charge calculation" className="overflow-x-auto rounded-sm focus-visible:outline-2 focus-visible:outline-blue-600">
          <table className="w-full min-w-142 text-sm tabular-nums">
            <caption className="pb-2 text-left font-semibold">How each delay contributes to expected late charges</caption>
            <thead className="bg-zinc-100 dark:bg-zinc-800">
              <tr>{["Mode and units", "Extra delay", "Chance", "Days late", "Late charge", "Weighted charge"].map((label) => <th scope="col" className={cell} key={label}>{label}</th>)}</tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={`${line.mode}/${line.delay}`}>
                  <th scope="row" className={`${cell} font-medium capitalize`}>{line.mode} · {number(line.units)}</th>
                  <td className={cell}>{line.delay} days</td>
                  <td className={cell}>{number(line.probability * 100)}%</td>
                  <td className={cell}>{line.daysLate}</td>
                  <td className={cell}>{money(line.lateCharge)}</td>
                  <td className={cell}>{money(line.weightedCharge)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><th scope="row" colSpan={5} className={cell}>Expected late charges</th><td className={`${cell} font-semibold`}>{money(metrics.lateCost)}</td></tr>
            </tfoot>
          </table>
        </div>
        <div className="rounded-lg bg-zinc-100 p-3 text-sm dark:bg-zinc-800">
          <p>{money(metrics.shippingCost)} freight + {money(metrics.holdingCost)} expected holding + {money(metrics.lateCost)} expected late charges = <strong>{money(metrics.totalCost)} expected total cost</strong>.</p>
          <p className="mt-2">Holding charges are calculated as {money(info.holdingPerDay)} × units × days early. Late charges use {money(info.latePerDay)} × units × days late. The weight for each charge is the probability of that arrival.</p>
          <p className="mt-2"><strong>{number(metrics.onTimePct)}%</strong> is the expected share of units arriving on time. The chance of the whole shipment arriving on time is <strong>{percent(fullOnTimeProbability * 100)}%</strong>. The chance that any units arrive late is <strong>{percent(risk)}%</strong>. For a split shipment, every unit arrives on time only if both modes do.</p>
        </div>
        <ShippingPlanTable title="Expected cost breakdown and delivery" values={forecast} highlightedPlan={choice} planLabel="Plan being calculated" />
      </div>
    </details>
  );
}
