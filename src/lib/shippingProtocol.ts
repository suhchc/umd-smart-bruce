import type { Choice, Comparison, RoundInfo, RoundResult } from "./shippingModel";
import type { ShippingRecord } from "./shippingEvidence";

export const SHIPPING_SLUG = "sustainable-shipping-lab";

export type ShippingCommand =
  | { kind: "start"; name: string }
  | { kind: "refresh" }
  | { kind: "commit"; revision: number; round: number; runCode: string; choice: Choice; reason: string }
  | { kind: "reveal"; revision: number; round: number; runCode: string }
  | { kind: "start-replay" | "new-practice" | "show-first" | "show-practice" | "show-replay"; revision: number };

export type ShippingPlay = {
  revision: number;
  displayName: string;
  mode: "first-run" | "replay" | "practice";
  runCode: string;
  round: {
    information: RoundInfo;
    expected: Comparison;
    costScale: number;
    committed: { choice: Choice; reason: string } | null;
  } | null;
  history: RoundResult[];
  first: ShippingRecord | null;
  comparison: ShippingRecord | null;
  practice: ShippingRecord | null;
  hasPractice: boolean;
  hasReplay: boolean;
  appendices: { first: string | null; comparison: string | null; practice: string | null };
};

export type ShippingView = { paused: boolean; play: ShippingPlay | null };
export type ShippingResponse = { ok: boolean; view?: ShippingView; error?: string; accessDenied?: true };
