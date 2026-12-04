import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { cookies, getCurrentProfile, sessions, RequestError } = vi.hoisted(() => ({
  cookies: vi.fn(),
  getCurrentProfile: vi.fn(),
  RequestError: class extends Error { code = "P2002"; },
  sessions: {
    create: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
}));

vi.mock("server-only", () => ({}));
vi.mock("@prisma/client", () => ({ Prisma: { PrismaClientKnownRequestError: RequestError } }));
vi.mock("next/headers", () => ({ cookies }));
vi.mock("@/lib/auth", () => ({ getCurrentProfile }));
vi.mock("@/lib/prisma", () => ({ prisma: { forecastReorderSession: sessions } }));

import { readForecastReorderV1Demand, simulateForecastReorder } from "./forecastReorderModel";
import {
  acceptForecastReorderCode,
  beginForecastReorderPlay,
  commitForecastReorderDay,
  getForecastReorderInstructorSessions,
  getForecastReorderPlay,
  openForecastReorderSession,
  updateForecastReorderSessionStatus,
} from "./forecastReorderSessions";
import { FORECAST_REORDER_CASE, FORECAST_REORDER_FORECAST, FORECAST_REORDER_POLICIES } from "./forecastReorderTypes";

const id = "ddd2842c-c618-434e-96a8-5680912e50d0";
// Synthetic test data. The graded case is configured privately at runtime.
const testDemand = [28, 19, 31, 18, 13];
const session = {
  id,
  instructorId: "instructor-one",
  name: "OM 521 Week 12",
  caseVersion: FORECAST_REORDER_CASE.version,
  demand: testDemand,
  signingSecret: "test-secret-only",
  code: "ABC234",
  isOpen: true,
};

afterEach(() => { vi.unstubAllEnvs(); });

describe("Forecast and Reorder model", () => {
  const original = simulateForecastReorder(session.caseVersion, testDemand, "original");
  const revised = simulateForecastReorder(session.caseVersion, testDemand, "revised");

  it("forecasts from the three most recent periods and accounts for safety stock", () => {
    expect(FORECAST_REORDER_FORECAST).toBe(22);
    expect(FORECAST_REORDER_POLICIES).toEqual({ original: 54, revised: 76 });
    expect(original.days.map((day) => day.demand)).toEqual(testDemand);
    expect(revised.days.map((day) => day.demand)).toEqual(testDemand);
    expect(() => simulateForecastReorder("unrecognized", testDemand, "original")).toThrow();
  });

  it("accepts only five nonnegative whole-unit demands with a bounded, positive total", () => {
    for (const value of [
      undefined, "", "{", '{"demands":[1,2,3,4,5]}', "[1,2,3,4]", "[1,2,3,4,5,6]",
      "[0,0,0,0,0]", '["1",2,3,4,5]', "[-1,2,3,4,5]", "[1.5,2,3,4,5]", "[10001,2,3,4,5]",
    ]) {
      vi.stubEnv("FORECAST_REORDER_V1_DEMAND", value);
      expect(readForecastReorderV1Demand()).toBeNull();
    }
    vi.stubEnv("FORECAST_REORDER_V1_DEMAND", "[0,10000,0,5,0]");
    expect(readForecastReorderV1Demand()).toEqual([0, 10000, 0, 5, 0]);
  });

  it("schedules lots using inventory position and the actual lead time", () => {
    expect(original.initialOrder).toBeNull();
    expect(original.days[0].order).toEqual({
      placedDay: 1, arrivalDay: 5, quantity: 60, inventoryPosition: 48,
    });
    expect(original.days[1].inventoryPosition).toBe(89);
    expect(original.days[3].order).toBeNull();
    expect(revised.initialOrder).toEqual({
      placedDay: 0, arrivalDay: 4, quantity: 60, inventoryPosition: 76,
    });
    expect(revised.days[1].inventoryPosition).toBe(89);
    expect(revised.days[2].onOrderAtDecision).toBe(60);
    expect(revised.days[2].order).toEqual({
      placedDay: 3, arrivalDay: 7, quantity: 60, inventoryPosition: 60,
    });
    expect(original.days.map((day) => day.received)).toEqual([28, 0, 0, 0, 60]);
    expect(revised.days.map((day) => day.received)).toEqual([28, 0, 0, 60, 0]);
  });

  it("counts lost sales and reports average end-of-day and final inventory", () => {
    expect(original.days.map((day) => day.lost)).toEqual([0, 0, 2, 18, 0]);
    expect(revised.days.map((day) => day.lost)).toEqual([0, 0, 2, 0, 0]);
    expect(original.summary).toEqual({
      totalDemand: 109, totalFilled: 89, totalLost: 20, fillRate: 89 / 109,
      finalOnHand: 47, averageOnHand: 24.8, finalOnOrder: 60, finalInventoryPosition: 107,
    });
    expect(revised.summary).toEqual({
      totalDemand: 109, totalFilled: 107, totalLost: 2, fillRate: 107 / 109,
      finalOnHand: 29, averageOnHand: 29.6, finalOnOrder: 60, finalInventoryPosition: 89,
    });
  });
});

describe("instructor and guest access", () => {
  let token: string | undefined;
  let open: boolean;
  const setCookie = vi.fn<(_name: string, value: string) => void>();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("FORECAST_REORDER_V1_DEMAND", JSON.stringify(testDemand));
    token = undefined;
    open = true;
    setCookie.mockImplementation((_name, value) => { token = value; });
    cookies.mockResolvedValue({
      get: () => token ? { value: token } : undefined,
      set: setCookie,
    });
    sessions.findUnique.mockImplementation(({ where }) => (
      open && where.isOpen && where.caseVersion === session.caseVersion &&
      (where.code === session.code || where.id === id)
    ) ? session : null);
    sessions.updateMany.mockImplementation(({ where, data }) => {
      if (where.id !== id || where.instructorId !== session.instructorId) return { count: 0 };
      open = data.isOpen;
      return { count: 1 };
    });
  });

  it("requires the instructor role to open, list or change sessions and scopes mutations to the owner", async () => {
    for (const role of ["STUDENT", "ADMIN", null]) {
      getCurrentProfile.mockResolvedValue(role ? { id: session.instructorId, role } : null);
      expect(await getForecastReorderInstructorSessions()).toBeNull();
      expect((await openForecastReorderSession("Week 12")).error).toBeTruthy();
      expect((await updateForecastReorderSessionStatus(id, false)).error).toBeTruthy();
    }
    expect(sessions.create).not.toHaveBeenCalled();
    expect(sessions.updateMany).not.toHaveBeenCalled();

    getCurrentProfile.mockResolvedValue({ id: "another-instructor", role: "INSTRUCTOR" });
    sessions.findMany.mockResolvedValue([]);
    expect(await getForecastReorderInstructorSessions()).toEqual([]);
    expect(sessions.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { instructorId: "another-instructor" },
    }));
    expect((await updateForecastReorderSessionStatus(id, false)).error).toBeTruthy();

    getCurrentProfile.mockResolvedValue({ id: session.instructorId, role: "INSTRUCTOR" });
    sessions.create.mockRejectedValueOnce(new RequestError("Unique join code collision"));
    expect(await openForecastReorderSession(session.name)).toEqual({});
    expect(sessions.create).toHaveBeenCalledTimes(2);
    expect(sessions.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        name: session.name, instructorId: session.instructorId, caseVersion: session.caseVersion,
        demand: testDemand,
        code: expect.stringMatching(/^[A-HJ-NP-Z2-9]{6}$/),
        signingSecret: expect.stringMatching(/^[a-f0-9]{64}$/),
      }),
    }));
  });

  it("rejects creating a session when the private case is unconfigured", async () => {
    getCurrentProfile.mockResolvedValue({ id: session.instructorId, role: "INSTRUCTOR" });
    vi.stubEnv("FORECAST_REORDER_V1_DEMAND", "");
    expect(await openForecastReorderSession(session.name)).toEqual({
      error: expect.stringContaining("demand data"),
    });
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it("requires signed progress and an open session for each guest read and write", async () => {
    expect(await getForecastReorderPlay()).toBeNull();
    expect((await beginForecastReorderPlay("original")).error).toBeTruthy();
    expect((await acceptForecastReorderCode("ABC235")).error).toBeTruthy();
    expect(await acceptForecastReorderCode(session.code)).toEqual({});
    expect(setCookie).toHaveBeenLastCalledWith("forecast_reorder_play", expect.any(String), expect.objectContaining({
      httpOnly: true, sameSite: "lax", path: "/games/forecast-and-reorder",
    }));
    const initialToken = token;
    expect(await getForecastReorderPlay()).toEqual({
      session: { id, name: session.name, caseVersion: session.caseVersion },
      completed: [],
      run: null,
      comparison: null,
    });

    token = initialToken!.replace(/\.[^.]+\./, ".eyJjb21wbGV0ZWQiOlsib3JpZ2luYWwiLCJyZXZpc2VkIl19.");
    expect(await getForecastReorderPlay()).toBeNull();
    expect((await commitForecastReorderDay("original", 0)).error).toBeTruthy();

    token = initialToken;
    getCurrentProfile.mockResolvedValue({ id: session.instructorId, role: "INSTRUCTOR" });
    expect(await updateForecastReorderSessionStatus(id, false)).toEqual({});
    expect(await getForecastReorderPlay()).toBeNull();
    expect((await acceptForecastReorderCode(session.code)).error).toBeTruthy();
    expect((await beginForecastReorderPlay("original")).error).toBeTruthy();
    expect(await updateForecastReorderSessionStatus(id, true)).toEqual({});
    expect(await getForecastReorderPlay()).not.toBeNull();
  });

  it("commits one day per action and unlocks the report only after matching complete runs", async () => {
    await acceptForecastReorderCode(session.code);
    expect(await beginForecastReorderPlay("revised", "no-shortage")).toEqual({});
    expect((await getForecastReorderPlay())?.run).toMatchObject({ day: 0, days: [], prediction: "no-shortage" });
    expect((await beginForecastReorderPlay("original")).error).toBeTruthy();
    expect(await beginForecastReorderPlay("revised", "shortage")).toEqual({});
    expect((await getForecastReorderPlay())?.run?.prediction).toBe("no-shortage");
    expect((await commitForecastReorderDay("revised", 1)).error).toBeTruthy();
    expect(await commitForecastReorderDay("revised", 0)).toEqual({});
    expect((await commitForecastReorderDay("revised", 0)).error).toBeTruthy();
    expect((await getForecastReorderPlay())?.run?.days.map((day) => day.demand)).toEqual(testDemand.slice(0, 1));
    expect((await getForecastReorderPlay())?.comparison).toBeNull();
    expect(await acceptForecastReorderCode(session.code)).toEqual({});
    expect((await getForecastReorderPlay())?.run?.day).toBe(1);

    for (let day = 1; day < 5; day++) {
      expect(await commitForecastReorderDay("revised", day)).toEqual({});
    }
    expect((await getForecastReorderPlay())?.completed).toEqual(["revised"]);
    expect((await getForecastReorderPlay())?.comparison).toBeNull();
    expect((await beginForecastReorderPlay("revised")).error).toBeTruthy();

    // A new runtime configuration cannot change a session already in progress.
    vi.stubEnv("FORECAST_REORDER_V1_DEMAND", "[1,2,3,4,5]");
    expect(await beginForecastReorderPlay("original")).toEqual({});
    for (let day = 0; day < 5; day++) {
      expect((await getForecastReorderPlay())?.comparison).toBeNull();
      expect(await commitForecastReorderDay("original", day)).toEqual({});
    }
    const report = await getForecastReorderPlay();
    expect(report?.completed).toEqual(["revised", "original"]);
    expect(report?.comparison?.original.days.map((day) => day.demand)).toEqual(testDemand);
    expect(report?.comparison?.revised.days.map((day) => day.demand)).toEqual(testDemand);
    expect(getCurrentProfile).not.toHaveBeenCalled();
  });
});
