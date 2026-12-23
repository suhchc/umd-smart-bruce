/** Run against the disposable Bruce Shipping Lab fixture, never a live course. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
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
  const browserErrors = [];
  async function capture(page, name) {
    if (!scratch) return;
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: resolve(scratch, name + ".png"), fullPage: true });
  }
  async function narrow(page, name) {
    await page.setViewportSize({width: 390, height: 844});
    await page.evaluate(() => document.fonts.ready);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    if (width > 391) {
      console.log(name, width, await page.evaluate(() => Array.from(document.querySelectorAll("*"))
        .filter(el => el.getBoundingClientRect().right > innerWidth + 1 && !el.closest(".overflow-x-auto"))
        .slice(0,10).map(el => [el.tagName,el.className,Math.round(el.getBoundingClientRect().right)])));
      browserErrors.push(name + " is wider than the viewport");
    }
    await capture(page, name);
    await page.setViewportSize({width: 1280, height: 840});
  }
  async function signIn(email, destination = "/") {
    const context = await browser.newContext({ baseURL, acceptDownloads: true });
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    page.on("pageerror", e => browserErrors.push(e.message));
    await page.goto(destination === "/" ? "/login" : destination);
    await page.waitForURL(url => url.pathname === "/login");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.waitForURL(`${baseURL}${destination}`);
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

  let initial = true;
  async function reveal(page, round) {
    await button(page, "Reveal outcome").press("Enter");
    await heading(page, `Round ${round} outcome`).waitFor({ state: "visible" });
    const options = page.getByLabel("Alternative plan", {exact:true});
    assert.equal(await options.locator("option").count(), 2);
    assert(await page.getByRole("region",{name:"Reflection question"}).isVisible());
    const previous = await options.inputValue();
    const deltas = page.getByRole("region",{name:"Plan difference table"});
    const before = await deltas.innerText();
    await options.selectOption({index: (await options.evaluate(el => el.selectedIndex)) === 0 ? 1 : 0});
    assert.notEqual(await deltas.innerText(),before);
    await options.selectOption(previous);
    if (round < 3) {
      await button(page, "Next round").press("Enter");
    } else {
      if (initial) {
        await capture(page, "student-reveal");
        await narrow(page, "student-narrow");
        initial = false;
      }
      await button(page, "Continue to final summary").press("Enter");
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
    if (/first-run|latest practice/.test(label) && !await button(page,label).isVisible()) {
      await page.getByText("Additional downloads",{exact:true}).click();
    }
    const [result] = await Promise.all([page.waitForEvent("download"), button(page, label).click()]);
    const path = await result.path();
    assert(path);
    return readFile(path);
  }

  const owner = await signIn("instructor@example.test", instructor);
  await owner.goto("/games/sustainable-shipping-lab");
  await heading(owner, "Manage my sections").waitFor();
  await capture(owner,"instructor-catalog");
  await owner.getByRole("link",{name:/Manage Shipping Lab for OM 667/}).click();
  await heading(owner,"Manage Shipping Lab").waitFor();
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
  await anonymous.waitForURL(url => url.pathname === "/login" && url.searchParams.get("next") === lab);
  await anonymous.close();

  const outsider = await signIn("outsider@example.test");
  await outsider.goto(lab);
  await outsider.getByText(/This Shipping Lab is unavailable|This page could not be found/).waitFor({ state: "visible" });
  const other = await signIn("other-instructor@example.test");
  await other.goto(instructor);
  await other.getByText(/This Shipping Lab is unavailable|This page could not be found/).waitFor({ state: "visible" });
  await other.goto(`${otherLab}/instructor`);
  await button(other, "Enable lab").click();
  await button(other, "Pause lab").waitFor({ state: "visible" });

  const original = await signIn("student@example.test", lab);
  await button(original,"Start first run").waitFor();
  await original.goto(course);
  await original.getByRole("link",{name:"Start lab",exact:true}).waitFor();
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

  await owner.goto(instructor);
  await owner.getByText("Round 1 committed",{exact:true}).waitFor();
  const student = await signIn("student@example.test");
  await student.goto(course);
  await student.getByRole("link", {name:"Resume lab",exact:true}).waitFor();
  const startPage = await student.goto(lab);
  assert(startPage);
  assert.doesNotMatch(await startPage.text(), /\\?"(?:scenarioCode|oceanDelay|airDelay|sessionCode)\\?"\s*:/);
  await button(student, "Reveal outcome").waitFor({ state: "visible" });
  assert(await student.getByText(winningNote, { exact: true }).isVisible());
  assert.equal(await student.getByRole("radio").count(), 0);
  await reveal(student, 1);
  await capture(student,"student-decision");
  await narrow(student,"decision-narrow");
  await student.getByText("How are the expected results calculated?", {exact:true}).press("Enter");
  const charges = student.getByRole("region",{name:"Expected late charge calculation"});
  assert.match(await charges.innerText(),/2,952.00/);
  await student.getByLabel("Calculate for",{exact:true}).selectOption("split");
  await student.getByText(/82.5%/).first().waitFor();
  await capture(student,"student-calculation");
  await student.getByText("How are the expected results calculated?", {exact:true}).click();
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
  const runCode = await evidence.getByRole("textbox",{name:"First-run code"}).inputValue();
  assert.match(runCode,/^S-[0-9A-F]{8}-F$/);
  await capture(student,"student-summary");
  await narrow(student,"summary-narrow");
  const courseCheck = await student.context().newPage();
  await courseCheck.goto(course);
  await courseCheck.getByRole("link",{name:"Review completed lab",exact:true}).waitFor();
  await courseCheck.close();
  await student.reload();
  await button(student, "Review Round 3 outcome").press("Enter");
  await heading(student,"Round 3 outcome").waitFor();
  await button(student,"Continue to final summary").click();
  await student.context().grantPermissions(["clipboard-read","clipboard-write"]);
  await button(student,"Copy first-run code").click();
  await student.getByText(/First-run code copied/).waitFor();
  assert.equal(await student.evaluate(()=>navigator.clipboard.readText()),runCode);
  const compact = await download(student, "Download Appendix A");
  await button(student,"Copy Appendix A").press("Enter");
  await student.getByText(/Appendix A copied/).waitFor();
  assert.equal((await student.evaluate(()=>navigator.clipboard.readText())).replaceAll("\r\n","\n"),compact.toString());
  await student.context().clearPermissions();
  await student.evaluate(()=>Object.defineProperty(navigator,"clipboard",{value:undefined,configurable:true}));
  await button(student,"Copy Appendix A").click();
  const manual = student.getByRole("textbox",{name:"Appendix A text"});
  await manual.waitFor();
  assert.equal(await manual.inputValue(),compact.toString());
  assert(await manual.evaluate(el=>el.selectionEnd===el.value.length && el.selectionStart===0));
  await student.getByText("Show Appendix A",{exact:true}).click();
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
  await heading(owner,"Student progress").waitFor();
  await owner.context().grantPermissions(["clipboard-read","clipboard-write"]);
  await button(owner, "Copy student link").click();
  await owner.getByText("Copied.", {exact:true}).waitFor();
  assert.equal(await owner.evaluate(() => navigator.clipboard.readText()), baseURL + lab);
  await capture(owner,"instructor-roster");
  await narrow(owner,"instructor-narrow");
  await owner.getByLabel("Search by student name or first-run code").fill("Shipping Student");
  await owner.getByLabel("Completion status").selectOption("completed");
  await button(owner,"Filter roster").click();
  await owner.getByText("Showing 1 of 2 enrolled.",{exact:true}).waitFor();
  await owner.getByLabel("Find a first-run code").fill(runCode);
  await button(owner, "Find record").click();
  await heading(owner, "Saved first-run evidence").waitFor({ state: "visible" });
  assert.equal(await owner.getByRole("region", { name: "Saved first-run evidence" }).locator("pre").last().textContent(), text.toString("utf8"));
  assert.equal(await owner.getByRole("region",{name:"Saved first-run evidence"}).locator("pre").first().textContent(),compact.toString());
  await capture(owner,"instructor-record");
  await narrow(owner,"record-narrow");
  await button(owner,"Copy Appendix A").click();
  await owner.getByText("Copied.", {exact:true}).waitFor();
  assert.equal((await owner.evaluate(()=>navigator.clipboard.readText())).replaceAll("\r\n","\n"),compact.toString());
  await owner.getByRole("link",{name:"Class insights"}).click();
  await owner.getByText(/1 completed first run from students/).waitFor();
  await heading(owner,"Prepare the debrief").waitFor();
  await capture(owner,"instructor-insights");
  await narrow(owner,"insights-narrow");
  await owner.goto(instructor);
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
  await button(student,"Start new practice run").click();
  await button(student,"Cancel").press("Enter");
  assert.deepEqual(await download(student,"Download latest practice text summary"),practiceText);
  await button(student,"Start new practice run").click();
  await button(student,"Replace practice run").click();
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

  assert.deepEqual(await download(student,"Download Appendix A"),compact);
  await owner.goto(instructor+"?view=insights");
  await owner.getByText(/1 completed first run from students/).waitFor();
  await owner.goto(instructor);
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
  await wrongRole.getByText(/This Shipping Lab is unavailable|This page could not be found/).waitFor({ state: "visible" });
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
    await writeFile(resolve(scratch, "appendix-a.txt"), compact);
    if (process.env.BRUCE_DESKTOP_CHECKER) {
      const checker = await browser.newPage();
      await checker.goto(pathToFileURL(process.env.BRUCE_DESKTOP_CHECKER).href);
      await checker.locator("#files").setInputFiles(resolve(scratch,"first-run.json"));
      await checker.locator("tbody tr").filter({hasText:/consistent/i}).first().waitFor({timeout:5000});
      await capture(checker,"desktop-checker");
      await checker.close();
    }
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
  await owner.goto(instructor+"?view=insights");
  await owner.getByText(/Class results will appear/).waitFor();
  await owner.goto(instructor+"?code="+runCode);
  await owner.getByText(/Retained record from a former enrollment/).waitFor();
  assert.deepEqual(browserErrors, []);
  return { directLogin: "passed", compactMatch: "passed", comparison: "passed", clipboardAndFallback: "passed",
    rosterAndInsights: "passed", narrowLayout: "passed", practiceReplace: "passed", chrome: browser.version(), firstRun: runCode, practiceRun: practiceCode,
    concurrentStartsAndCommits: "passed", droppedCommitResponse: "passed", enrollmentRevocation: "passed" };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(await verifyShippingBrowser()));
}
