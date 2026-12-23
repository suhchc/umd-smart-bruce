import { CHOICES, ROUNDS, VERSION, aggregate, benchmarks, expected, realized, validName } from "./shippingModel";
import type { Choice, Metrics, RoundResult, Totals } from "./shippingModel";

export const names = { ocean: "All ocean", split: "50/50 ocean–air", air: "All air" } as const;
const attemptLabels = { "first-run": "First run", replay: "Comparison replay", practice: "Practice run" } as const;
const policyLabels = { "first-run": "Your first run", replay: "Your replay", practice: "Your practice run" } as const;

export interface ShippingAttempt {
  label: keyof typeof attemptLabels;
  runCode: string;
  rounds: RoundResult[];
}

interface EvidenceAttempt extends ShippingAttempt {
  totals: Totals;
  benchmarks: Record<Choice, Totals>;
}

interface RecordInput {
  studentName: string;
  scenarioCode: string;
  sessionCode: string;
  exportType: "first-run" | "comparison" | "practice";
  attempts: ShippingAttempt[];
}

export interface ShippingRecord extends Omit<RecordInput, "attempts"> {
  format: "om667-shipping-record";
  schemaVersion: 2;
  gameVersion: typeof VERSION;
  attempts: EvidenceAttempt[];
}

// Only completed attempts can be exported. The practice format is intended for
// text summaries. The existing JSON checker accepts original and comparison records.
export function makeRecord(input: RecordInput): ShippingRecord {
  const { studentName, scenarioCode, sessionCode, exportType, attempts } = input;
  if (!validName(studentName) || !/^S-[0-9A-F]{8}$/.test(sessionCode)) {
    throw new Error("The run needs a valid student name and session code.");
  }
  const labels = exportType === "comparison" ? ["first-run", "replay"]
    : exportType === "practice" ? ["practice"] : ["first-run"];
  const suffixes = { "first-run": "F", replay: "R", practice: "P" } as const;
  if (attempts.length !== labels.length || attempts.some((attempt, index) =>
    attempt.label !== labels[index] ||
    attempt.runCode !== `${sessionCode}-${suffixes[attempt.label]}` ||
    attempt.rounds.length !== ROUNDS.length ||
    attempt.rounds.some((row, index) => row.round !== ROUNDS[index]))) {
    throw new Error("Only complete shipping runs can be exported.");
  }
  const fixedPolicies = benchmarks(scenarioCode);
  return {
    format: "om667-shipping-record",
    schemaVersion: 2,
    gameVersion: VERSION,
    studentName,
    scenarioCode,
    sessionCode,
    exportType,
    attempts: attempts.map((attempt) => ({
      ...attempt,
      totals: aggregate(attempt.rounds.map((row) => row.result)),
      benchmarks: fixedPolicies,
    })),
  };
}

export function money(value: number): string {
  return "$" + value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function number(value: number): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

function change(value: number, unit: string) {
  if (Math.abs(value) < 1e-6) return "No change";
  const magnitude = unit === "$" ? money(Math.abs(value)) : `${number(Math.abs(value))} ${unit}`;
  return (value > 0 ? "+" : "−") + magnitude;
}

export function differences(value: Metrics, base: Metrics) {
  return [change(value.totalCost - base.totalCost, "$"), change(value.emissions - base.emissions, "kg CO₂e"),
    change(value.onTimePct - base.onTimePct, "pp")];
}

export function renderText(record: ShippingRecord): string {
  const lines = [
    `Sustainable Shipping Lab | Version ${record.gameVersion}`,
    `Student: ${record.studentName}`,
    `Scenario ${record.scenarioCode} | Session ${record.sessionCode}`,
  ];
  if (record.exportType === "comparison") lines.push("The replay uses the same delays as the first run.");
  if (record.exportType === "practice") lines.push("Practice evidence. Use the original first run for Appendix A.");
  for (const attempt of record.attempts) {
    const { totals } = attempt;
    lines.push(`\n${attemptLabels[attempt.label]} | ${attempt.runCode}`,
      `Run totals: ${money(totals.totalCost)} cost, ${number(totals.emissions)} kg CO₂e, ${number(totals.onTimePct)}% on time.`);
    for (const row of attempt.rounds) {
      const { arrivals } = row.result;
      lines.push(`\nRound ${row.round} evidence | ${names[row.choice]}`,
        `Your committed explanation: ${row.reason}`,
        `Deadline day ${row.information.deadline}. Ocean day ${arrivals.ocean} (${row.event.oceanDelay} extra days). Air day ${arrivals.air} (${row.event.airDelay} extra days).`);
      const comparisons = [
        ["Expected outcomes before commitment", expected(row.round)],
        ["Realized outcomes under the same arrivals", realized(row.round, row.event)],
      ] as const;
      for (const [title, outcomes] of comparisons) {
        lines.push(title);
        for (const choice of CHOICES) {
          const outcome = outcomes[choice];
          lines.push(`- ${names[choice]}${choice === row.choice ? " (your choice)" : ""}: ${money(outcome.totalCost)} total, ${number(outcome.emissions)} kg CO₂e, ${number(outcome.onTimePct)}% on time. Freight ${money(outcome.shippingCost)}, holding ${money(outcome.holdingCost)}, late charges ${money(outcome.lateCost)}.`);
        }
      }
    }
  }
  lines.push("\nFixed policies under the same events");
  for (const choice of CHOICES) {
    const fixedPolicy = record.attempts[0].benchmarks[choice];
    lines.push(`${names[choice]} every round: ${money(fixedPolicy.totalCost)}, ${number(fixedPolicy.emissions)} kg CO₂e, ${number(fixedPolicy.onTimePct)}% on time.`);
  }
  for (const attempt of record.attempts) {
    const [cost, emissions, service] = differences(attempt.totals, attempt.benchmarks.ocean);
    lines.push(`${policyLabels[attempt.label]} compared with always ocean: cost ${cost}, emissions ${emissions}, on-time share ${service}.`);
  }
  lines.push("\npp = percentage points. The figure plots total cost and freight emissions. Check the on-time share separately.",
    "The shipment data are hypothetical. Emissions cover freight only.");
  return lines.join("\n");
}

interface Point {
  id: string;
  label: string;
  value: Metrics;
  color: string;
  shape: number;
}

// Draw the desktop figure from the completed record. Called from a browser event
// handler, never during rendering or by the server.
export function renderCanvas(record: ShippingRecord, doc: Document = document): HTMLCanvasElement {
  const comparison = record.exportType === "comparison";
  const canvas = doc.createElement("canvas");
  canvas.width = 1800;
  canvas.height = comparison ? 1930 : 1620;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("PNG drawing is unavailable in this browser.");
  const ctx = context;
  const ink = "#102d43";
  const muted = "#506574";
  const teal = "#007a78";

  function text(value: string, x: number, y: number, size = 26, color = ink, weight = 400) {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px Arial, sans-serif`;
    ctx.fillText(value, x, y);
  }

  function line(x: number, y: number, right: number) {
    ctx.strokeStyle = "#d4dee4";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(right, y);
    ctx.stroke();
  }

  function marker(x: number, y: number, point: Point) {
    ctx.fillStyle = point.color;
    ctx.strokeStyle = "white";
    ctx.lineWidth = 3;
    ctx.beginPath();
    switch (point.shape) {
      case 0: ctx.arc(x, y, 12, 0, Math.PI * 2); break;
      case 1: ctx.rect(x - 12, y - 12, 24, 24); break;
      case 2:
        ctx.moveTo(x, y - 15);
        ctx.lineTo(x + 15, y + 12);
        ctx.lineTo(x - 15, y + 12);
        ctx.closePath();
        break;
      default:
        ctx.moveTo(x, y - 17);
        ctx.lineTo(x + 16, y);
        ctx.lineTo(x, y + 17);
        ctx.lineTo(x - 16, y);
        ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 1800, 168);
  text("Sustainable Shipping Lab", 64, 54, 38, "white", 700);
  const subtitle = comparison ? "First run and comparison replay"
    : record.exportType === "practice" ? "Practice evidence" : "First completed run";
  text(subtitle, 64, 92, 25, "#ffcb05", 700);
  ctx.font = "700 24px Arial, sans-serif";
  let nameLine = "";
  const nameLines: string[] = [];
  for (const character of `Student: ${record.studentName}`) {
    if (ctx.measureText(nameLine + character).width > 1660) {
      nameLines.push(nameLine);
      nameLine = "";
    }
    nameLine += character;
  }
  nameLines.push(nameLine);
  nameLines.forEach((name, index) => text(name, 64, 120 + index * 29, 24, "white", 700));
  text(`Scenario ${record.scenarioCode}   |   Session ${record.sessionCode}   |   Version ${record.gameVersion}`, 64, 196, 25, muted);
  text("Cost and emissions under the same shipping conditions", 64, 250, 30, ink, 700);

  const points: Point[] = [
    ...CHOICES.map((choice, index) => ({
      id: String.fromCharCode(65 + index), label: `${names[choice]} every round`,
      value: record.attempts[0].benchmarks[choice], color: ["#17465e", "#7b5500", "#586b7a"][index], shape: index,
    })),
    ...record.attempts.map((attempt, index) => ({
      id: index ? "E" : "D", label: attempt.label === "replay" ? "Your comparison replay" : policyLabels[attempt.label],
      value: attempt.totals, color: index ? "#8c3877" : teal, shape: index + 3,
    })),
  ];
  const plot = { x: 160, y: 305, width: 850, height: 410 };
  const maxCost = Math.ceil(Math.max(...points.map((point) => point.value.totalCost)) / 5000) * 5000;
  const maxEmissions = 13000;
  ctx.lineWidth = 2;
  for (let index = 0; index <= 4; index++) {
    const y = plot.y + plot.height - index * plot.height / 4;
    line(plot.x, y, plot.x + plot.width);
    text(`$${number(maxCost * index / 4)}`, 45, y + 8, 22, muted);
  }
  for (const value of [0, 3000, 6000, 9000, 12000]) {
    const x = plot.x + value / maxEmissions * plot.width;
    text(number(value), x - 25, plot.y + plot.height + 37, 22, muted);
  }
  text("Emissions (kg CO2e) · less ←", 340, plot.y + plot.height + 80, 24);
  text("Total cost ($) · lower ↓", plot.x, plot.y - 20, 23);

  const groups: Point[][] = [];
  for (const point of points) {
    const group = groups.find(([other]) => Math.abs(other.value.totalCost - point.value.totalCost) < 0.001 &&
      Math.abs(other.value.emissions - point.value.emissions) < 0.001);
    if (group) group.push(point);
    else groups.push([point]);
  }
  const labels: { x: number; y: number }[] = [];
  for (const group of groups) {
    const [point] = group;
    const x = plot.x + point.value.emissions / maxEmissions * plot.width;
    const y = plot.y + plot.height - point.value.totalCost / maxCost * plot.height;
    marker(x, y, point);
    let labelY = y - 20;
    while (labels.some((other) => Math.abs(other.x - x) < 160 && Math.abs(other.y - labelY) < 29)) labelY += 32;
    labels.push({ x, y: labelY });
    text(group.map((member) => member.id).join("+"), Math.min(x + 15, plot.x + plot.width - 65), labelY, 25, point.color, 700);
  }
  points.forEach((point, index) => {
    const y = 330 + 100 * index;
    marker(1112, y - 9, point);
    text(`${point.id}  ${point.label}`, 1140, y, 26, point.color, 700);
    text(`${number(point.value.onTimePct)}% on time`, 1140, y + 34, 25, ink, 700);
    text(`${money(point.value.totalCost)} · ${number(point.value.emissions)} kg CO2e`, 1140, y + 66, 23, muted);
  });

  text("Lower-left = lower cost and emissions. Check on-time delivery separately.", 64, 825, 23, ink, 700);
  text("Labels sharing a point have identical cost and emissions.", 64, 860, 22, muted);
  text("What changes compared with always ocean?", 64, 915, 30, ink, 700);
  const changeColumns = [64, 790, 1110, 1440];
  ["Policy / your decisions", "Cost change", "Emissions change", "On-time change"].forEach((header, index) => {
    text(header, changeColumns[index], 960, 23, ink, 700);
  });
  points.forEach((point, index) => {
    const y = 1000 + index * 38;
    text(`${point.id}  ${point.label}`, changeColumns[0], y, 23, point.color, 700);
    differences(point.value, points[0].value).forEach((value, column) => text(value, changeColumns[column + 1], y, 23));
  });
  text("Changes use the same events. + cost / emissions means more; + pp means better service.", 64, 1190, 22, muted);

  record.attempts.forEach((attempt, index) => {
    const y = 1240 + index * 310;
    text(`${attemptLabels[attempt.label]}   ${attempt.runCode}`, 64, y, 29, ink, 700);
    const columns = [64, 180, 535, 800, 1060, 1350, 1570];
    ctx.fillStyle = "#edf3f5";
    ctx.fillRect(54, y + 16, 1692, 48);
    ["Round", "Shipping plan", "Arrivals O / A", "Cost", "kg CO2e", "On time", "Deadline"].forEach((header, column) => {
      text(header, columns[column], y + 49, 23, ink, 700);
    });
    attempt.rounds.forEach((row, index) => {
      const rowY = y + 102 + index * 49;
      const { arrivals } = row.result;
      const cells = [String(row.round), names[row.choice], `${arrivals.ocean}d / ${arrivals.air}d`, money(row.result.totalCost),
        number(row.result.emissions), `${number(row.result.onTimePct)}%`, `Day ${row.information.deadline}`];
      cells.forEach((value, column) => text(value, columns[column], rowY, 24));
      line(54, rowY + 14, 1746);
    });
    const { totals } = attempt;
    text(`Total ${money(totals.totalCost)}   |   ${number(totals.emissions)} kg CO2e   |   ${number(totals.onTimePct)}% on time`, 64, y + 270, 26, ink, 700);
  });

  text("Hypothetical freight model. O = ocean; A = air. Both arrivals shown for comparison, including unused modes.", 64, canvas.height - 65, 22, muted);
  const footnote = comparison ? "Replay uses identical events with hindsight; it is not a second blind performance test."
    : "Costs include shipping, holding and late charges. Read the matching work record for decision reasons.";
  text(footnote, 64, canvas.height - 30, 22, muted);
  return canvas;
}
