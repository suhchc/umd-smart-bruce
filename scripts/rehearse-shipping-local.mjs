/** Disposable loopback PostgreSQL and Supabase Auth fixtures for browser rehearsal. */
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const modulesPath = process.env.BRUCE_REHEARSAL_NODE_MODULES;
if (!modulesPath) throw new Error("Set BRUCE_REHEARSAL_NODE_MODULES to your installed PGlite/Prisma node_modules directory.");
const fixturesRequire = createRequire(resolve(modulesPath, "fixture.cjs"));
const { PGlite } = fixturesRequire("@electric-sql/pglite");
const { vector } = fixturesRequire("@electric-sql/pglite/vector");
const { PGLiteSocketServer } = fixturesRequire("@electric-sql/pglite-socket");
const root = fileURLToPath(new URL("../", import.meta.url));
const nodeArgs = process.argv.slice(2);
const seed = nodeArgs[0] === "--seed";
if (seed) nodeArgs.shift();
if (nodeArgs.length && (nodeArgs[0] !== "--run" || nodeArgs.length < 2)) {
  throw new Error("Usage: node scripts/rehearse-shipping-local.mjs [--seed] [--run <node-script> [...args]]");
}
const appPort = Number(process.env.BRUCE_REHEARSAL_APP_PORT ?? 3307);
if (!Number.isInteger(appPort) || appPort < 1024 || appPort > 65535) throw new Error("Use a valid loopback application port.");
const host = "127.0.0.1";
const authPort = Number(process.env.BRUCE_REHEARSAL_AUTH_PORT ?? 55474);
if (!Number.isInteger(authPort) || authPort < 1024 || authPort > 65535) throw new Error("Use a valid loopback authentication port.");
const password = "bruce-shipping-test-only";
const authUrl = `http://${host}:${authPort}`;
const anonKey = "bruce-shipping-rehearsal-only";
const appEnv = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: authUrl,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey,
  SUPABASE_SERVICE_ROLE_KEY: anonKey,
};
const studentId = "043bb09d-55ec-4827-9110-58ac5b660001";
const unnamedId = "043bb09d-55ec-4827-9110-58ac5b660002";
const ownerId = "043bb09d-55ec-4827-9110-58ac5b660003";
const otherInstructorId = "043bb09d-55ec-4827-9110-58ac5b660004";
const outsiderId = "043bb09d-55ec-4827-9110-58ac5b660005";
const sectionId = "shipping-rehearsal-om667";
const otherSectionId = "shipping-rehearsal-other";
const users = [
  [studentId, "student@example.test", "Shipping Student", "STUDENT"],
  [unnamedId, "unnamed@example.test", null, "STUDENT"],
  [ownerId, "instructor@example.test", "Shipping Instructor", "INSTRUCTOR"],
  [otherInstructorId, "other-instructor@example.test", "Other Instructor", "INSTRUCTOR"],
  [outsiderId, "outsider@example.test", "Unenrolled Student", "STUDENT"],
];

const db = await PGlite.create({ extensions: { vector } });
const schema = execFileSync(process.execPath, [
  fixturesRequire.resolve("prisma/build/index.js"), "migrate", "diff", "--from-empty",
  "--to-schema", "prisma/schema.prisma", "--script",
], {
  cwd: root,
  encoding: "utf8",
  env: { ...appEnv, DATABASE_URL: "", DIRECT_URL: "", NODE_PATH: modulesPath },
});
await db.exec(schema);
const migration = readFileSync(resolve(root, "prisma/sql/sustainable-shipping-lab.sql"), "utf8");
await db.exec(migration);
await db.exec(migration);
assert.equal((await db.query('SELECT count(*)::int AS count FROM "ShippingLab"')).rows[0].count, 0);
console.log("Applied the Shipping Lab migration twice in an isolated database.");
for (const [id, email, name, role] of users) {
  await db.query('INSERT INTO "Profile" ("id", "email", "name", "role") VALUES ($1, $2, $3, $4)', [id, email, name, role]);
}
await db.exec(`
  INSERT INTO "Topic" ("id", "slug", "name")
  VALUES ('shipping-test-topic', 'supply-chain-management', 'Supply Chain Management');
`);
for (const [id, name, instructorId, joinCode] of [
  [sectionId, "OM 667 Shipping Rehearsal", ownerId, "OM667Q"],
  [otherSectionId, "Other Shipping Rehearsal", otherInstructorId, "OM667X"],
]) {
  await db.query(`INSERT INTO "Course" ("id", "name", "term", "topicId", "instructorId", "joinCode")
    VALUES ($1, $2, 'QA Only', 'shipping-test-topic', $3, $4)`, [id, name, instructorId, joinCode]);
}
for (const userId of [studentId, unnamedId]) {
  await db.query('INSERT INTO "Enrollment" ("id", "courseId", "userId") VALUES ($1, $2, $3)', [
    `enrollment-${userId}`, sectionId, userId,
  ]);
}
await db.query('INSERT INTO "Enrollment" ("id", "courseId", "userId") VALUES ($1, $2, $3)', [
  "enrollment-second-section", otherSectionId, studentId,
]);

const dbServer = new PGLiteSocketServer({ db, host, port: 0, maxConnections: 16 });
await Promise.race([dbServer.start(), new Promise((_, reject) => {
  dbServer.addEventListener("error", (event) => reject(event.detail ?? new Error("Could not start the loopback database.")), { once: true });
})]);
const databaseUrl = `postgresql://postgres:rehearsal@${dbServer.getServerConn()}/postgres`;
appEnv.DATABASE_URL = databaseUrl;
appEnv.DIRECT_URL = databaseUrl;
console.log("Started the loopback database.");

const signingKey = randomBytes(32);
const tokens = new Map();
const appOrigins = new Set([`http://${host}:${appPort}`, `http://localhost:${appPort}`]);
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
function account([id, email, name]) {
  return {
    id, email, aud: "authenticated", role: "authenticated", created_at: "2026-12-07T00:00:00Z",
    app_metadata: { provider: "email", providers: ["email"] }, user_metadata: name ? { name } : {},
  };
}

function session(user) {
  const expiresIn = 3600;
  const issuedAt = Math.floor(Date.now() / 1000);
  const nonce = randomBytes(16).toString("hex");
  const unsigned = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: user.id, aud: "authenticated", role: "authenticated", email: user.email,
    iss: `${authUrl}/auth/v1`, iat: issuedAt, exp: issuedAt + expiresIn, jti: nonce,
  })}`;
  const access = `${unsigned}.${createHmac("sha256", signingKey).update(unsigned).digest("base64url")}`;
  tokens.set(access, user);
  return { user, token_type: "bearer", access_token: access, expires_in: expiresIn, expires_at: issuedAt + expiresIn };
}

const authServer = createServer(async (req, res) => {
  if (req.headers.origin && !appOrigins.has(req.headers.origin)) {
    res.writeHead(403).end();
    return;
  }
  if (req.headers.origin) res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
  res.setHeader("Access-Control-Allow-Headers", "authorization, apikey, content-type, x-client-info, x-supabase-api-version");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  const send = (status, value) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(value));
  const url = new URL(req.url ?? "/", authUrl);
  if (req.method === "OPTIONS") return res.writeHead(204).end();
  const bearer = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (req.method === "GET" && url.pathname === "/auth/v1/user") {
    const user = tokens.get(bearer);
    return user ? send(200, user) : send(401, { code: "bad_jwt", message: "Invalid test session" });
  }
  if (req.method === "POST" && url.pathname === "/auth/v1/logout") {
    tokens.delete(bearer);
    return res.writeHead(204).end();
  }
  if (req.method === "POST" && url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "password") {
    try {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 4096) return send(413, { message: "Request too large" });
      }
      const input = JSON.parse(body);
      const match = users.find(([, email]) => email === input.email);
      if (!match || input.password !== password) return send(400, { code: "invalid_credentials", message: "Invalid test credentials" });
      return send(200, { ...session(account(match)), refresh_token: `fixture-${randomBytes(16).toString("hex")}` });
    } catch {
      return send(400, { message: "Invalid test login request" });
    }
  }
  return send(404, { message: "Unsupported test Auth request" });
});
await new Promise((ready, reject) => {
  authServer.once("error", reject);
  authServer.listen(authPort, host, ready);
});
console.log("Started the loopback authentication fixture.");

const metadata = {
  databaseUrl, authUrl, anonKey, appPort, password, sectionId, otherSectionId,
  accounts: users.map(([, email, name, role]) => ({ email, name, role })),
};

let closing;
async function close() {
  closing ??= (async () => {
    authServer.closeAllConnections();
    await new Promise((done) => authServer.close(done));
    await dbServer.stop();
    await db.close();
  })();
  return closing;
}
process.once("SIGINT", close);
process.once("SIGTERM", close);

function invokeNode(args) {
  return new Promise((done, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: root, env: { ...appEnv, BRUCE_REHEARSAL_FIXTURE: JSON.stringify(metadata) }, stdio: "inherit",
    });
    child.once("error", reject);
    child.once("exit", (status, signal) => status === 0 ? done() : reject(new Error(`Rehearsal child exited with ${status ?? signal}.`)));
  });
}

try {
  const { createClient } = fixturesRequire("@supabase/supabase-js");
  const auth = createClient(authUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const signedIn = await auth.auth.signInWithPassword({ email: users[0][1], password });
  assert.equal(signedIn.error, null);
  const accountRead = await auth.auth.getUser();
  assert.equal(accountRead.data.user?.id, studentId);
  assert.equal(accountRead.error, null);
  const { Client } = fixturesRequire("pg");
  const wire = new Client({ connectionString: databaseUrl, connectionTimeoutMillis: 5000 });
  await wire.connect();
  try {
    assert.equal((await wire.query('SELECT count(*)::int AS count FROM "Enrollment"')).rows[0].count, 3);
  } finally { await wire.end(); }
  if (seed) await invokeNode(["prisma/seed.mjs"]);
  if (seed) {
    const entry = await db.query('SELECT "category" FROM "Game" WHERE "slug" = $1', ["sustainable-shipping-lab"]);
    assert.equal(entry.rows[0]?.category, "SINGLE_PLAYER");
  }
  console.log("Rehearsal ready on the local computer.");
  if (nodeArgs.length) await invokeNode(nodeArgs.slice(1));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  if (nodeArgs.length || process.exitCode) await close();
}
