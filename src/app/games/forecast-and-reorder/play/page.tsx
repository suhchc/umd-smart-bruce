import type { Metadata } from "next";
import Link from "next/link";
import { getForecastReorderPlay } from "@/lib/forecastReorderSessions";
import {
  FORECAST_REORDER_CASE,
  FORECAST_REORDER_POLICIES,
  type ForecastReorderPlay,
} from "@/lib/forecastReorderTypes";
import { bodyClass, buttonClass, gamePath, headingClass, linkClass, pageClass, panelClass, policyLabels } from "../ui";
import { AdvanceRunForm, RunSetup } from "./RunControls";
import { ComparisonReport, DailyLog } from "./Report";

export const metadata: Metadata = { title: "Play Forecast and Reorder | Bruce" };

export default async function ForecastReorderPlayPage() {
  const play = await getForecastReorderPlay();

  if (!play) {
    return (
      <div className={pageClass}>
        <h1 className="text-2xl font-semibold">Join a session to play</h1>
        <p className={bodyClass + " mt-2"}>Use the join code in your Week 12 Canvas checkpoint or ask your instructor whether the session is open.</p>
        <Link href={gamePath} className={buttonClass + " mt-5"}>Enter a join code</Link>
      </div>
    );
  }

  const currentRun = play.run;
  const awaitingSecondRun = currentRun?.day === FORECAST_REORDER_CASE.days && !play.comparison;

  return (
    <div className={pageClass}>
      <Link href={gamePath} className={linkClass + " print:hidden"}>Forecast and Reorder</Link>
      <h1 className="mt-6 text-2xl font-semibold sm:text-3xl">
        {play.comparison ? "Your comparison report" : "Forecast and Reorder"}
      </h1>
      <p className={bodyClass + " mt-2 break-words"}>{play.session.name} · Case {play.session.caseVersion}</p>
      {play.comparison ? (
        <ComparisonReport results={play.comparison} />
      ) : (
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-5">
            {currentRun && (
              <CurrentRun
                run={currentRun}
                runNumber={awaitingSecondRun ? play.completed.length : play.completed.length + 1}
              />
            )}
            {(!currentRun || awaitingSecondRun) && (
              <RunSetup key={play.completed.length} completed={play.completed} />
            )}
          </div>
          <CaseRules />
        </div>
      )}
    </div>
  );
}

function CaseRules() {
  const { actualLeadTime, days, initialOnHand, initialOnOrder, lotSize, originalLeadTime, safetyStock } =
    FORECAST_REORDER_CASE;
  const conditions = [
    ["Supplier lead time", `${originalLeadTime} days before the change, ${actualLeadTime} days in both runs`],
    ["Starting stock", `${initialOnHand} on hand, ${initialOnOrder} due before Day 1 demand`],
    ["Order lot", `${lotSize} units`],
    ["Safety buffer", `${safetyStock} units`],
  ];

  return (
    <aside className={panelClass} aria-labelledby="conditions-heading">
      <h2 id="conditions-heading" className={headingClass}>Operating rules</h2>
      <dl className="mt-2 divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
        {conditions.map(([label, value]) => (
          <div key={label} className="py-2">
            <dt className="font-medium">{label}</dt>
            <dd className={bodyClass}>{value}</dd>
          </div>
        ))}
      </dl>
      <p className={bodyClass + " mt-3"}>
        Inventory position is stock on hand plus units already on order.
        Before Day 1 and at each day’s close, order one lot if that position is at or below the reorder point.
      </p>
      <p className={bodyClass + " mt-2"}>
        Each of the {days} days starts with any scheduled receipts, then customer demand.
        Unfilled requests count as lost sales.
      </p>
    </aside>
  );
}

function CurrentRun({
  run,
  runNumber,
}: {
  run: NonNullable<ForecastReorderPlay["run"]>;
  runNumber: number;
}) {
  const { policy, day, days, initialOrder, prediction } = run;
  const latest = days.at(-1);
  const finished = day === FORECAST_REORDER_CASE.days;
  const startingPosition = FORECAST_REORDER_CASE.initialOnHand + FORECAST_REORDER_CASE.initialOnOrder;

  return (
    <section className={panelClass} aria-labelledby="current-run-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="current-run-heading" className={headingClass}>{policyLabels[policy]}</h2>
        <p className={bodyClass}>Run {runNumber} of 2 · Reorder point {FORECAST_REORDER_POLICIES[policy]}</p>
      </div>
      <div aria-live="polite" aria-atomic="true" className="mt-4 rounded-lg bg-zinc-100 p-4 dark:bg-zinc-900">
        <h3 className="font-semibold">{latest ? `Day ${latest.day} results` : "Before Day 1"}</h3>
        {latest ? (
          <>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              {([
                ["Received", latest.received],
                ["Demand", latest.demand],
                ["Filled", latest.filled],
                ["Lost sales", latest.lost],
                ["Closing stock", latest.closingOnHand],
                ["Position before order", latest.inventoryPosition],
              ] as const).map(([label, value]) => (
                <div key={label}>
                  <dt className={bodyClass}>{label}</dt>
                  <dd className="text-lg font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            <p className={bodyClass + " mt-3"}>
              {latest.order
                ? `Ordered ${latest.order.quantity} units, due before Day ${latest.order.arrivalDay} demand.`
                : "No order placed."}
            </p>
          </>
        ) : (
          <p className={bodyClass + " mt-2"}>
            {initialOrder
              ? `At inventory position ${startingPosition}, the policy orders ${initialOrder.quantity} units, due before Day ${initialOrder.arrivalDay} demand.`
              : `At inventory position ${startingPosition}, the policy places no order.`}
          </p>
        )}
      </div>
      {prediction && (
        <p className={bodyClass + " mt-3"}>
          Your prediction · {prediction === "shortage" ? "Some requests will go unfilled." : "All requests will be filled."}
        </p>
      )}
      {finished ? (
        <p role="status" className={bodyClass + " mt-4 font-medium"}>Run complete. Try the other policy to unlock the comparison.</p>
      ) : (
        <AdvanceRunForm policy={policy} day={day} />
      )}
      {days.length > 0 && (
        <details className="mt-5">
          <summary className="cursor-pointer text-sm font-medium">Daily record for this run</summary>
          <DailyLog policy={policy} days={days} />
        </details>
      )}
    </section>
  );
}
