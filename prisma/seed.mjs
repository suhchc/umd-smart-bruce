import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const topics = [
  {
    slug: "decision-sciences",
    name: "Decision Sciences",
    description:
      "Course announcements, readings, and resources for Decision Sciences.",
  },
  {
    slug: "supply-chain-management",
    name: "Supply Chain Management",
    description:
      "Course announcements, readings, and resources for Supply Chain Management.",
  },
];

for (const topic of topics) {
  await prisma.topic.upsert({
    where: { slug: topic.slug },
    update: { name: topic.name, description: topic.description },
    create: topic,
  });
  console.log(`Seeded topic: ${topic.slug}`);
}

const scm = await prisma.topic.findUniqueOrThrow({
  where: { slug: "supply-chain-management" },
});

const forecastReorder = {
  name: "Forecast and Reorder",
  description: "Compare two reorder points after supplier lead time increases. Play both policies and use your report for the OM 521 Canvas quiz.",
  topicId: scm.id,
  category: "SINGLE_PLAYER",
};
await prisma.game.upsert({
  where: { slug: "forecast-and-reorder" },
  update: forecastReorder,
  create: { slug: "forecast-and-reorder", ...forecastReorder },
});
console.log("Seeded game: forecast-and-reorder");

await prisma.game.upsert({
  where: { slug: "beer-game" },
  update: {
    name: "Beer Game",
    description:
      "The classic MIT supply-chain simulation: 4 roles, weekly orders under shipment delay, and the bullwhip effect.",
    topicId: scm.id,
    category: "MULTI_PLAYER",
  },
  create: {
    slug: "beer-game",
    name: "Beer Game",
    description:
      "The classic MIT supply-chain simulation: 4 roles, weekly orders under shipment delay, and the bullwhip effect.",
    topicId: scm.id,
    category: "MULTI_PLAYER",
  },
});
console.log("Seeded game: beer-game");

await prisma.game.upsert({
  where: { slug: "negotiation-game" },
  update: {
    name: "Sourcing Negotiation",
    description:
      "An adaptation of a classroom sourcing exercise: fixed retailer/wholesaler pairs negotiate a supply contract — price and a monthly delivery schedule — over a few rounds, then compare their combined profit to what a single, vertically-integrated firm could have made.",
    topicId: scm.id,
    category: "MULTI_PLAYER",
  },
  create: {
    slug: "negotiation-game",
    name: "Sourcing Negotiation",
    description:
      "An adaptation of a classroom sourcing exercise: fixed retailer/wholesaler pairs negotiate a supply contract — price and a monthly delivery schedule — over a few rounds, then compare their combined profit to what a single, vertically-integrated firm could have made.",
    topicId: scm.id,
    category: "MULTI_PLAYER",
  },
});
console.log("Seeded game: negotiation-game");

const decisionSciences = await prisma.topic.findUniqueOrThrow({
  where: { slug: "decision-sciences" },
});

await prisma.game.upsert({
  where: { slug: "newsvendor" },
  update: {
    name: "Newsvendor Game",
    description:
      "The classic single-period inventory decision under demand uncertainty: order too little and miss sales, order too much and eat the leftovers.",
    topicId: decisionSciences.id,
    category: "MULTI_PLAYER",
  },
  create: {
    slug: "newsvendor",
    name: "Newsvendor Game",
    description:
      "The classic single-period inventory decision under demand uncertainty: order too little and miss sales, order too much and eat the leftovers.",
    topicId: decisionSciences.id,
    category: "MULTI_PLAYER",
  },
});
console.log("Seeded game: newsvendor");

await prisma.game.upsert({
  where: { slug: "forecasting" },
  update: {
    name: "Forecasting Practice",
    description:
      "Single-player practice: compute a forecast by hand using standard methods (moving averages, exponential smoothing, trend regression), then check your work.",
    topicId: decisionSciences.id,
    category: "SINGLE_PLAYER",
  },
  create: {
    slug: "forecasting",
    name: "Forecasting Practice",
    description:
      "Single-player practice: compute a forecast by hand using standard methods (moving averages, exponential smoothing, trend regression), then check your work.",
    topicId: decisionSciences.id,
    category: "SINGLE_PLAYER",
  },
});
console.log("Seeded game: forecasting");

await prisma.game.upsert({
  where: { slug: "newsvendor-solo" },
  update: {
    name: "Newsvendor Practice",
    description:
      "Single-player: decide how much to order before demand is known, across a few different scenarios, and track your average profit over time.",
    topicId: decisionSciences.id,
    category: "SINGLE_PLAYER",
  },
  create: {
    slug: "newsvendor-solo",
    name: "Newsvendor Practice",
    description:
      "Single-player: decide how much to order before demand is known, across a few different scenarios, and track your average profit over time.",
    topicId: decisionSciences.id,
    category: "SINGLE_PLAYER",
  },
});
console.log("Seeded game: newsvendor-solo");

await prisma.game.upsert({
  where: { slug: "fish-banks" },
  update: {
    name: "Fish Banks",
    description:
      "MIT's classic fishery simulation: teams run competing fishing companies drawing from two shared, regenerating fish stocks. Fish it too hard and the stock collapses for everyone — the tragedy of the commons in action.",
    topicId: decisionSciences.id,
    category: "MULTI_PLAYER",
  },
  create: {
    slug: "fish-banks",
    name: "Fish Banks",
    description:
      "MIT's classic fishery simulation: teams run competing fishing companies drawing from two shared, regenerating fish stocks. Fish it too hard and the stock collapses for everyone — the tragedy of the commons in action.",
    topicId: decisionSciences.id,
    category: "MULTI_PLAYER",
  },
});
console.log("Seeded game: fish-banks");

await prisma.game.upsert({
  where: { slug: "fish-banks-solo" },
  update: {
    name: "Fish Banks (Solo vs. AI)",
    description:
      "MIT's classic fishery simulation in single-player mode: run your own fishing company against three AI-controlled competitors, all drawing from the same shared stock.",
    topicId: decisionSciences.id,
    category: "SINGLE_PLAYER",
  },
  create: {
    slug: "fish-banks-solo",
    name: "Fish Banks (Solo vs. AI)",
    description:
      "MIT's classic fishery simulation in single-player mode: run your own fishing company against three AI-controlled competitors, all drawing from the same shared stock.",
    topicId: decisionSciences.id,
    category: "SINGLE_PLAYER",
  },
});
console.log("Seeded game: fish-banks-solo");

await prisma.game.upsert({
  where: { slug: "dice-simulator" },
  update: {
    name: "Dice Simulator",
    description:
      "Roll one, two, or three dice — once or thousands of times — and watch the distribution of sums converge, a hands-on look at the law of large numbers.",
    topicId: decisionSciences.id,
    category: "SIMULATION",
  },
  create: {
    slug: "dice-simulator",
    name: "Dice Simulator",
    description:
      "Roll one, two, or three dice — once or thousands of times — and watch the distribution of sums converge, a hands-on look at the law of large numbers.",
    topicId: decisionSciences.id,
    category: "SIMULATION",
  },
});
console.log("Seeded game: dice-simulator");

await prisma.game.upsert({
  where: { slug: "random-babies" },
  update: {
    name: "Random Babies",
    description:
      "A classic matching-problem simulation: babies are randomly returned to mothers, and you watch the distribution of correct matches — the average is always 1, no matter how many babies.",
    topicId: decisionSciences.id,
    category: "SIMULATION",
  },
  create: {
    slug: "random-babies",
    name: "Random Babies",
    description:
      "A classic matching-problem simulation: babies are randomly returned to mothers, and you watch the distribution of correct matches — the average is always 1, no matter how many babies.",
    topicId: decisionSciences.id,
    category: "SIMULATION",
  },
});
console.log("Seeded game: random-babies");

await prisma.game.upsert({
  where: { slug: "prisoners-dilemma" },
  update: {
    name: "Prisoner's Dilemma + Loners",
    description:
      "The classic dilemma with a third option: abstain for a safe, modest payoff. Play a match against a scripted AI opponent, or watch a whole population of cooperators, defectors, and abstainers evolve on a grid.",
    topicId: decisionSciences.id,
    category: "SIMULATION",
  },
  create: {
    slug: "prisoners-dilemma",
    name: "Prisoner's Dilemma + Loners",
    description:
      "The classic dilemma with a third option: abstain for a safe, modest payoff. Play a match against a scripted AI opponent, or watch a whole population of cooperators, defectors, and abstainers evolve on a grid.",
    topicId: decisionSciences.id,
    category: "SIMULATION",
  },
});
console.log("Seeded game: prisoners-dilemma");

await prisma.game.upsert({
  where: { slug: "optimal-stopping" },
  update: {
    name: "Optimal Stopping Simulator",
    description:
      "Roll dice (or draw from a Normal distribution) up to N times, choosing after each roll whether to keep it or reroll. Compare the optimal keep-threshold rule, found by backward induction, against thresholds you set yourself.",
    topicId: decisionSciences.id,
    category: "SIMULATION",
  },
  create: {
    slug: "optimal-stopping",
    name: "Optimal Stopping Simulator",
    description:
      "Roll dice (or draw from a Normal distribution) up to N times, choosing after each roll whether to keep it or reroll. Compare the optimal keep-threshold rule, found by backward induction, against thresholds you set yourself.",
    topicId: decisionSciences.id,
    category: "SIMULATION",
  },
});
console.log("Seeded game: optimal-stopping");

await prisma.$disconnect();
