/** Run against the disposable Bruce Shipping Lab fixture, never a live course. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const lab = "/courses/shipping-rehearsal-om667/sustainable-shipping-lab";
const instructor = `${lab}/instructor`;
const otherLab = "/courses/shipping-rehearsal-other/sustainable-shipping-lab";
const password = "bruce-shipping-test-only";

export async function verifyShippingBrowser() {
  const modules = process.env.BRUCE_BROWSER_NODE_MODULES;
  if (!modules) throw new Error("Set BRUCE_BROWSER_NODE_MODULES to a directory with installed Playwright.");
  const { chromium } = createRequire(resolve(modules, "browser.cjs"))("playwright");
  const port = Number(process.env.BRUCE_REHEARSAL_APP_PORT ?? 3307);
  assert(Number.isInteger(port) && port >= 1024 && port <= 65535);
  const baseURL = `http://127.0.0.1:${port}`;
  const executablePath = process.env.BRUCE_BROWSER_EXECUTABLE ?? (process.platform === "win32"
    ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : undefined);
  assert(process.env.BRUCE_REHEARSAL_FIXTURE, "Start this test with rehearse-shipping-local.mjs.");
  const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    stdio: "inherit", windowsHide: true,
  });
  const scratch = process.env.BRUCE_BROWSER_EVIDENCE_DIR;
  let browser;

  try {
    for (let attempt = 0; ; attempt++) {
      assert(next.exitCode === null && attempt < 70, "The production build did not start on loopback.");
      const ready = await fetch(`${baseURL}/login`, { signal: AbortSignal.timeout(2000) }).then((result) => result.ok, () => false);
      if (ready) break;
      await delay(500);
    }
    browser = await chromium.launch({ executablePath, headless: true });
    return await exerciseBrowser(browser, baseURL, scratch);
  } finally {
    await browser?.close();
    next.kill();
  }
}

async function exerciseBrowser(browser, baseURL, scratch) {
  async function signIn(email) {
    const context = await browser.newContext({ baseURL, acceptDownloads: true });
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.waitForURL(`${baseURL}/`);
    return page;
  }

  const button = (page, name) => page.getByRole("button", { name, exact: true });
  const heading = (page, name) => page.getByRole("heading", { name, exact: true });

  async function commit(page, choice, reason) {
    const radio = page.getByRole("radio", { name: choice });
    await radio.focus();
    await radio.press("Space");
    assert(await radio.isChecked());
    await page.getByRole("textbox", { name: "Why does this plan fit the conditions?" }).fill(reason);
    await button(page, "Commit shipping plan").press("Enter");
    await button(page, "Reveal outcome").waitFor({ state: "visible" });
    assert(await page.getByText(reason, { exact: true }).isVisible());
  }

  async function reveal(page, round) {
    await button(page, "Reveal outcome").press("Enter");
    if (round < 3) {
      await heading(page, `Round ${round} outcome`).waitFor({ state: "visible" });
      await button(page, "Next round").press("Enter");
    } else {
      await heading(page, /^(First run|Same-delay replay|Practice run) complete$/).waitFor({ state: "visible" });
    }
  }

  const samples = [
    ["All ocean", "Ocean meets the initial deadline with lower cost and freight emissions."],
    [/50\/50 ocean/, "The split gives up cost and emissions for a higher expected on-time share."],
    ["All air", "A tighter deadline raises the value of a higher expected on-time share."],
  ];

  async function complete(page, choices = samples) {
    for (const [i, [choice, reason]] of choices.entries()) {
      await commit(page, choice, reason);
      await reveal(page, i + 1);
    }
  }

  async function download(page, label) {
    const [result] = await Promise.all([page.waitForEvent("download"), button(page, label).click()]);
    const path = await result.path();
    assert(path);
    return readFile(path);
  }

    const owner = await signIn("instructor@example.test");
    const course = "/courses/shipping-rehearsal-om667";
    await owner.goto(course);
    for (let visit = 0; visit < 8; visit++) {
      await owner.getByRole("link", { name: "Manage Shipping Lab", exact: true }).click();
      await heading(owner, "Manage Shipping Lab").waitFor({ state: "visible" });
      await owner.getByRole("link", { name: "OM 667 Shipping Rehearsal", exact: true }).click();
      await heading(owner, "OM 667 Shipping Rehearsal").waitFor({ state: "visible" });
    }
    await owner.getByRole("link", { name: "Manage Shipping Lab", exact: true }).click();
    await heading(owner, "Manage Shipping Lab").waitFor({ state: "visible" });
    await button(owner, "Enable lab").click();
    await button(owner, "Pause lab").waitFor({ state: "visible" });

    const anonymous = await browser.newPage({ baseURL });
    await anonymous.goto(lab);
    await anonymous.waitForURL(`${baseURL}/login`);
    await anonymous.close();

    const outsider = await signIn("outsider@example.test");
    await outsider.goto(lab);
    await outsider.getByText("This page could not be found.", { exact: false }).waitFor({ state: "visible" });
    const other = await signIn("other-instructor@example.test");
    await other.goto(instructor);
    await other.getByText("This page could not be found.", { exact: false }).waitFor({ state: "visible" });
    await other.goto(`${otherLab}/instructor`);
    await button(other, "Enable lab").click();
    await button(other, "Pause lab").waitFor({ state: "visible" });

    const original = await signIn("student@example.test");
    await original.goto("/games/sustainable-shipping-lab");
    await original.getByRole("link", { name: /OM 667 Shipping Rehearsal/ }).click();
    await original.waitForURL(`${baseURL}${lab}`);
    const competing = await signIn("student@example.test");
    await competing.goto(lab);
    await Promise.all([button(original, "Start first run").press("Enter"), button(competing, "Start first run").click()]);
    await heading(original, "Round 1 · Learn the tradeoff").waitFor({ state: "visible" });
    await heading(competing, "Round 1 · Learn the tradeoff").waitFor({ state: "visible" });

    const note = samples[0][1];
    const otherNote = "Alternative choice from a second browser tab.";
    await original.getByRole("radio", { name: "All ocean" }).check();
    await competing.getByRole("radio", { name: "All air" }).check();
    await original.getByRole("textbox", { name: "Why does this plan fit the conditions?" }).fill(note);
    await competing.getByRole("textbox", { name: "Why does this plan fit the conditions?" }).fill(otherNote);
    await Promise.all([button(original, "Commit shipping plan").press("Enter"), button(competing, "Commit shipping plan").click()]);
    await button(original, "Reveal outcome").waitFor({ state: "visible" });
    await button(competing, "Reveal outcome").waitFor({ state: "visible" });
    const winningNote = await original.getByText(note, { exact: true }).isVisible() ? note : otherNote;
    assert(await competing.getByText(winningNote, { exact: true }).isVisible());

    const student = await signIn("student@example.test");
    const startPage = await student.goto(lab);
    assert(startPage);
    assert.doesNotMatch(await startPage.text(), /\\?"(?:scenarioCode|oceanDelay|airDelay|sessionCode)\\?"\s*:/);
    await button(student, "Reveal outcome").waitFor({ state: "visible" });
    assert(await student.getByText(winningNote, { exact: true }).isVisible());
    assert.equal(await student.getByRole("radio").count(), 0);
    await reveal(student, 1);
    const actionWithLostResponse = (request) => request.method() === "POST" && request.headers()["next-action"] !== undefined;
    let dropped = false;
    let committedResponse;
    await student.route((url) => url.pathname === lab, async (route) => {
      if (!dropped && actionWithLostResponse(route.request())) {
        const response = await route.fetch();
        committedResponse = response.status();
        dropped = true;
        await route.abort();
      } else await route.continue();
    });
    await student.getByRole("radio", { name: samples[1][0] }).check();
    await student.getByRole("textbox", { name: "Why does this plan fit the conditions?" }).fill(samples[1][1]);
    await button(student, "Commit shipping plan").click();
    await student.getByText(/Bruce couldn’t confirm the request/).waitFor({ state: "visible" });
    assert(dropped, "The server received a commit whose response was dropped on purpose.");
    assert.equal(committedResponse, 200);
    await button(student, "Commit shipping plan").click();
    await button(student, "Reveal outcome").waitFor({ state: "visible" });
    assert(await student.getByText(samples[1][1], { exact: true }).isVisible());
    await reveal(student, 2);
    await commit(student, ...samples[2]);
    await reveal(student, 3);

    const evidence = student.getByRole("region", { name: "Save your first-run evidence" });
    const runCode = (await evidence.textContent())?.match(/S-[0-9A-F]{8}-F/)?.[0];
    assert(runCode);
    const text = await download(student, "Download first-run text summary");
    const json = await download(student, "Download first-run JSON");
    const png = await download(student, "Download first-run PNG");
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.match(text.toString("utf8"), /Round 1 evidence[\s\S]+Round 2 evidence[\s\S]+Round 3 evidence/);
    assert.equal(JSON.parse(json).attempts[0].runCode, runCode);
    assert.equal(JSON.parse(json).studentName, "Shipping Student");
    await student.getByText("Show first-run text summary", { exact: true }).press("Enter");
    assert.equal(await student.getByRole("textbox", { name: "Copy the full summary into Appendix A." }).inputValue(), text.toString("utf8"));
    await button(student, "Copy first-run text summary").press("Enter");
    await student.getByText(/First-run summary copied|Copy command to copy the selected/).waitFor({ state: "visible" });

    await owner.goto(instructor);
    await owner.getByLabel("Find a first-run code").fill(runCode);
    await button(owner, "Find record").click();
    await heading(owner, "Saved first-run evidence").waitFor({ state: "visible" });
    assert.equal(await owner.getByRole("region", { name: "Saved first-run evidence" }).locator("pre").textContent(), text.toString("utf8"));
    assert(await owner.getByRole("row", { name: /Shipping Student.*Complete/ }).isVisible());
    await other.goto(`${otherLab}/instructor?code=${runCode}`);
    await other.getByText("No completed first run in this section matches that code.", { exact: true }).waitFor();

    await button(student, "Start comparison replay").click();
    await heading(student, "Round 1 · Learn the tradeoff").waitFor({ state: "visible" });
    await complete(student, [...samples].reverse());
    const replayText = await download(student, "Download comparison text summary");
    assert.match(replayText.toString("utf8"), /The replay uses the same delays as the first run/);
    const checks = [replayText.toString("utf8").includes(`${runCode.slice(0, -1)}R`)];
    assert(checks.every(Boolean));

    await button(student, "Start new practice run").click();
    await heading(student, "Round 1 · Learn the tradeoff").waitFor({ state: "visible" });
    await complete(student);
    const practiceText = await download(student, "Download latest practice text summary");
    const practiceCode = practiceText.toString("utf8").match(/S-[0-9A-F]{8}-P/)?.[0];
    assert(practiceCode);
    await button(student, "Start new practice run").click();
    await heading(student, "Round 1 · Learn the tradeoff").waitFor({ state: "visible" });
    await button(student, "Return to first-run evidence").click();
    await button(student, "Resume practice run").click();
    await heading(student, "Round 1 · Learn the tradeoff").waitFor({ state: "visible" });
    await complete(student);
    const laterPractice = await download(student, "Download latest practice text summary");
    assert.match(laterPractice.toString("utf8"), /S-[0-9A-F]{8}-P/);
    assert(!laterPractice.toString("utf8").includes(practiceCode));
    assert.deepEqual(await download(student, "Download first-run text summary"), text);
    assert.deepEqual(await download(student, "Download first-run JSON"), json);
    assert.deepEqual(await download(student, "Download comparison text summary"), replayText);

    await button(owner, "Pause lab").click();
    await button(owner, "Resume lab").waitFor({ state: "visible" });
    assert.deepEqual(await download(student, "Download first-run text summary"), text);
    await student.getByText("Your instructor has paused the lab.", { exact: false }).waitFor({ state: "visible" });
    assert.equal(await button(student, "Start new practice run").count(), 0);
    await button(owner, "Resume lab").click();
    await button(owner, "Pause lab").waitFor({ state: "visible" });
    await button(student, "Check lab status").click();
    await button(student, "Start new practice run").waitFor({ state: "visible" });

    const wrongRole = await student.context().newPage();
    await wrongRole.goto(instructor);
    await wrongRole.getByText("This page could not be found.", { exact: false }).waitFor({ state: "visible" });
    await wrongRole.goto(otherLab);
    await button(wrongRole, "Start first run").waitFor({ state: "visible" });
    const unnamed = await signIn("unnamed@example.test");
    await unnamed.goto(lab);
    await unnamed.getByRole("textbox", { name: "Name you use in Canvas" }).fill("Shipping Test Name");
    await button(unnamed, "Start first run").press("Enter");
    await unnamed.getByText("Shipping Test Name · First run", { exact: true }).waitFor({ state: "visible" });

    if (scratch) {
      await writeFile(resolve(scratch, "first-run.txt"), text);
      await writeFile(resolve(scratch, "first-run.json"), json);
      await writeFile(resolve(scratch, "first-run.png"), png);
      await owner.screenshot({ path: resolve(scratch, "instructor-lookup.png"), fullPage: true });
    }
    const fixture = JSON.parse(process.env.BRUCE_REHEARSAL_FIXTURE);
    const { Client } = createRequire(import.meta.url)("pg");
    const db = new Client({ connectionString: fixture.databaseUrl, connectionTimeoutMillis: 5000 });
    await db.connect();
    try {
      const who = await db.query('SELECT "id" FROM "Profile" WHERE "email" = $1', ["student@example.test"]);
      const userId = who.rows[0].id;
      const stored = await db.query('SELECT "sessionCode", "state", "completedAt" FROM "ShippingLabRun" WHERE "courseId" = $1 AND "userId" = $2', [fixture.sectionId, userId]);
      assert.equal(stored.rowCount, 1);
      assert.equal(stored.rows[0].sessionCode + "-F", runCode);
      assert(stored.rows[0].completedAt);
      assert.equal(stored.rows[0].state.first.decisions.length, 3);
      assert.equal(stored.rows[0].state.first.decisions[0].reason, winningNote);
      assert(stored.rows[0].state.first.decisions.every((item) => item.committedAt <= item.revealedAt));
      await db.query('DELETE FROM "Enrollment" WHERE "courseId" = $1 AND "userId" = $2', [fixture.sectionId, userId]);
    } finally { await db.end(); }
    await button(student, "Download first-run text summary").click();
    await student.getByText(/only to students enrolled in this section/).waitFor();
    assert.equal(await button(student, "Download first-run text summary").count(), 0);
    return { chrome: browser.version(), firstRun: runCode, practiceRun: practiceCode,
      concurrentStartsAndCommits: "passed", droppedCommitResponse: "passed", enrollmentRevocation: "passed" };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(await verifyShippingBrowser()));
}
