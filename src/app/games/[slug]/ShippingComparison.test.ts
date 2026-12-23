import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculate, expected, getRoundInfo, type RoundResult } from "@/lib/shippingModel";
import { ShippingComparison } from "./ShippingComparison";
import { ShippingCostGuide } from "./ShippingCostGuide";

const round = 2;
const information = getRoundInfo(round);
const event = { oceanDelay: 0, airDelay: 0 };
const savedRound: RoundResult = {
  round,
  information,
  event,
  choice: "split",
  reason: "Send half the shipment by air to protect delivery if ocean is late.",
  result: calculate(round, "split", event),
};

describe("Shipping plan labels", () => {
  it("labels the plan being explored in the calculator", () => {
    const html = renderToStaticMarkup(createElement(ShippingCostGuide, {
      info: information,
      forecast: expected(round),
    }));

    expect(html).toMatch(/<th[^>]*>All ocean<span[^>]*>Plan being calculated<\/span><\/th>/);
    expect(html).not.toContain("Committed plan");
  });

  it.each([false, true])("labels only the saved plan as committed (instructor: %s)", (instructor) => {
    const html = renderToStaticMarkup(createElement(ShippingComparison, { row: savedRound, instructor }));

    expect(html.match(/<th[^>]*>50\/50 ocean–air<span[^>]*>Committed plan<\/span><\/th>/g)).toHaveLength(2);
    expect(html).not.toMatch(/<th[^>]*>(?:All ocean|All air)<span[^>]*>Committed plan<\/span><\/th>/);
    expect(html).not.toContain("Plan being calculated");
  });
});
