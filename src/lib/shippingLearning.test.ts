import { describe, it, expect } from "vitest";
import { CHOICES, ROUNDS, calculate, expected, getRoundInfo, makeScenario, type Choice } from "./shippingModel";
import { compactAppendix, costReversal, defaultAlternative, delayBreakdown, reflection, serviceTie } from "./shippingLearning";
import { differences, makeRecord, renderText } from "./shippingEvidence";
import { shippingDestination, shippingEntryLabel, shippingLogin } from "./shippingEntry";

function row(choice: Choice, oceanDelay: number, airDelay: number, round = 3) {
  const information = getRoundInfo(round);
  const event = { oceanDelay, airDelay };
  return { choice, information, round: information.round, event, result: calculate(round, choice, event), reason: "Review Δ before dispatch.\nCompare both modes." };
}

describe("Student reasoning and handoff", () => {
  it("reconciles disclosed probability contributions across all plans", () => {
    for (const round of ROUNDS) for (const choice of CHOICES) {
      const { lines, fullOnTimeProbability } = delayBreakdown(round, choice);
      expect(lines.reduce((sum, l) => sum + l.weightedCharge, 0)).toBeCloseTo(expected(round)[choice].lateCost, 8);
      expect(fullOnTimeProbability).toBeCloseTo(([{ocean:1,air:1,split:1},{ocean:.65,air:1,split:.65},
        {ocean:.25,air:.95,split:.2375}])[round - 1][choice], 8);
    }
    expect(delayBreakdown(2, "ocean").lines.map(l=>l.weightedCharge)).toEqual([0,0,360,1152,1440]);
    expect(expected(2).split.onTimePct).toBeCloseTo(82.5);
    expect(expected(3).split.onTimePct).toBeCloseTo(60);
  });
  it("orders a cost reversal ahead of a tie and uses signed plan-minus-alternative deltas", () => {
    expect(CHOICES.map(defaultAlternative)).toEqual(["air","ocean","ocean"]);
    const air = row("air",0,0), ocean = row("ocean",0,0);
    expect(serviceTie(air)).toBe(true);
    expect(costReversal(air)).toBe(true);
    expect(reflection(air)).toMatch(/dispatch/);
    expect(differences(air.result,ocean.result)).toEqual(["+$6,570.00","+3,500 kg CO₂e","No change"]);
    expect(differences(expected(3).air,expected(3).ocean)).toEqual(["−$2,365.50","+3,500 kg CO₂e","+70 pp"]);
    expect(reflection(row("ocean",0,0,1))).toMatch(/holding/);
    expect(reflection(row("ocean",0,0,2))).toMatch(/same delivery risk/);
    expect(reflection(row("split",14,0))).toMatch(/prioritized/);
    expect(reflection(row("ocean",21,0))).toMatch(/expediting/);
    expect(reflection(row("air",21,0))).toMatch(/protected/);
    expect(serviceTie(row("air",14,24))).toBe(true);
  });
  it("supports only original, completed evidence and preserves every reason and alternative", () => {
    const scenarioCode = "21C2D192";
    const rounds = makeScenario(scenarioCode).map((e,i)=>row(CHOICES[i],e.oceanDelay,e.airDelay,i+1));
    const record = makeRecord({studentName:"Test Student",scenarioCode,sessionCode:"S-12345678",exportType:"first-run",
      attempts:[{label:"first-run",runCode:"S-12345678-F",rounds}]});
    const original = JSON.stringify(record);
    const text = compactAppendix(record);
    expect(text).toContain("S-12345678-F");
    expect(text.match(/→/g)).toHaveLength(18);
    expect(text.split(rounds[0].reason)).toHaveLength(4);
    expect(text.length).toBeLessThan(renderText(record).length);
    expect(() => compactAppendix({...record,exportType:"practice"})).toThrow();
    expect(JSON.stringify(record)).toBe(original);
  });
  it("retains canonical lab destinations and keeps ordinary login behavior", () => {
    for (const url of [shippingLogin(),shippingLogin("a-b"),shippingLogin("a-b",true)]) {
      const path=new URL(url,"https://example.invalid").searchParams.get("next");
      expect(shippingDestination(path)).toEqual(path);
    }
    for (const other of [null,"/","//example.invalid","/courses/../sustainable-shipping-lab","/games/sustainable-shipping-lab?x=1","https://example.invalid"]) {
      expect(shippingDestination(other)).toBe("/");
    }
    expect(shippingEntryLabel(false)).toBe("Start lab");
    expect(shippingEntryLabel(false,{completedAt:null})).toBe("Resume lab");
    expect(shippingEntryLabel(true,{completedAt:new Date()})).toBe("Review completed lab");
  });
});
