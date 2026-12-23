import { randomBytes } from "node:crypto";
import {
  CHOICES, VERSION, calculate, costScale, expected, getRoundInfo, makeScenario, validName,
  type Choice, type RoundResult,
} from "./shippingModel";
import { makeRecord, renderText, type ShippingAttempt } from "./shippingEvidence";
import type { ShippingCommand, ShippingPlay, ShippingView } from "./shippingProtocol";

const ROUND_COUNT = 3;
type Mode = ShippingPlay["mode"];
type Decision = { choice: Choice; reason: string; committedAt: string; revealedAt?: string };
type Attempt = { decisions: Decision[] };
type Practice = Attempt & { scenarioCode: string; sessionCode: string };

export type StoredShippingProgress = {
  mode: Mode;
  first: Attempt;
  replay: Attempt | null;
  practice: Practice | null;
};

export type ShippingProgressRow = {
  scenarioCode: string;
  sessionCode: string;
  displayName: string;
  modelVersion: string;
  completedAt: Date | null;
  revision: number;
  state: unknown;
};

export class ShippingRuleError extends Error {}

export const randomShippingCode = () => randomBytes(4).toString("hex").toUpperCase();

export function initialShippingProgress(): StoredShippingProgress {
  return { mode: "first-run", first: { decisions: [] }, replay: null, practice: null };
}

export function validateShippingCommand(input: unknown): ShippingCommand {
  if (!input || typeof input !== "object" || !("kind" in input)) throw new ShippingRuleError("Invalid shipping action.");
  const value = input as Record<string, unknown>;
  const { kind, revision, round, runCode, choice } = value;
  if (kind === "refresh") return { kind };
  if (kind === "start" && typeof value.name === "string" && value.name.length <= 120) {
    return { kind, name: value.name.trim() };
  }
  if (typeof revision === "number" && Number.isSafeInteger(revision) && revision >= 0) {
    if (kind === "start-replay" || kind === "new-practice" || kind === "show-first" ||
        kind === "show-practice" || kind === "show-replay") return { kind, revision };
    if (typeof runCode === "string" && /^S-[0-9A-F]{8}-[FRP]$/.test(runCode) &&
        typeof round === "number" && Number.isInteger(round) && round >= 1 && round <= ROUND_COUNT) {
      if (kind === "reveal") return { kind, revision, round, runCode };
      const reason = typeof value.reason === "string" ? value.reason.trim() : "";
      if (kind === "commit" && CHOICES.includes(choice as Choice) && reason.length && reason.length <= 2000) {
        return { kind, revision, round, runCode, choice: choice as Choice, reason };
      }
    }
  }
  throw new ShippingRuleError("Choose a plan and enter a valid explanation before committing.");
}

function readProgress(row: ShippingProgressRow): StoredShippingProgress {
  if (row.modelVersion !== VERSION) throw new ShippingRuleError("This record requires Shipping Lab model " + row.modelVersion + ".");
  return row.state as StoredShippingProgress;
}

function active(row: ShippingProgressRow, progress: StoredShippingProgress, mode = progress.mode) {
  const attempt = mode === "first-run" ? progress.first : mode === "replay" ? progress.replay : progress.practice;
  if (!attempt) return null;
  const scenarioCode = mode === "practice" ? progress.practice!.scenarioCode : row.scenarioCode;
  const sessionCode = mode === "practice" ? progress.practice!.sessionCode : row.sessionCode;
  const suffix = { "first-run": "F", replay: "R", practice: "P" }[mode];
  return { attempt, scenarioCode, sessionCode, runCode: `${sessionCode}-${suffix}`, label: mode };
}

function revealed(decisions: Decision[]) {
  return decisions.filter((decision) => decision.revealedAt !== undefined).length;
}

function buildAttempt(source: NonNullable<ReturnType<typeof active>>): ShippingAttempt {
  const events = makeScenario(source.scenarioCode);
  const rounds: RoundResult[] = source.attempt.decisions.flatMap((decision, index) => {
    if (!decision.revealedAt) return [];
    const information = getRoundInfo(index + 1);
    const event = events[index];
    return [{ round: information.round, information, choice: decision.choice,
      reason: decision.reason, event, result: calculate(information.round, decision.choice, event) }];
  });
  return { label: source.label, runCode: source.runCode, rounds };
}

export function getShippingView(row: ShippingProgressRow | null, paused: boolean): ShippingView {
  if (!row) return { paused, play: null };
  const progress = readProgress(row);
  const current = active(row, progress)!;
  const history = buildAttempt(current).rounds;
  const round = history.length + 1;
  const pending = current.attempt.decisions[round - 1];
  const sources = (mode: Mode) => active(row, progress, mode);
  const done = (mode: Mode) => {
    const source = sources(mode);
    return source && revealed(source.attempt.decisions) === ROUND_COUNT ? source : null;
  };
  const original = done("first-run");
  const replay = done("replay");
  const lastPractice = done("practice");
  const exportRecord = (source: NonNullable<ReturnType<typeof active>>, exportType: "first-run" | "comparison" | "practice", attempts = [buildAttempt(source)]) =>
    makeRecord({ studentName: row.displayName, scenarioCode: source.scenarioCode, sessionCode: source.sessionCode,
      exportType, attempts });
  const first = original && exportRecord(original, "first-run");
  const comparison = original && replay && exportRecord(original, "comparison", [buildAttempt(original), buildAttempt(replay)]);
  const practice = lastPractice && exportRecord(lastPractice, "practice");
  return { paused, play: {
    revision: row.revision, displayName: row.displayName, mode: progress.mode, runCode: current.runCode,
    round: round > ROUND_COUNT ? null : {
      information: getRoundInfo(round), expected: expected(round), costScale: costScale(round),
      committed: pending ? { choice: pending.choice, reason: pending.reason } : null,
    },
    history, first, comparison, practice,
    hasPractice: progress.practice !== null, hasReplay: progress.replay !== null,
    appendices: { first: first && renderText(first), comparison: comparison && renderText(comparison), practice: practice && renderText(practice) },
  } };
}

export function savedStudentName(profileName: string | null, enteredName: string): string {
  const name = profileName?.trim() || enteredName;
  if (!validName(name)) throw new ShippingRuleError("Enter a Canvas display name using 1–120 characters.");
  return name;
}

export function advanceShippingRun(row: ShippingProgressRow, command: Exclude<ShippingCommand, {kind: "start"} | {kind: "refresh"}>, paused: boolean, now: Date) {
  const progress = structuredClone(readProgress(row));
  const current = active(row, progress)!;
  const time = now.toISOString();
  if (command.kind === "commit" || command.kind === "reveal") {
    // A retry applies to its original run and round, even if it was already revealed.
    const original = (["first-run", "replay", "practice"] as const)
      .map((mode) => active(row, progress, mode)).find((source) => source?.runCode === command.runCode);
    const prior = original?.attempt.decisions[command.round - 1];
    if ((command.kind === "commit" && prior?.choice === command.choice && prior.reason === command.reason) ||
        (command.kind === "reveal" && prior?.revealedAt)) return null;
  }
  if (command.revision !== row.revision) throw new ShippingRuleError("Your saved progress changed. Review the current round and try again.");

  if (command.kind === "show-first" || command.kind === "show-practice" || command.kind === "show-replay") {
    const mode = command.kind === "show-first" ? "first-run" : command.kind === "show-practice" ? "practice" : "replay";
    if (!active(row, progress, mode)) throw new ShippingRuleError("This run has not started.");
    if (progress.mode === mode) return null;
    progress.mode = mode;
  } else {
    if (paused) throw new ShippingRuleError("This section’s lab is paused. Your saved work is available.");
    if (command.kind === "commit" || command.kind === "reveal") {
      const round = revealed(current.attempt.decisions) + 1;
      if (command.runCode !== current.runCode || command.round !== round || round > ROUND_COUNT) {
        throw new ShippingRuleError("That round is no longer active. Review your saved progress.");
      }
      const pending = current.attempt.decisions[round - 1];
      if (command.kind === "commit") {
        if (pending) throw new ShippingRuleError("This round already has a committed decision.");
        current.attempt.decisions.push({ choice: command.choice, reason: command.reason, committedAt: time });
      } else {
        if (!pending) throw new ShippingRuleError("Commit a decision before revealing the outcome.");
        pending.revealedAt = time;
      }
    } else {
      if (!row.completedAt) throw new ShippingRuleError("Complete the first run before practicing.");
      if (command.kind === "start-replay") {
        if (progress.replay) throw new ShippingRuleError("You already started your comparison replay.");
        progress.replay = { decisions: [] };
        progress.mode = "replay";
      } else {
        let scenarioCode = randomShippingCode();
        while (scenarioCode === row.scenarioCode || scenarioCode === progress.practice?.scenarioCode) scenarioCode = randomShippingCode();
        let sessionCode = "S-" + randomShippingCode();
        while (sessionCode === row.sessionCode || sessionCode === progress.practice?.sessionCode) sessionCode = "S-" + randomShippingCode();
        progress.practice = { scenarioCode, sessionCode, decisions: [] };
        progress.mode = "practice";
      }
    }
  }
  const completedAt = row.completedAt ?? (revealed(progress.first.decisions) === ROUND_COUNT ? now : null);
  return { progress, completedAt };
}
