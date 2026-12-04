import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import {
  FORECAST_REORDER_CASE,
  type ForecastReorderPrediction,
  type Policy,
} from "./forecastReorderTypes";

export interface ForecastReorderProgress {
  completed: Policy[];
  run: { policy: Policy; day: number; prediction?: ForecastReorderPrediction } | null;
}

export const FORECAST_REORDER_EMPTY_PROGRESS: ForecastReorderProgress = {
  completed: [],
  run: null,
};

export function isForecastReorderPolicy(value: unknown): value is Policy {
  return value === "original" || value === "revised";
}

export function isForecastReorderPrediction(value: unknown): value is ForecastReorderPrediction {
  return value === "shortage" || value === "no-shortage";
}

export function startForecastReorderProgress(
  progress: ForecastReorderProgress,
  policy: Policy,
  prediction?: ForecastReorderPrediction,
): ForecastReorderProgress | null {
  if (progress.run && progress.run.day < FORECAST_REORDER_CASE.days) {
    return progress.run.policy === policy ? progress : null;
  }
  if (progress.completed.includes(policy)) return null;

  return {
    ...progress,
    run: { policy, day: 0, ...(prediction ? { prediction } : {}) },
  };
}

export function advanceForecastReorderProgress(
  progress: ForecastReorderProgress,
  policy: Policy,
  visibleDay: number,
): ForecastReorderProgress | null {
  const run = progress.run;
  if (!run || run.policy !== policy || run.day !== visibleDay ||
      !Number.isInteger(visibleDay) || visibleDay < 0 || visibleDay >= FORECAST_REORDER_CASE.days) {
    return null;
  }

  const day = visibleDay + 1;
  return {
    completed: day === FORECAST_REORDER_CASE.days
      ? [...progress.completed, policy]
      : progress.completed,
    run: { ...run, day },
  };
}

export function forecastReorderTokenSessionId(value: string): string | null {
  // Bound the parsing work and reject unexpected session identifiers.
  const [id, body, signature, extra] = value.length < 1000 ? value.split(".") : [];
  return id && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id) &&
    body && signature && extra === undefined ? id : null;
}

export function signForecastReorderProgress(
  sessionId: string,
  secret: string,
  progress: ForecastReorderProgress,
): string {
  const body = Buffer.from(JSON.stringify(progress)).toString("base64url");
  const signed = sessionId + "." + body;
  return signed + "." + createHmac("sha256", secret).update(signed).digest("base64url");
}

export function readForecastReorderProgress(
  value: string,
  sessionId: string,
  secret: string,
): ForecastReorderProgress | null {
  if (forecastReorderTokenSessionId(value) !== sessionId) return null;

  const [, body, signature] = value.split(".");
  const expected = createHmac("sha256", secret).update(sessionId + "." + body).digest();
  const received = Buffer.from(signature, "base64url");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;

  // Only these server-side functions issue signed values, with bounded day and policy values.
  return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as ForecastReorderProgress;
}
