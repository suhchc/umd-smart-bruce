import "server-only";

import { Prisma } from "@prisma/client";
import { randomBytes, randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { getCurrentProfile } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readForecastReorderV1Demand, simulateForecastReorder } from "./forecastReorderModel";
import {
  advanceForecastReorderProgress,
  FORECAST_REORDER_EMPTY_PROGRESS,
  forecastReorderTokenSessionId,
  readForecastReorderProgress,
  signForecastReorderProgress,
  startForecastReorderProgress,
  type ForecastReorderProgress,
} from "./forecastReorderProgress";
import {
  FORECAST_REORDER_CASE,
  type ForecastReorderActionState,
  type ForecastReorderPlay,
  type ForecastReorderPrediction,
  type ForecastReorderSessionSummary,
  type Policy,
} from "./forecastReorderTypes";

export const FORECAST_REORDER_PATH = "/games/forecast-and-reorder";

const COOKIE_NAME = "forecast_reorder_play";
const CODE_CHARACTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const NOT_JOINED = "Enter the code from your instructor to play. If the session is closed, ask your instructor to reopen it.";
const playSessionSelect = {
  id: true,
  name: true,
  caseVersion: true,
  demand: true,
  signingSecret: true,
} as const;

type PlaySession = {
  id: string;
  name: string;
  caseVersion: string;
  demand: number[];
  signingSecret: string;
};

async function getInstructorId() {
  const profile = await getCurrentProfile();
  return profile?.role === "INSTRUCTOR" ? profile.id : null;
}

export async function getForecastReorderInstructorSessions(): Promise<ForecastReorderSessionSummary[] | null> {
  const instructorId = await getInstructorId();
  if (!instructorId) return null;

  const sessions = await prisma.forecastReorderSession.findMany({
    where: { instructorId },
    select: { id: true, name: true, caseVersion: true, code: true, isOpen: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  return sessions.map((session) => ({ ...session, createdAt: session.createdAt.toISOString() }));
}

export async function openForecastReorderSession(
  name: string,
): Promise<ForecastReorderActionState> {
  const instructorId = await getInstructorId();
  if (!instructorId) return { error: "Sign in to Bruce with an instructor account." };
  if (name.length < 1 || name.length > 100) {
    return { error: "Enter a session name of 1 to 100 characters." };
  }
  const demand = readForecastReorderV1Demand();
  if (!demand) {
    return { error: "The demand data for this case is missing or invalid. Ask the Bruce site maintainer to configure it before creating a session." };
  }

  const signingSecret = randomBytes(32).toString("hex");
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = Array.from({ length: 6 }, () => CODE_CHARACTERS[randomInt(CODE_CHARACTERS.length)]).join("");
    try {
      await prisma.forecastReorderSession.create({
        data: { instructorId, name, code, demand, signingSecret, caseVersion: FORECAST_REORDER_CASE.version },
        select: { id: true },
      });
      return {};
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
        throw error;
      }
    }
  }

  return { error: "A unique code could not be created. Try again." };
}

export async function updateForecastReorderSessionStatus(
  sessionId: string,
  isOpen: boolean,
): Promise<ForecastReorderActionState> {
  const instructorId = await getInstructorId();
  if (!instructorId) return { error: "Sign in to Bruce with an instructor account." };

  const result = await prisma.forecastReorderSession.updateMany({
    where: { id: sessionId, instructorId },
    data: { isOpen },
  });
  return result.count ? {} : { error: "This session is unavailable on your account." };
}

async function writeProgress(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
  session: PlaySession,
  progress: ForecastReorderProgress,
) {
  cookieStore.set(COOKIE_NAME, signForecastReorderProgress(session.id, session.signingSecret, progress), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: FORECAST_REORDER_PATH,
  });
}

export async function acceptForecastReorderCode(code: string): Promise<ForecastReorderActionState> {
  if (code.length !== 6 || [...code].some((character) => !CODE_CHARACTERS.includes(character))) {
    return { error: "Enter the six-character code from your instructor." };
  }
  const session = await prisma.forecastReorderSession.findUnique({
    where: { code, isOpen: true, caseVersion: FORECAST_REORDER_CASE.version },
    select: playSessionSelect,
  });
  if (!session) return { error: "This code does not match an open session. Check the code with your instructor." };

  const cookieStore = await cookies();
  const existingToken = cookieStore.get(COOKIE_NAME)?.value;
  const existingProgress = existingToken
    ? readForecastReorderProgress(existingToken, session.id, session.signingSecret)
    : null;
  if (!existingProgress) await writeProgress(cookieStore, session, FORECAST_REORDER_EMPTY_PROGRESS);
  return {};
}

async function readActivePlay() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const id = forecastReorderTokenSessionId(token);
  if (!id) return null;

  const session = await prisma.forecastReorderSession.findUnique({
    where: { id, isOpen: true, caseVersion: FORECAST_REORDER_CASE.version },
    select: playSessionSelect,
  });
  if (!session) return null;

  const progress = readForecastReorderProgress(token, session.id, session.signingSecret);
  return progress ? { cookieStore, session, progress } : null;
}

export async function getForecastReorderPlay(): Promise<ForecastReorderPlay | null> {
  const active = await readActivePlay();
  if (!active) return null;

  const { session: { id, name, caseVersion, demand }, progress } = active;
  let run = null;
  if (progress.run) {
    const result = simulateForecastReorder(caseVersion, demand, progress.run.policy);
    run = {
      ...progress.run,
      days: result.days.slice(0, progress.run.day),
      initialOrder: result.initialOrder,
    };
  }
  const comparison = progress.completed.length === 2 ? {
    original: simulateForecastReorder(caseVersion, demand, "original"),
    revised: simulateForecastReorder(caseVersion, demand, "revised"),
  } : null;

  return { session: { id, name, caseVersion }, completed: progress.completed, run, comparison };
}

export async function beginForecastReorderPlay(
  policy: Policy,
  prediction?: ForecastReorderPrediction,
): Promise<ForecastReorderActionState> {
  const active = await readActivePlay();
  if (!active) return { error: NOT_JOINED };

  const progress = startForecastReorderProgress(active.progress, policy, prediction);
  if (!progress) return { error: "Finish the current run and choose the policy you have yet to play." };

  await writeProgress(active.cookieStore, active.session, progress);
  return {};
}

export async function commitForecastReorderDay(
  policy: Policy,
  visibleDay: number,
): Promise<ForecastReorderActionState> {
  const active = await readActivePlay();
  if (!active) return { error: NOT_JOINED };

  const progress = advanceForecastReorderProgress(active.progress, policy, visibleDay);
  if (!progress) return { error: "The run has moved on. Continue from the day shown on your screen." };

  await writeProgress(active.cookieStore, active.session, progress);
  return {};
}
