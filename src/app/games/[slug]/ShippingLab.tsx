"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState, useTransition } from "react";
import {
  differences, money, names, number, renderCanvas, type ShippingRecord,
} from "@/lib/shippingEvidence";
import {
  CHOICES, costScale, expected, realized,
  type Choice, type Comparison, type Metrics, type RoundInfo, type RoundResult,
} from "@/lib/shippingModel";
import type { ShippingCommand, ShippingView } from "@/lib/shippingProtocol";
import { shippingCommand } from "./shippingActions";

const panel = "rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900";
const muted = "text-sm text-zinc-600 dark:text-zinc-300";
const button = "rounded-md border border-transparent px-4 py-2 text-left text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50";
const primary = `${button} bg-[#00274c] text-white hover:bg-[#174775] dark:bg-blue-200 dark:text-[#00274c] dark:hover:bg-blue-100`;
const secondary = `${button} border-zinc-300 bg-white text-[#00274c] hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-blue-200 dark:hover:bg-zinc-800`;
const entry = "block w-full rounded-md border border-zinc-500 bg-white px-3 py-2 text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-zinc-950 dark:text-zinc-100";
const tableCell = "border-b border-zinc-200 px-3 py-2 text-left dark:border-zinc-700";
const modeTitles = { "first-run": "First run", replay: "Same-delay replay", practice: "Practice run" };
const allocation: Record<Choice, string> = {
  ocean: "1,000 ocean · 0 air",
  split: "500 ocean · 500 air",
  air: "0 ocean · 1,000 air",
};

function ComparisonTable({ title, values, choice }: { title: string; values: Comparison; choice?: Choice }) {
  return (
    <div role="region" aria-label={title} tabIndex={0} className="mt-4 overflow-x-auto rounded-sm focus-visible:outline-2 focus-visible:outline-blue-600">
      <table className="w-full min-w-175 text-sm">
        <caption className="pb-2 text-left font-semibold">{title}</caption>
        <thead className="bg-zinc-100 dark:bg-zinc-800">
          <tr>
            {["Plan", "Freight", "Holding", "Late charges", "Total cost", "Freight kg CO₂e", "Units on time"].map((label) => (
              <th scope="col" className={tableCell} key={label}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {CHOICES.map((plan) => {
            const value = values[plan];
            return (
              <tr key={plan} className={plan === choice ? "bg-blue-50 dark:bg-blue-950/40" : undefined}>
                <th scope="row" className={tableCell}>{names[plan]}{plan === choice && <span className="block text-xs font-normal">Your choice</span>}</th>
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

function TradeoffCards({ title, values, maxCost, choice }: { title: string; values: Comparison; maxCost: number; choice?: Choice }) {
  const measures = [
    { key: "totalCost", label: "Total cost", max: maxCost, display: money, bar: "bg-[#2e6592] dark:bg-blue-400" },
    { key: "emissions", label: "Freight emissions", max: 4000, display: (n: number) => `${number(n)} kg CO₂e`, bar: "bg-amber-700 dark:bg-amber-400" },
    { key: "onTimePct", label: "Units on time", max: 100, display: (n: number) => `${number(n)}%`, bar: "bg-teal-700 dark:bg-teal-400" },
  ] as const satisfies ReadonlyArray<{ key: keyof Metrics; label: string; max: number; display: (n: number) => string; bar: string }>;

  return (
    <section className="mt-5">
      <h3 className="font-semibold">{title}</h3>
      <p className={`mt-1 ${muted}`}>The cost scale stays the same before and after the reveal in this round.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {CHOICES.map((plan) => {
          const result = values[plan];
          const delta = differences(result, values.ocean);
          return (
            <article key={plan} className={`rounded-lg border p-3 ${plan === choice ? "border-blue-400 bg-blue-50 dark:border-blue-500 dark:bg-blue-950/40" : "border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950/60"}`}>
              <h4 className="font-semibold">{names[plan]}{plan === choice && <span className="ml-2 text-xs font-normal">Your choice</span>}</h4>
              <dl className="mt-2 space-y-2">
                {measures.map(({ key, label, max, display, bar }) => (
                  <div key={key}>
                    <dt className={muted}>{label}</dt>
                    <dd className="text-base font-semibold tabular-nums">{display(result[key])}</dd>
                    <div aria-hidden="true" className="h-2 overflow-hidden rounded bg-zinc-200 dark:bg-zinc-700">
                      <div className={`h-full ${bar}`} style={{ width: `${(100 * result[key]) / max}%` }} />
                    </div>
                    <div aria-hidden="true" className="flex justify-between text-xs text-zinc-600 dark:text-zinc-300"><span>0</span><span>{display(max)}</span></div>
                  </div>
                ))}
              </dl>
              <p className={`mt-3 border-t border-zinc-200 pt-2 dark:border-zinc-700 ${muted}`}>
                <span className="font-semibold">Compared with all ocean</span><br />
                Cost {delta[0]} · Emissions {delta[1]} · On time {delta[2]}
              </p>
            </article>
          );
        })}
      </div>
      <p className={`mt-2 ${muted}`}><abbr title="percentage points">pp</abbr> = percentage points.</p>
    </section>
  );
}

function RoundInputs({ information }: { information: RoundInfo }) {
  return (
    <>
      <p className="mt-2">Ship <strong>{number(information.quantity)} units</strong> by <strong>day {information.deadline}</strong>. Both modes leave on day 0.</p>
      <div role="region" aria-label="Shipment inputs" tabIndex={0} className="mt-4 overflow-x-auto rounded-sm focus-visible:outline-2 focus-visible:outline-blue-600">
        <table className="w-full min-w-135 text-sm">
          <caption className="pb-2 text-left font-semibold">Information available before your decision</caption>
          <thead className="bg-zinc-100 dark:bg-zinc-800">
            <tr>
              {["Mode", "Freight per unit", "CO₂e per unit", "Base transit", "Possible extra delay"].map((label) => (
                <th scope="col" className={tableCell} key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(["ocean", "air"] as const).map((mode) => {
              const details = information.modes[mode];
              return (
                <tr key={mode}>
                  <th scope="row" className={`${tableCell} capitalize`}>{mode}</th>
                  <td className={tableCell}>{money(details.unitCost)}</td>
                  <td className={tableCell}>{number(details.emissionsPerUnit)} kg</td>
                  <td className={tableCell}>{details.baseDays} days</td>
                  <td className={tableCell}>
                    {details.delayDays.map((delay, index) => `${delay} days (${Math.round(details.probabilities[index] * 100)}%)`).join(" · ")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className={`mt-3 ${muted}`}>
        Total cost includes freight, holding at {money(information.holdingPerDay)} per early unit per day, and late charges at {money(information.latePerDay)} per late unit per day. Arrival on the deadline counts as on time. Ocean and air delays are drawn independently.
      </p>
    </>
  );
}

function RevealedRound({ row, withChart = false }: { row: RoundResult; withChart?: boolean }) {
  const results = realized(row.round, row.event);
  return (
    <div className="mt-3 space-y-2">
      <p>Deadline <strong>day {row.information.deadline}</strong> · Ocean arrival <strong>day {row.result.arrivals.ocean}</strong> ({row.event.oceanDelay} extra days) · Air arrival <strong>day {row.result.arrivals.air}</strong> ({row.event.airDelay} extra days)</p>
      <p><strong>Your plan</strong> {names[row.choice]}</p>
      <p className="wrap-anywhere whitespace-pre-wrap"><strong>Your committed explanation</strong><br />{row.reason}</p>
      <ComparisonTable title="Expected outcomes before commitment" values={expected(row.round)} choice={row.choice} />
      {withChart && <TradeoffCards title="Compare plans under the same arrivals" values={results} maxCost={costScale(row.round)} choice={row.choice} />}
      <ComparisonTable title="Realized outcomes under the same arrivals" values={results} choice={row.choice} />
    </div>
  );
}

function DecisionForm({ round, busy, submit }: { round: number; busy: boolean; submit: (choice: Choice, reason: string) => void }) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const choice = CHOICES.find((value) => value === form.get("shipping-plan"));
    const reason = String(form.get("reason") ?? "").trim();
    if (!reason) {
      const input = event.currentTarget.elements.namedItem("reason") as HTMLTextAreaElement;
      input.setCustomValidity("Explain your choice before committing the plan.");
      input.reportValidity();
    } else if (choice) {
      submit(choice, reason);
    }
  }

  return (
    <form className="mt-5" onSubmit={handleSubmit}>
      <fieldset disabled={busy}>
        <legend className="mb-2 font-semibold">Choose your shipping plan for Round {round}</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {CHOICES.map((plan) => (
            <label key={plan} className="flex cursor-pointer items-start gap-2 rounded-md border border-zinc-300 p-3 has-checked:border-blue-600 has-checked:bg-blue-50 dark:border-zinc-700 dark:has-checked:border-blue-400 dark:has-checked:bg-blue-950/40">
              <input type="radio" required name="shipping-plan" value={plan} className="mt-1 accent-blue-700 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-600" />
              <span><span className="block font-semibold">{names[plan]}</span><span className={muted}>{allocation[plan]}</span></span>
            </label>
          ))}
        </div>
        <label htmlFor="shipping-reason" className="mt-4 block font-semibold">Why does this plan fit the conditions?</label>
        <p id="shipping-reason-help" className={`mb-2 ${muted}`}>Use the expected results or a delay risk to explain what you gain and what you give up.</p>
        <textarea id="shipping-reason" name="reason" rows={4} required maxLength={2000} aria-describedby="shipping-reason-help" className={entry} onInput={(event) => event.currentTarget.setCustomValidity("")} />
        <button type="submit" className={`mt-3 ${primary}`}>Commit shipping plan</button>
      </fieldset>
    </form>
  );
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function pngBlob(record: ShippingRecord): Promise<Blob> {
  return new Promise((resolve, reject) => {
    renderCanvas(record).toBlob((blob) => blob ? resolve(blob) : reject(new Error("PNG not available.")), "image/png");
  });
}

type ExportKind = "first" | "comparison" | "practice";
type ExportFormat = "txt" | "json" | "png" | "copy";

export function ShippingLab({ courseId, courseName, profileName, initial }: {
  courseId: string;
  courseName: string;
  profileName: string | null;
  initial: ShippingView;
}) {
  const [view, setView] = useState(initial);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [accessDenied, setAccessDenied] = useState(false);
  const [revealedRound, setRevealedRound] = useState<{ runCode: string; round: number } | null>(null);
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const appendixBox = useRef<HTMLTextAreaElement>(null);
  const appendixDetails = useRef<HTMLDetailsElement>(null);
  const previousStage = useRef("");
  const play = view.play;
  const round = play?.round;
  const first = play?.first?.attempts[0];
  const focusStage = `${play?.runCode ?? "welcome"}/${round?.information.round ?? "complete"}/${Boolean(round?.committed)}/${revealedRound?.round ?? ""}/${view.paused}`;

  useEffect(() => {
    if (previousStage.current && previousStage.current !== focusStage) heading.current?.focus();
    previousStage.current = focusStage;
  }, [focusStage]);

  function run(command: ShippingCommand, after?: (fresh: ShippingView) => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setError("");
    setStatus("");
    startTransition(async () => {
      try {
        const result = await shippingCommand(courseId, command);
        if (result.accessDenied) {
          setView({ play: null, paused: false });
          setAccessDenied(true);
        }
        if (result.view) setView(result.view);
        if (!result.ok || !result.view) {
          setError(result.error ?? "Bruce couldn’t load your lab. Reload the page and try again.");
          return;
        }
        if (command.kind === "reveal") setRevealedRound({ runCode: command.runCode, round: command.round });
        else if (command.kind !== "refresh") setRevealedRound(null);
        if (after) await after(result.view);
      } catch {
        setError(after ? "Bruce couldn’t prepare that export. Try the download again or use the text summary."
          : "Bruce couldn’t confirm the request. Try the same action again. If it went through, Bruce will show your saved decision.");
      } finally {
        busy.current = false;
      }
    });
  }

  function getEvidence(kind: ExportKind, format: ExportFormat) {
    run({ kind: "refresh" }, async (fresh) => {
      const record = fresh.play?.[kind];
      const text = fresh.play?.appendices[kind];
      if (!record || !text) {
        setError("This run has no completed evidence to download yet.");
        return;
      }
      if (format === "copy") {
        try {
          await navigator.clipboard.writeText(text);
          setStatus("First-run summary copied. Paste it into Appendix A.");
        } catch {
          if (appendixDetails.current && appendixBox.current) {
            appendixDetails.current.open = true;
            appendixBox.current.focus();
            appendixBox.current.select();
          }
          setStatus("Use your browser’s Copy command to copy the selected first-run summary.");
        }
        return;
      }
      const contents = format === "png" ? await pngBlob(record) : new Blob([
        format === "json" ? JSON.stringify(record, null, 2) : text,
      ], { type: format === "json" ? "application/json" : "text/plain;charset=utf-8" });
      download(contents, `Shipping_${record.scenarioCode}_${record.sessionCode}_${record.exportType}.${format}`);
      setStatus("Download started. Check your browser’s downloads.");
    });
  }

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run({ kind: "start", name: profileName ?? String(form.get("display-name") ?? "").trim() });
  }

  const latest = play?.history.at(-1);
  const showingReveal = latest && revealedRound && latest.round === revealedRound.round && play?.runCode === revealedRound.runCode;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-8 sm:px-8">
      <header className="rounded-xl border-b-4 border-[#ffcb05] bg-[#00274c] px-5 py-5 text-white sm:px-7">
        <Link href={`/courses/${encodeURIComponent(courseId)}`} className="text-sm font-medium text-blue-100 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">{courseName}</Link>
        <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Sustainable Shipping Lab</h1>
        {play && <p className="mt-1 text-sm text-blue-100">{play.displayName} · {modeTitles[play.mode]}</p>}
      </header>

      {view.paused && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500 bg-amber-50 p-3 text-amber-950 dark:bg-amber-950 dark:text-amber-100">
          <p role="status">Your instructor has paused the lab. You can review saved decisions and download completed evidence.</p>
          <button type="button" className={secondary} disabled={pending} onClick={() => run({ kind: "refresh" })}>Check lab status</button>
        </div>
      )}
      {pending && <p role="status" className={muted}>Contacting Bruce…</p>}
      {error && <p role="alert" className="rounded-lg border border-red-500 bg-red-50 p-3 text-red-950 dark:bg-red-950 dark:text-red-100">{error}</p>}
      <p role="status" className={status ? muted : "sr-only"}>{status}</p>

      {!play && !accessDenied && (
        <section className={panel}>
          <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">How will you ship the next collection?</h2>
          <p className="mt-2">Choose how to ship three separate orders for Northline Apparel, a fictional company. Compare total cost, freight emissions, and on-time delivery.</p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
            <li>Explain your choice and commit it before revealing each outcome.</li>
            <li>Save your first-run code for the private Canvas checkpoint and your first-run text summary for Appendix A.</li>
            <li>After completing all three rounds, you can compare a different choice under the same delays or practice with fresh delays.</li>
          </ol>
          <p className={`mt-3 ${muted}`}>Allow 15–20 minutes. Bruce saves each committed decision and revealed outcome, so you can resume after signing in again.</p>
          {!view.paused && (
            <form onSubmit={start} className="mt-4 max-w-md">
              {profileName ? <p className={`mb-3 ${muted}`}>Your first-run evidence will use the name {profileName}.</p> : (
                <>
                  <label className="mb-1 block font-semibold" htmlFor="shipping-name">Name you use in Canvas</label>
                  <input id="shipping-name" name="display-name" className={`${entry} mb-3`} type="text" autoComplete="name" maxLength={120} required disabled={pending} />
                </>
              )}
              <button type="submit" className={primary} disabled={pending}>Start first run</button>
            </form>
          )}
        </section>
      )}

      {play && round && (
        <section className={panel}>
          <ol aria-label="Rounds in this run" className="mb-3 grid grid-cols-3 gap-2 text-sm">
            {[1, 2, 3].map((item) => {
              const completed = item <= play.history.length;
              const current = item === (showingReveal ? latest.round : round.information.round);
              return <li key={item} aria-current={current ? "step" : undefined} className={`border-b-2 pb-1 ${current ? "border-blue-600 font-semibold dark:border-blue-300" : "border-zinc-300 dark:border-zinc-700"}`}>Round {item}{completed && <span className="block text-xs sm:ml-1 sm:inline">Complete</span>}</li>;
            })}
          </ol>
          {showingReveal ? (
            <>
              <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">Round {latest.round} outcome</h2>
              <RevealedRound row={latest} withChart />
              {!view.paused && <button type="button" className={`mt-4 ${primary}`} onClick={() => setRevealedRound(null)}>Next round</button>}
            </>
          ) : (
            <>
              <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">Round {round.information.round} · {round.information.title}</h2>
              <RoundInputs information={round.information} />
              <TradeoffCards title="Compare plans before choosing" values={round.expected} maxCost={round.costScale} />
              <p className={`mt-2 ${muted}`}>Expected results average the possible delays. A single shipment can have a different result.</p>
              <ComparisonTable title="Expected cost breakdown and delivery" values={round.expected} />
              {round.committed ? (
                <div className="mt-4 rounded-md border border-teal-500 bg-teal-50 p-3 dark:bg-teal-950">
                  <p><strong>Plan committed</strong> · {names[round.committed.choice]}</p>
                  <p className="mt-1 wrap-anywhere whitespace-pre-wrap">{round.committed.reason}</p>
                  {!view.paused && <button type="button" className={`mt-3 ${primary}`} disabled={pending} onClick={() => run({ kind: "reveal", revision: play.revision, runCode: play.runCode, round: round.information.round })}>Reveal outcome</button>}
                </div>
              ) : !view.paused && <DecisionForm key={`${play.runCode}/${round.information.round}`} round={round.information.round} busy={pending} submit={(choice, reason) => run({ kind: "commit", revision: play.revision, runCode: play.runCode, round: round.information.round, choice, reason })} />}
            </>
          )}
        </section>
      )}

      {play && !round && (
        <section className={panel}>
          <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">{modeTitles[play.mode]} complete</h2>
          <p className="mt-2"><strong>{play.mode === "practice" ? "Practice code" : play.mode === "replay" ? "Replay code" : "First-run code"}</strong> <code>{play.runCode}</code></p>
          {play.mode !== "first-run" && <p className={`mt-1 ${muted}`}>Use the original first-run code and summary for the Canvas checkpoint and Appendix A.</p>}
          {showingReveal && (
            <details open className="mt-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-700">
              <summary className="cursor-pointer font-semibold">Round {latest.round} outcome</summary>
              <RevealedRound row={latest} withChart />
            </details>
          )}
        </section>
      )}

      {play && first && (
        <section className={`${panel} border-l-4 border-l-[#ffcb05]`} aria-labelledby="shipping-evidence-heading">
          <h2 id="shipping-evidence-heading" className="text-lg font-semibold">Save your first-run evidence</h2>
          <p className="mt-2">Use <code className="font-semibold">{first.runCode}</code> for the private Canvas checkpoint. Include the first-run text summary in Appendix A of your memo.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={primary} disabled={pending} onClick={() => getEvidence("first", "txt")}>Download first-run text summary</button>
            <button type="button" className={secondary} disabled={pending} onClick={() => getEvidence("first", "copy")}>Copy first-run text summary</button>
            <button type="button" className={secondary} disabled={pending} onClick={() => getEvidence("first", "json")}>Download first-run JSON</button>
            <button type="button" className={secondary} disabled={pending} onClick={() => getEvidence("first", "png")}>Download first-run PNG</button>
          </div>
          <details ref={appendixDetails} className="mt-3">
            <summary className="cursor-pointer font-semibold">Show first-run text summary</summary>
            <label htmlFor="shipping-appendix" className={`mt-2 block ${muted}`}>Copy the full summary into Appendix A.</label>
            <textarea ref={appendixBox} id="shipping-appendix" className={`${entry} mt-1 font-mono text-sm`} rows={12} readOnly value={play.appendices.first ?? ""} />
          </details>
          {play.comparison && <button type="button" className={`mt-3 ${secondary}`} disabled={pending} onClick={() => getEvidence("comparison", "txt")}>Download comparison text summary</button>}
          {play.practice && <button type="button" className={`mt-3 ${secondary}`} disabled={pending} onClick={() => getEvidence("practice", "txt")}>Download latest practice text summary</button>}
        </section>
      )}

      {play && play.history.length > 0 && (
        <section className={panel} aria-labelledby="shipping-history-heading">
          <h2 id="shipping-history-heading" className="text-lg font-semibold">{modeTitles[play.mode]} round history</h2>
          {play.history.map((row) => (
            <details key={`${play.runCode}/${row.round}`} className="mt-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-700">
              <summary className="cursor-pointer font-semibold">Round {row.round} evidence</summary>
              <RevealedRound row={row} />
            </details>
          ))}
        </section>
      )}

      {play && first && (
        <section className={panel} aria-labelledby="shipping-practice-heading">
          <h2 id="shipping-practice-heading" className="text-lg font-semibold">Optional practice</h2>
          <p className={`mt-2 ${muted}`}>The comparison replay uses the original delays. New practice runs draw fresh scenarios and keep only the latest practice run. Your first-run evidence remains available.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {!view.paused && !play.hasReplay && <button type="button" className={secondary} disabled={pending} onClick={() => run({ kind: "start-replay", revision: play.revision })}>Start comparison replay</button>}
            {!view.paused && <button type="button" className={secondary} disabled={pending} onClick={() => run({ kind: "new-practice", revision: play.revision })}>Start new practice run</button>}
            {play.mode !== "first-run" && <button type="button" className={secondary} disabled={pending} onClick={() => run({ kind: "show-first", revision: play.revision })}>Return to first-run evidence</button>}
            {play.hasReplay && play.mode !== "replay" && <button type="button" className={secondary} disabled={pending} onClick={() => run({ kind: "show-replay", revision: play.revision })}>{play.comparison ? "View comparison replay" : "Resume comparison replay"}</button>}
            {play.hasPractice && play.mode !== "practice" && <button type="button" className={secondary} disabled={pending} onClick={() => run({ kind: "show-practice", revision: play.revision })}>{play.practice ? "View latest practice run" : "Resume practice run"}</button>}
          </div>
        </section>
      )}

      <p className={muted}>Shipment rates and delay distributions are hypothetical. Emissions cover freight only.</p>
    </div>
  );
}
