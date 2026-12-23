import { money, names, number, type ShippingRecord } from "@/lib/shippingEvidence";
import { CHOICES, expected, type Choice, type RoundResult } from "@/lib/shippingModel";

const cell = "border-b border-zinc-200 px-3 py-2.5 text-left dark:border-zinc-700";
const frame = "mt-3 hidden sm:block overflow-x-auto rounded-sm focus-visible:outline-2 focus-visible:outline-blue-600";
const muted = "text-sm text-zinc-600 dark:text-zinc-300";

export function ShippingCompletedSummary({ record, rows, onReview }: {
  record: ShippingRecord;
  rows: RoundResult[];
  onReview: (round: number) => void;
}) {
  const attempt = record.attempts.at(-1);
  if (!attempt) return null;
  const { totals, benchmarks } = attempt;
  const fixedPolicies: Record<Choice, string> = { ocean: "Always ocean", split: "Always 50/50", air: "Always air" };

  return (
    <div className="mt-4 space-y-5">
      <dl className="grid gap-3 sm:grid-cols-3">
        {[
          ["Total cost", money(totals.totalCost)],
          ["Freight emissions", `${number(totals.emissions)} kg CO₂e`],
          ["Share on time", `${number(totals.onTimePct)}%`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-950">
            <dt className={muted}>{label}</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-4 text-sm sm:hidden">
        <h3 className="font-semibold">Fixed policies under the same delays</h3>
        {CHOICES.map(plan => <p key={plan}><strong>{fixedPolicies[plan]}</strong><br />
          {money(benchmarks[plan].totalCost)} · {number(benchmarks[plan].emissions)} kg CO₂e · {number(benchmarks[plan].onTimePct)}% on time</p>)}
        <h3 className="border-t border-zinc-300 pt-3 font-semibold">Your three rounds</h3>
        {rows.map(row => {
          const before = expected(row.round)[row.choice];
          return <div key={row.round}>
            <p className="font-semibold">Round {row.round} · {names[row.choice]}</p>
            <p>Expected {money(before.totalCost)} · {number(before.onTimePct)}% on time</p>
            <p>Actual {money(row.result.totalCost)} · {number(row.result.onTimePct)}% on time</p>
            <p>Freight emissions {number(row.result.emissions)} kg CO₂e</p>
            <button type="button" className="py-2 font-semibold underline" onClick={() => onReview(row.round)}>Review Round {row.round} outcome</button>
          </div>;
        })}
      </div>
      <div role="region" tabIndex={0} aria-label="Fixed policy comparison" className={frame}>
        <table className="w-full min-w-105 text-sm tabular-nums">
          <caption className="pb-2 text-left font-semibold">Fixed policies under the same delays</caption>
          <thead className="bg-zinc-100 dark:bg-zinc-800">
            <tr>{["Policy", "Total cost", "Freight kg CO₂e", "Share on time"].map((name) => <th scope="col" className={cell} key={name}>{name}</th>)}</tr>
          </thead>
          <tbody>
            {CHOICES.map((choice) => (
              <tr key={choice}>
                <th scope="row" className={`${cell} font-medium`}>{fixedPolicies[choice]}</th>
                <td className={cell}>{money(benchmarks[choice].totalCost)}</td>
                <td className={cell}>{number(benchmarks[choice].emissions)}</td>
                <td className={cell}>{number(benchmarks[choice].onTimePct)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div role="region" tabIndex={0} aria-label="Three-round decision history" className={frame}>
        <table className="w-full min-w-154 text-sm tabular-nums">
          <caption className="pb-2 text-left font-semibold">Your three rounds</caption>
          <thead className="bg-zinc-100 dark:bg-zinc-800">
            <tr>{["Round", "Committed plan", "Total cost", "Freight kg CO₂e", "Share on time", "Details"].map((name) => <th scope="col" className={cell} key={name}>{name}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const forecast = expected(row.round)[row.choice];
              return (
                <tr key={row.round}>
                  <th scope="row" className={cell}>{row.round}</th>
                  <td className={cell}>{names[row.choice]}</td>
                  <td className={cell}>{money(row.result.totalCost)}<span className={`block ${muted}`}>{money(forecast.totalCost)} expected</span></td>
                  <td className={cell}>{number(row.result.emissions)}</td>
                  <td className={cell}>{number(row.result.onTimePct)}%<span className={`block ${muted}`}>{number(forecast.onTimePct)}% expected</span></td>
                  <td className={cell}><button type="button" onClick={() => onReview(row.round)} className="rounded-sm font-semibold text-[#00274c] underline underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-600 dark:text-blue-200">Review Round {row.round} outcome</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
