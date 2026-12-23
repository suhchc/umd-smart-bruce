
import { money, names, number } from "@/lib/shippingEvidence";
import { classShippingInsights, fictionalShippingDebrief } from "@/lib/shippingInsights";
import { CopyInstructorText } from "./InstructorControls";

const scroll = "overflow-x-auto rounded-md border border-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-zinc-700";
const cell = "px-3 py-2.5 align-top";
const tableHeading = "bg-zinc-100 dark:bg-zinc-800";
const panel = "rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900";

function countShare(count: number, total: number) {
  return total ? `${count} of ${total} (${number(100 * count / total)}%)` : "0 of 0";
}

function FictionalDebrief() {
  const { round, before, cases } = fictionalShippingDebrief();
  const prompts = [
    "Both students had the same information at dispatch. What would you need to know to judge their decisions?",
    "Would you choose ocean again under the same conditions? What delivery requirement, freight rate, or emissions constraint would change your answer?",
  ];
  const columns = cases.map(({ oceanDelay, result }) => [
    `${oceanDelay} days`, `Day ${result.arrivals.ocean}`, money(result.totalCost),
    `${number(result.onTimePct)}%`, `${number(result.emissions)} kg CO₂e`,
  ]);
  const labels = ["Ocean delay", "Ocean arrival", "Total cost", "Units on time", "Freight emissions"];
  const assumptions = `Both chose all ocean in Round ${round} for a day-25 deadline. Before deciding, both saw an expected total cost of ${money(before.totalCost)} and an expected on-time share of ${number(before.onTimePct)}%. Air would have arrived on day 5 in both scenarios.`;
  const debrief = [
    "Shipping Lab debrief — fictional example",
    assumptions,
    ...columns.map((values, index) => `Student ${index === 0 ? "A" : "B"} — ${values.map((value, item) => `${labels[item]} ${value}`).join(" · ")}`),
    ...prompts,
  ].join("\n\n");

  return <section className={panel} aria-labelledby="shipping-debrief">
    <h2 id="shipping-debrief" className="text-xl font-semibold">Prepare the debrief</h2>
    <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">Use this fictional example in Canvas after the memo deadline.</p>
    <p className="my-4 text-sm">{assumptions}</p>
    <div className={scroll} tabIndex={0} role="region" aria-label="Fictional Round 3 debrief comparison">
      <table className="w-full min-w-85 text-left text-sm tabular-nums">
        <thead className={tableHeading}><tr>
          <th scope="col" className={cell}>Realized result</th>
          <th scope="col" className={cell}>Student A</th>
          <th scope="col" className={cell}>Student B</th>
        </tr></thead>
        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-700">
          {labels.map((label, index) => <tr key={label}>
            <th scope="row" className={cell}>{label}</th>
            {columns.map((values) => <td key={values[0]} className={cell}>{values[index]}</td>)}
          </tr>)}
        </tbody>
      </table>
    </div>
    <ul className="my-4 list-disc space-y-1 pl-5 text-sm">
      {prompts.map((prompt) => <li key={prompt}>{prompt}</li>)}
    </ul>
    <CopyInstructorText label="Copy debrief example" value={debrief} />
  </section>;
}

export function ShippingClassInsights({ insights }: { insights: ReturnType<typeof classShippingInsights> }) {
  return <>
    <section className={panel} aria-labelledby="shipping-insights">
      <h2 id="shipping-insights" className="text-xl font-semibold">Class insights</h2>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
        {insights.completeCount} completed first {insights.completeCount === 1 ? "run" : "runs"} from students currently enrolled in this section.
        Students faced different delays, so the averages for each plan describe the class’s experience.
        Compare plans under the same delays when discussing how a decision affected the outcome.
      </p>
      {insights.completeCount === 0 && <p className="mt-4 text-sm">Class results will appear after a student finishes the first run.</p>}
      {insights.completeCount > 0 && <div className="mt-5 space-y-3">
        {insights.rounds.map(({ round, count, modes, delivery, sameService, costReversals }) => <details
          key={round}
          open={round === 3}
          className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-700"
        >
          <summary className="cursor-pointer font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600">
            Round {round} · {count} {count === 1 ? "shipment" : "shipments"}
          </summary>
          <div className="my-4 grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <h3 className="font-semibold">Actual delivery</h3>
              <ul className="mt-1 space-y-1 tabular-nums">
                {delivery.map(({ share, count: deliveries }) => <li key={share}>{share}% on time · {countShare(deliveries, count)}</li>)}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold">Same service across all plans</h3>
              <p className="mt-1 tabular-nums">{countShare(sameService, count)}</p>
            </div>
            <div>
              <h3 className="font-semibold">Cost advantage reversed</h3>
              <p className="mt-1 tabular-nums">{countShare(costReversals, count)}</p>
              <p className="mt-1 text-zinc-600 dark:text-zinc-300">Compare with ocean, or with air when the student chose ocean. A tie counts as no reversal.</p>
            </div>
          </div>
          <div className={scroll} tabIndex={0} role="region" aria-label={`Round ${round} choices and mean results`}>
            <table className="w-full min-w-130 text-left text-sm tabular-nums">
              <caption className="px-3 py-2 text-left font-semibold">Chosen plans and average realized results</caption>
              <thead className={tableHeading}><tr>
                <th scope="col" className={cell}>Plan</th>
                <th scope="col" className={cell}>Students</th>
                <th scope="col" className={cell}>Total cost</th>
                <th scope="col" className={cell}>Freight emissions</th>
                <th scope="col" className={cell}>On-time share</th>
              </tr></thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-700">
                {modes.map(({ choice, count: selected, cost, emissions, delivery: meanDelivery }) => <tr key={choice}>
                  <th scope="row" className={cell}>{names[choice]}</th>
                  <td className={cell}>{countShare(selected, count)}</td>
                  <td className={cell}>{cost === null ? "—" : money(cost)}</td>
                  <td className={cell}>{emissions === null ? "—" : `${number(emissions)} kg CO₂e`}</td>
                  <td className={cell}>{meanDelivery === null ? "—" : `${number(meanDelivery)}%`}</td>
                </tr>)}
              </tbody>
            </table>
          </div>
        </details>)}
      </div>}
    </section>
    <FictionalDebrief />
  </>;
}
