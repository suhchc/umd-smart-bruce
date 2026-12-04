"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isForecastReorderPolicy, isForecastReorderPrediction } from "@/lib/forecastReorderProgress";
import {
  acceptForecastReorderCode,
  beginForecastReorderPlay,
  commitForecastReorderDay,
  FORECAST_REORDER_PATH,
  openForecastReorderSession,
  updateForecastReorderSessionStatus,
} from "@/lib/forecastReorderSessions";
import type { ForecastReorderActionState } from "@/lib/forecastReorderTypes";

function textField(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function joinForecastReorder(
  _previous: ForecastReorderActionState,
  form: FormData,
): Promise<ForecastReorderActionState> {
  const result = await acceptForecastReorderCode(textField(form, "code").toUpperCase());
  if (result.error) return result;
  redirect(FORECAST_REORDER_PATH + "/play");
}

export async function createForecastReorderSession(
  _previous: ForecastReorderActionState,
  form: FormData,
): Promise<ForecastReorderActionState> {
  const result = await openForecastReorderSession(textField(form, "name"));
  if (!result.error) revalidatePath(FORECAST_REORDER_PATH + "/instructor");
  return result;
}

export async function setForecastReorderSessionStatus(
  _previous: ForecastReorderActionState,
  form: FormData,
): Promise<ForecastReorderActionState> {
  const sessionId = textField(form, "sessionId");
  const status = textField(form, "status");
  if (!sessionId || (status !== "open" && status !== "closed")) {
    return { error: "Select a session and whether to open or close it." };
  }
  const result = await updateForecastReorderSessionStatus(sessionId, status === "open");
  if (!result.error) revalidatePath(FORECAST_REORDER_PATH + "/instructor");
  return result;
}

export async function startForecastReorderRun(
  _previous: ForecastReorderActionState,
  form: FormData,
): Promise<ForecastReorderActionState> {
  const policy = textField(form, "policy");
  const prediction = textField(form, "prediction");
  if (!isForecastReorderPolicy(policy)) return { error: "Choose a reorder policy to play." };
  if (prediction && !isForecastReorderPrediction(prediction)) return { error: "Select a valid prediction." };

  const result = await beginForecastReorderPlay(
    policy,
    isForecastReorderPrediction(prediction) ? prediction : undefined,
  );
  if (!result.error) revalidatePath(FORECAST_REORDER_PATH + "/play");
  return result;
}

export async function advanceForecastReorderRun(
  _previous: ForecastReorderActionState,
  form: FormData,
): Promise<ForecastReorderActionState> {
  const policy = textField(form, "policy");
  const day = textField(form, "day");
  if (!isForecastReorderPolicy(policy) || !/^[0-4]$/.test(day)) {
    return { error: "Continue the active policy from the day shown on your screen." };
  }

  const result = await commitForecastReorderDay(policy, Number(day));
  if (!result.error) revalidatePath(FORECAST_REORDER_PATH + "/play");
  return result;
}
