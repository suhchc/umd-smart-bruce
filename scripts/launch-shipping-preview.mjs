/** A local-only entry point. Never pass campus or production configuration to the fixture. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../",import.meta.url));
process.chdir(root);
const app = 36215, auth = 56215;
const env = { ...process.env,
  BRUCE_REHEARSAL_NODE_MODULES: process.env.BRUCE_REHEARSAL_NODE_MODULES || resolve(root,"node_modules"),
  BRUCE_REHEARSAL_APP_PORT: String(app), BRUCE_REHEARSAL_AUTH_PORT: String(auth),
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:" + auth,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "bruce-shipping-rehearsal-only",
  NEXT_TELEMETRY_DISABLED: "1", DATABASE_URL: "", DIRECT_URL: "", SUPABASE_SERVICE_ROLE_KEY: "",
};
const requireFixture = createRequire(resolve(env.BRUCE_REHEARSAL_NODE_MODULES, "fixture.cjs"));
for (const name of ["@electric-sql/pglite","@electric-sql/pglite-socket","pg","prisma/build/index.js"]) {
  requireFixture.resolve(name);
}
for (const port of [app,auth]) {
  const probe = createServer();
  await new Promise((ok,fail) => {
    probe.once("error", () => fail(new Error("Port " + port + " is already busy. If you started this rehearsal earlier, use the links in START_HERE.html.")));
    probe.listen(port,"127.0.0.1", () => probe.close(ok));
  });
}
function run(args) {
  const result = spawnSync(process.execPath,args,{stdio:"inherit",env,cwd:root});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
const stamp = ".next/shipping-preview-id";
if (!existsSync(stamp) || !existsSync(".next/BUILD_ID") ||
  readFileSync(stamp,"utf8") !== readFileSync(".next/BUILD_ID","utf8") || process.argv.includes("--build")) {
  console.log("Preparing the local Shipping Lab. The first build can take several minutes.");
  run(["node_modules/next/dist/bin/next","build"]);
  writeFileSync(stamp,readFileSync(".next/BUILD_ID","utf8"));
}
run(["scripts/rehearse-shipping-local.mjs","--seed","--run","scripts/preview-shipping.mjs"]);
