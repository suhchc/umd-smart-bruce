"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState, useTransition } from "react";
import {
  differences, money, names, number, renderCanvas, type ShippingRecord,
} from "@/lib/shippingEvidence";
import { CHOICES, type Choice, type Comparison, type Metrics, type RoundInfo } from "@/lib/shippingModel";
import { shippingLogin } from "@/lib/shippingEntry";
import { compactAppendix } from "@/lib/shippingLearning";
import type { ShippingCommand, ShippingView } from "@/lib/shippingProtocol";
import { shippingCommand } from "./shippingActions";
import { ShippingComparison } from "./ShippingComparison";
import { ShippingCompletedSummary } from "./ShippingCompletedSummary";
import { ShippingCostGuide } from "./ShippingCostGuide";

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

const businessContext = {
  1: "Northline is replenishing a routine apparel order. Both freight modes have predictable transit times and enough lead time to meet the deadline.",
  2: "Ocean delays are becoming more frequent. Retailers still expect the full order by the original delivery date. Decide how much of the shipment to protect.",
  3: "Marketing has committed to a launch date. The shipment has less time to arrive, and long ocean delays are more likely. Decide which risks Northline should accept.",
};

function TradeoffCards({ title, values, maxCost, choice }: { title: string; values: Comparison; maxCost: number; choice?: Choice }) {
  const measures = [
    { key: "totalCost", label: "Total cost", max: maxCost, display: money, bar: "bg-[#2e6592] dark:bg-blue-400" },
    { key: "emissions", label: "Freight emissions", max: 4000, display: (n: number) => `${number(n)} kg CO₂e`, bar: "bg-amber-700 dark:bg-amber-400" },
    { key: "onTimePct", label: "Units on time", max: 100, display: (n: number) => `${number(n)}%`, bar: "bg-teal-700 dark:bg-teal-400" },
  ] as const satisfies ReadonlyArray<{ key: keyof Metrics; label: string; max: number; display: (n: number) => string; bar: string }>;

  return (
    <section className="mt-5">
      <h3 className="font-semibold">{title}</h3>
      <p className={`mt-1 ${muted}`}>Each measure uses the same scale across the three plans.</p>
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
      <div className="mt-4 space-y-3 text-sm sm:hidden">
        {(["ocean", "air"] as const).map(mode => {
          const data = information.modes[mode];
          return <section key={mode} className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-950">
            <h3 className="font-semibold capitalize">{mode} · {data.baseDays} days in transit</h3>
            <p>{money(data.unitCost)} and {number(data.emissionsPerUnit)} kg CO₂e per unit</p>
            <p className="mt-1">Extra delays · {data.delayDays.map((days,i) => `${days} days (${Math.round(data.probabilities[i]*100)}%)`).join(" · ")}</p>
          </section>;
        })}
      </div>
      <div role="region" aria-label="Shipment inputs" tabIndex={0} className="mt-4 hidden sm:block overflow-x-auto rounded-sm focus-visible:outline-2 focus-visible:outline-blue-600">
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
        <p id="shipping-reason-help" className={`mb-2 ${muted}`}>In one or two sentences, explain the expected benefit and the risk you are willing to accept. Use the forecast or a specific possible delay.</p>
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
type ExportFormat = "txt" | "json" | "png" | "copy" | "appendix" | "copy-appendix" | "copy-code";

const disclosure = "cursor-pointer rounded-sm font-semibold focus-visible:outline-2 focus-visible:outline-blue-600";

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
  const [replacePractice, setReplacePractice] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const appendixBox = useRef<HTMLTextAreaElement>(null);
  const appendixDetails = useRef<HTMLDetailsElement>(null);
  const firstCode = useRef<HTMLInputElement>(null);
  const moreDownloads = useRef<HTMLDetailsElement>(null);
  const fullDetails = useRef<HTMLDetailsElement>(null);
  const fullBox = useRef<HTMLTextAreaElement>(null);
  const replacementButton = useRef<HTMLButtonElement>(null);
  const practiceButton = useRef<HTMLButtonElement>(null);
  const previousStage = useRef("");
  const play = view.play;
  const round = play?.round;
  const first = play?.first?.attempts[0];
  const completed = play?.mode === "first-run" ? play.first : play?.mode === "replay" ? play.comparison : play?.practice;
  const revealed = revealedRound?.runCode === play?.runCode
    ? play?.history.find((row) => row.round === revealedRound?.round)
    : undefined;
  const focusStage = `${play?.runCode ?? "welcome"}/${round?.information.round ?? "complete"}/${Boolean(round?.committed)}/${revealedRound?.round ?? ""}/${view.paused}`;

  useEffect(() => {
    if (previousStage.current && previousStage.current !== focusStage) heading.current?.focus();
    previousStage.current = focusStage;
  }, [focusStage]);

  useEffect(() => {
    if (replacePractice !== null) replacementButton.current?.focus();
  }, [replacePractice]);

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
          setReplacePractice(null);
        }
        if (result.view) setView(result.view);
        if (!result.ok || !result.view) {
          if (result.view && replacePractice !== null) setReplacePractice(null);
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
      const compact = format === "appendix" || format === "copy-appendix";
      if (format === "copy" || format === "copy-appendix" || format === "copy-code") {
        const value = format === "copy-code" ? record.attempts[0].runCode : compact ? compactAppendix(record) : text;
        try {
          await navigator.clipboard.writeText(value);
          if (format === "copy-code") setStatus("First-run code copied. Paste it into your Canvas checkpoint.");
          else if (compact) setStatus("Appendix A copied. Paste it into your memo.");
          else setStatus("First-run summary copied. Paste it into Appendix A.");
        } catch {
          if (format === "copy-code") {
            firstCode.current?.focus();
            firstCode.current?.select();
          } else if (compact && appendixDetails.current) {
            appendixDetails.current.open = true;
            appendixBox.current?.focus();
            appendixBox.current?.select();
          } else if (moreDownloads.current && fullDetails.current) {
            moreDownloads.current.open = true;
            fullDetails.current.open = true;
            fullBox.current?.focus();
            fullBox.current?.select();
          }
          setStatus(format === "copy-code" ? "Use your browser’s Copy command to copy the selected first-run code." :
            compact ? "Use your browser’s Copy command to copy the selected Appendix A." :
            "Use your browser’s Copy command to copy the selected first-run summary.");
        }
        return;
      }
      const contents = format === "png" ? await pngBlob(record) : new Blob([
        format === "json" ? JSON.stringify(record, null, 2) : compact ? compactAppendix(record) : text,
      ], { type: format === "json" ? "application/json" : "text/plain;charset=utf-8" });
      const filename = compact ? `Shipping_${record.sessionCode}-F_Appendix_A.txt` : `Shipping_${record.scenarioCode}_${record.sessionCode}_${record.exportType}.${format}`;
      download(contents, filename);
      setStatus("Download started. Check your browser’s downloads.");
    });
  }

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run({ kind: "start", name: profileName ?? String(form.get("display-name") ?? "").trim() });
  }

  function reviewRound(roundNumber: number) {
    if (play) setRevealedRound({ runCode: play.runCode, round: roundNumber });
  }

  function startPractice() {
    if (!play) return;
    if (play.hasPractice) setReplacePractice(play.revision);
    else run({ kind: "new-practice", revision: play.revision });
  }

  function dismissReplacement() {
    setReplacePractice(null);
    window.requestAnimationFrame(() => practiceButton.current?.focus());
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-8 sm:px-8">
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
      {accessDenied && (
        <p className="flex gap-4 text-sm">
          <Link href={shippingLogin(courseId)} className="underline">Sign in again</Link>
          <Link href="/courses" className="underline">Go to Courses</Link>
        </p>
      )}

      {!play && !accessDenied && (
        <section className={panel}>
          <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">When can paying more for transportation reduce total cost?</h2>
          <p className="mt-2">You manage inbound logistics for Northline Apparel, a fictional company. Choose how to ship three separate orders and weigh total cost, freight emissions, and on-time delivery.</p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
            <li>Explain your choice and commit it before revealing each outcome.</li>
            <li>Save your first-run code for the private Canvas checkpoint and your Appendix A for the decision memo.</li>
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

      {play && (revealed || round) && (
        <section className={panel}>
          <ol aria-label="Rounds in this run" className="mb-5 grid grid-cols-3 gap-2 text-sm">
            {[1, 2, 3].map((item) => {
              const completed = item <= play.history.length;
              const current = item === (revealed?.round ?? round?.information.round);
              return (
                <li key={item} aria-current={current ? "step" : undefined} className={`border-b-2 pb-2 ${current ? "border-blue-600 font-semibold dark:border-blue-300" : "border-zinc-300 dark:border-zinc-700"}`}>
                  Round {item}{completed && <span className="block text-xs sm:ml-1 sm:inline">Complete</span>}
                </li>
              );
            })}
          </ol>
          {revealed ? (
            <>
              <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">Round {revealed.round} outcome</h2>
              <ShippingComparison key={`${play.runCode}/${revealed.round}`} row={revealed} />
              <button type="button" className={`mt-4 ${primary}`} disabled={pending} onClick={() => setRevealedRound(null)}>
                {!round ? "Continue to final summary" : revealed.round === round.information.round - 1 ? "Next round" : "Return to current round"}
              </button>
            </>
          ) : round && (
            <>
              <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">Round {round.information.round} · {round.information.title}</h2>
              <p className="mt-2">{businessContext[round.information.round]}</p>
              {round.committed && (
                <div className="mt-4 rounded-lg border border-teal-500 bg-teal-50 p-4 dark:border-teal-700 dark:bg-teal-950/60">
                  <p><strong>Plan committed</strong> · {names[round.committed.choice]}</p>
                  <p className="mt-1 wrap-anywhere whitespace-pre-wrap">{round.committed.reason}</p>
                  {!view.paused && <button type="button" className={`mt-3 ${primary}`} disabled={pending} onClick={() => run({ kind: "reveal", revision: play.revision, runCode: play.runCode, round: round.information.round })}>Reveal outcome</button>}
                </div>
              )}
              <RoundInputs information={round.information} />
              <TradeoffCards title="Compare plans before choosing" values={round.expected} maxCost={round.costScale} />
              <p className={`mt-2 ${muted}`}>Expected results average the possible delays. The realized result describes one shipment.</p>
              <ShippingCostGuide key={round.information.round} info={round.information} forecast={round.expected} />
              {!round.committed && !view.paused && <DecisionForm key={`${play.runCode}/${round.information.round}`} round={round.information.round} busy={pending} submit={(choice, reason) => run({ kind: "commit", revision: play.revision, runCode: play.runCode, round: round.information.round, choice, reason })} />}
            </>
          )}
        </section>
      )}

      {play && !round && !revealed && completed && (
        <section className={panel}>
          <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">{modeTitles[play.mode]} complete</h2>
          {play.mode === "first-run" ? (
            <p className={`mt-2 ${muted}`}>Review your decisions and choose a round you can use to explain a tradeoff in your memo.</p>
          ) : (
            <p className={`mt-2 ${muted}`}>Run code <code>{play.runCode}</code>. Use the original first-run code and Appendix A for the Canvas assignment.</p>
          )}
          {first && <a href="#shipping-evidence-heading" className="mt-3 inline-block rounded-sm font-semibold text-[#00274c] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-600 dark:text-blue-200">Jump to Canvas evidence</a>}
          <ShippingCompletedSummary record={completed} rows={play.history} onReview={reviewRound} />
        </section>
      )}

      {play?.first && first && (!revealed || play.mode !== "first-run") && (
        <section className={`${panel} border-l-4 border-l-[#ffcb05]`} aria-labelledby="shipping-evidence-heading">
          <h2 tabIndex={-1} id="shipping-evidence-heading" className="scroll-mt-5 text-lg font-semibold">Save your first-run evidence</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg bg-zinc-50 p-4 dark:bg-zinc-950">
              <label htmlFor="shipping-first-code" className="block font-semibold">First-run code</label>
              <p className={`mt-1 ${muted}`}>Paste this code into your private Canvas checkpoint.</p>
              <input id="shipping-first-code" ref={firstCode} value={first.runCode} readOnly className={`${entry} mt-3 w-44 font-mono text-sm`} />
              <button type="button" className={`mt-3 ${primary}`} disabled={pending} onClick={() => getEvidence("first", "copy-code")}>Copy first-run code</button>
            </div>
            <div className="rounded-lg bg-zinc-50 p-4 dark:bg-zinc-950">
              <h3 className="font-semibold">Appendix A</h3>
              <p className={`mt-1 ${muted}`}>Paste this three-round record into your decision memo.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={primary} disabled={pending} onClick={() => getEvidence("first", "copy-appendix")}>Copy Appendix A</button>
                <button type="button" className={secondary} disabled={pending} onClick={() => getEvidence("first", "appendix")}>Download Appendix A</button>
              </div>
              {play.comparison && <button type="button" className={`mt-3 ${secondary}`} disabled={pending} onClick={() => getEvidence("comparison", "txt")}>Download comparison text summary</button>}
              {play.comparison && <p className={`mt-1 ${muted}`}>Include this comparison as Appendix B if you use it in your memo.</p>}
            </div>
          </div>
          <details ref={appendixDetails} className="mt-4">
            <summary className={disclosure}>Show Appendix A</summary>
            <label htmlFor="shipping-appendix" className={`mt-2 block ${muted}`}>Appendix A text</label>
            <textarea ref={appendixBox} id="shipping-appendix" className={`${entry} mt-1 font-mono text-sm`} rows={12} readOnly value={compactAppendix(play.first)} />
          </details>
          <details ref={moreDownloads} className="mt-3">
            <summary className={disclosure}>Additional downloads</summary>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={secondary} disabled={pending} onClick={() => getEvidence("first", "txt")}>Download first-run text summary</button>
              <button type="button" className={secondary} disabled={pending} onClick={() => getEvidence("first", "copy")}>Copy first-run text summary</button>
              <button type="button" className={secondary} disabled={pending} onClick={() => getEvidence("first", "json")}>Download first-run JSON</button>
              <button type="button" className={secondary} disabled={pending} onClick={() => getEvidence("first", "png")}>Download first-run PNG</button>
              {play.practice && <button type="button" className={secondary} disabled={pending} onClick={() => getEvidence("practice", "txt")}>Download latest practice text summary</button>}
            </div>
            <details ref={fullDetails} className="mt-3">
              <summary className={disclosure}>Show first-run text summary</summary>
              <label htmlFor="shipping-full-summary" className={`mt-2 block ${muted}`}>Copy the full summary into Appendix A.</label>
              <textarea ref={fullBox} id="shipping-full-summary" className={`${entry} mt-1 font-mono text-sm`} rows={12} readOnly value={play.appendices.first ?? ""} />
            </details>
          </details>
        </section>
      )}

      {play && round && !revealed && play.history.length > 0 && (
        <section className={panel} aria-labelledby="shipping-history-heading">
          <h2 id="shipping-history-heading" className="text-lg font-semibold">{modeTitles[play.mode]} round history</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {play.history.map((row) => (
              <button type="button" className={secondary} key={row.round} onClick={() => reviewRound(row.round)}>Review Round {row.round} outcome</button>
            ))}
          </div>
        </section>
      )}

      {play && first && !revealed && (
        <section className={panel} aria-labelledby="shipping-practice-heading">
          <h2 id="shipping-practice-heading" className="text-lg font-semibold">Optional practice</h2>
          <p className={`mt-2 ${muted}`}>The comparison replay uses the original delays so you can test alternatives with hindsight. A new practice run draws fresh delays and replaces the previous practice run.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {!view.paused && !play.hasReplay && <button type="button" className={secondary} disabled={pending || replacePractice !== null} onClick={() => run({ kind: "start-replay", revision: play.revision })}>Start comparison replay</button>}
            {!view.paused && <button ref={practiceButton} type="button" className={secondary} disabled={pending || replacePractice !== null} onClick={startPractice}>Start new practice run</button>}
            {play.mode !== "first-run" && <button type="button" className={secondary} disabled={pending || replacePractice !== null} onClick={() => run({ kind: "show-first", revision: play.revision })}>Return to first-run evidence</button>}
            {play.hasReplay && play.mode !== "replay" && <button type="button" className={secondary} disabled={pending || replacePractice !== null} onClick={() => run({ kind: "show-replay", revision: play.revision })}>{play.comparison ? "View comparison replay" : "Resume comparison replay"}</button>}
            {play.hasPractice && play.mode !== "practice" && <button type="button" className={secondary} disabled={pending || replacePractice !== null} onClick={() => run({ kind: "show-practice", revision: play.revision })}>{play.practice ? "View latest practice run" : "Resume practice run"}</button>}
          </div>
          {!view.paused && replacePractice !== null && (
            <div className="mt-4 rounded-lg border border-amber-400 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-950/50" role="group" aria-label="Replace saved practice">
              <p id="shipping-replace-warning" className="text-sm">Starting a new practice run will replace your saved practice run. Your first run and replay will remain available.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button ref={replacementButton} type="button" className={secondary} aria-describedby="shipping-replace-warning" disabled={pending} onClick={dismissReplacement}>Cancel</button>
                <button type="button" className={primary} disabled={pending} onClick={() => {
                  run({ kind: "new-practice", revision: replacePractice }, async () => setReplacePractice(null));
                }}>Replace practice run</button>
              </div>
            </div>
          )}
        </section>
      )}

      <p className={muted}>Shipment rates and delay distributions are hypothetical. Emissions cover freight only.</p>
    </div>
  );
}
