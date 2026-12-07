import { describe, expect, it } from "vitest";
import { advanceShippingRun, getShippingView, initialShippingProgress, savedStudentName, validateShippingCommand,
  type ShippingProgressRow } from "./shippingProgress";
import { VERSION } from "./shippingModel";
import type { ShippingCommand } from "./shippingProtocol";

const now = new Date("2027-02-22T15:00:00Z");
function freshRow(): ShippingProgressRow {
  return { scenarioCode: "00000004", sessionCode: "S-ABC12345", displayName: "Riley Test",
    modelVersion: VERSION, completedAt: null, revision: 0, state: initialShippingProgress() };
}

type Mutation = Exclude<ShippingCommand, {kind: "start"} | {kind: "refresh"}>;

function apply(row: ShippingProgressRow, cmd: Mutation, paused = false) {
  const change = advanceShippingRun(row, cmd, paused, now);
  return change ? { ...row, completedAt: change.completedAt, revision: row.revision + 1, state: change.progress } : row;
}

function complete(row: ShippingProgressRow) {
  const runCode = getShippingView(row, false).play!.runCode;
  for (let round = 1; round <= 3; round++) {
    row = apply(row, { kind: "commit", choice: "split", reason: `Round ${round} evidence`, revision: row.revision, runCode, round });
    row = apply(row, { kind: "reveal", revision: row.revision, round, runCode });
  }
  return row;
}

describe("Bruce Shipping Lab state", () => {
  it("requires a persisted commit before reveal and withholds the seed and future events", () => {
    const initial = freshRow();
    const commit = { kind: "commit", revision: 0, round: 1, runCode: "S-ABC12345-F", choice: "air", reason: "Tighter schedule" } as const;
    const reveal = { kind: "reveal", revision: 1, round: 1, runCode: commit.runCode } as const;
    expect(() => apply(initial, { ...reveal, revision: 0 })).toThrow(/Commit a decision/);
    const committed = apply(initial, commit);
    const resumed = getShippingView(JSON.parse(JSON.stringify(committed)), false).play!;
    expect(resumed.round?.committed).toEqual({ choice: "air", reason: "Tighter schedule" });
    expect(resumed.history).toEqual([]);
    expect(resumed.first).toBeNull();
    expect(JSON.stringify(resumed)).not.toContain("scenarioCode");
    expect(JSON.stringify(resumed)).not.toContain("oceanDelay");
    const revealed = getShippingView(apply(committed, reveal), false).play!;
    expect(revealed.history).toHaveLength(1);
    expect(revealed.round?.information.round).toBe(2);
    expect(JSON.stringify(revealed)).not.toContain(initial.scenarioCode);
  });

  it("retains the winning commit, and safely retries commit and reveal", () => {
    const row = freshRow();
    const commit = { kind: "commit", revision: 0, round: 1, runCode: "S-ABC12345-F", choice: "ocean", reason: "Lower freight" } as const;
    const committed = apply(row, commit);
    expect(apply(committed, commit)).toBe(committed);
    expect(() => apply(committed, { ...commit, choice: "air" })).toThrow(/progress changed/);
    expect(() => apply(committed, { ...commit, choice: "air", revision: 1 })).toThrow(/already has a committed/);
    const reveal = { kind: "reveal", revision: 1, round: 1, runCode: "S-ABC12345-F" } as const;
    const revealed = apply(committed, reveal);
    expect(apply(revealed, reveal)).toBe(revealed);
    expect(apply(revealed, commit)).toBe(revealed);
  });

  it("preserves the original and comparison evidence through repeated practice", () => {
    const first = complete(freshRow());
    expect(first.completedAt).toBe(now);
    const original = getShippingView(first, false).play!;
    const replay = complete(apply(first, { kind: "start-replay", revision: first.revision }));
    const comparison = getShippingView(replay, false).play!;
    expect(comparison.comparison!.attempts[0].rounds.map((r) => r.event)).toEqual(comparison.comparison!.attempts[1].rounds.map((r) => r.event));
    expect(() => apply(replay, { kind: "start-replay", revision: replay.revision })).toThrow(/already started/);
    const practice = complete(apply(replay, { kind: "new-practice", revision: replay.revision }));
    const practiced = getShippingView(practice, false).play!;
    expect(practiced.practice!.scenarioCode).not.toBe(original.first!.scenarioCode);
    expect(practiced.runCode).toMatch(/-P$/);
    const restart = apply(practice, { kind: "new-practice", revision: practice.revision });
    const restarted = getShippingView(restart, false).play!;
    expect(restarted.history).toEqual([]);
    expect(restarted.practice).toBeNull();
    expect(restarted.runCode).not.toBe(practiced.runCode);
    expect(restarted.first).toEqual(original.first);
    expect(restarted.appendices.first).toBe(original.appendices.first);
    expect(restarted.appendices.comparison).toBe(comparison.appendices.comparison);
    expect(restart.completedAt).toBe(now);
  });

  it("blocks play while paused and keeps original evidence available", () => {
    const first = complete(freshRow());
    expect(() => apply(first, { kind: "new-practice", revision: first.revision }, true)).toThrow(/paused/);
    const activePractice = apply(first, { kind: "new-practice", revision: first.revision });
    const paused = getShippingView(activePractice, true);
    expect(paused.paused).toBe(true);
    expect(paused.play!.first).not.toBeNull();
    const returned = apply(activePractice, { kind: "show-first", revision: activePractice.revision }, true);
    expect(getShippingView(returned, true).play!.mode).toBe("first-run");
  });

  it("validates externally supplied commands and locks the profile display name", () => {
    expect(savedStudentName(" Riley Test ", "Someone else")).toBe("Riley Test");
    expect(savedStudentName(null, "Student One")).toBe("Student One");
    expect(() => savedStudentName(null, "")).toThrow(/display name/);
    expect(() => validateShippingCommand({ kind: "commit", revision: 0, round: 1, runCode: "S-ABC12345-F", choice: "jet", reason: "Unknown" })).toThrow();
    expect(() => validateShippingCommand({ kind: "reveal", revision: 0, round: 4, runCode: "S-ABC12345-F" })).toThrow();
  });
});
