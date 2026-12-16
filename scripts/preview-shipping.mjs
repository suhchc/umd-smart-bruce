/** Interactive local rehearsal. Only invoked by rehearse-shipping-local.mjs. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { Client } from "pg";
import { setTimeout as wait } from "node:timers/promises";

const fixture = JSON.parse(process.env.BRUCE_REHEARSAL_FIXTURE ?? "null");
assert(fixture && fixture.sectionId === "shipping-rehearsal-om667" &&
  new URL(fixture.databaseUrl).hostname === "127.0.0.1" &&
  process.env.DATABASE_URL === fixture.databaseUrl && process.env.DIRECT_URL === fixture.databaseUrl &&
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY === "bruce-shipping-rehearsal-only" &&
  fixture.authUrl === `http://127.0.0.1:${process.env.BRUCE_REHEARSAL_AUTH_PORT}`,
"Use the isolated local rehearsal launcher.");

const db = new Client({ connectionString: fixture.databaseUrl });
await db.connect();
try {
  const course = fixture.sectionId;
  await db.query('INSERT INTO "ShippingLab" ("courseId","updatedAt") VALUES ($1, NOW())', [course]);
  const reasons = {
    ocean: "I accept the transit risk to limit freight emissions and avoid the air premium.",
    split: "I will protect half the order while limiting the additional emissions.",
    air: "I accept higher emissions to protect the delivery date and limit late charges.",
  };
  const examples = [
    ["Sam Rivera", "21C2D192", ["ocean","split","air"]],
    ["Jordan Lee", "12345678", ["ocean","ocean","ocean"]],
    ["Taylor Reed", "6D15D870", ["ocean","ocean","ocean"]],
    ["Alex Kim", "00000004", ["ocean","air","split"]],
    ["Casey Morgan", "00000020", ["ocean","split","split"]],
    ["Riley Chen", "00CAFE00", ["ocean","ocean"]],
  ];
  for (const [i, [name, scenario, choices]] of examples.entries()) {
    const id = "demo-" + i;
    await db.query('INSERT INTO "Profile" ("id","name","email","role") VALUES ($1,$2,$3,\'STUDENT\')',
      [id, name, id + "@example.test"]);
    await db.query('INSERT INTO "Enrollment" ("id","courseId","userId") VALUES ($1,$2,$3)', ["enrolled-"+id, course, id]);
    const time = Date.now() - (i+1)*1800000;
    const decisions = choices.map((choice, r) => ({
      choice, reason: r === 0 ? "Ocean meets the deadline at the lowest cost and emissions." : reasons[choice],
      committedAt: new Date(time + r*180000).toISOString(),
      revealedAt: r === 0 || choices.length === 3 ? new Date(time + r*180000+10000).toISOString() : undefined,
    }));
    const state = { mode:"first-run", first:{decisions}, replay:null, practice:null };
    await db.query(`INSERT INTO "ShippingLabRun"
      ("courseId","userId","displayName","modelVersion","sessionCode","scenarioCode","state","revision","completedAt","updatedAt")
      VALUES ($1,$2,$3,'1.1.0',$4,$5,$6::jsonb,$7,$8,NOW())`,
      [course,id,name,"S-FACE000"+i,scenario,JSON.stringify(state),choices.length===3 ? 6 : 3,
        choices.length===3 ? decisions[2].revealedAt : null]);
  }
} finally { await db.end(); }

const origin = "http://127.0.0.1:" + fixture.appPort;
const url = origin + "/courses/" + fixture.sectionId + "/sustainable-shipping-lab";
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1",
  "--port", String(fixture.appPort)], { stdio:"inherit", windowsHide:true });
const finished = new Promise(resolve => next.on("exit", (code) => resolve(code)));
for (const signal of ["SIGINT","SIGTERM"]) process.once(signal, () => next.kill());
try {
  for (let attempt = 0; ; ++attempt) {
    assert(next.exitCode === null && attempt < 60, "The rehearsal did not start. Check both local ports.");
    if (await fetch(origin + "/login", {signal:AbortSignal.timeout(1500)}).then(r=>r.ok,()=>false)) break;
    await wait(500);
  }
  console.log("\nOM 667  |  LOCAL REHEARSAL READY\n");
  console.log("Instructor   " + url + "/instructor   instructor@example.test");
  console.log("Student      " + url + "   student@example.test");
  console.log("Fictional account password   " + fixture.password);
  console.log("Use separate browser profiles. Keep this window open. Ctrl+C ends this temporary rehearsal.");
  const result = await finished;
  if (result) process.exitCode = result;
} finally { if (next.exitCode === null) next.kill(); }
