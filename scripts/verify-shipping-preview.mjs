/** Smoke test only for the packaged, fictional rehearsal on this machine. */
import { strict as assert } from "node:assert";
import { createRequire } from "node:module";
import { resolve } from "node:path";
const {chromium} = createRequire(resolve(process.env.BRUCE_BROWSER_NODE_MODULES,"preview.cjs"))("playwright");
const folder=process.env.BRUCE_BROWSER_EVIDENCE_DIR;
const baseURL="http://127.0.0.1:36215";
const lab="/courses/shipping-rehearsal-om667/sustainable-shipping-lab";
const browser=await chromium.launch({executablePath:process.env.BRUCE_BROWSER_EXECUTABLE ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true});
const grab=async (page, name)=>{
  await page.screenshot({path:resolve(folder,"demo-"+name+".png"),fullPage:true});
};
async function visit(role) {
  const page=await browser.newPage({baseURL,viewport:{width:1280,height:850}});
  page.setDefaultTimeout(10000);
  const path=lab+(role==="instructor"?"/instructor":"");
  await page.goto(path);
  await page.waitForURL(url=>url.origin===baseURL && url.pathname==="/login");
  await page.getByLabel("Email",{exact:true}).fill(role+"@example.test");
  await page.getByLabel("Password",{exact:true}).fill("bruce-shipping-test-only");
  await page.getByRole("button",{name:"Log in",exact:true}).click();
  await page.waitForURL(baseURL+path);
  return page;
}
try {
  const owner=await visit("instructor");
  await owner.getByText("Showing 8 of 8 enrolled.").waitFor();
  assert.equal(await owner.getByRole("row",{name:/Complete.*S-FACE/}).count(),5);
  await grab(owner,"roster");
  await owner.getByRole("link",{name:/S-FACE0000-F/}).click();
  await owner.getByRole("heading",{name:"Saved first-run evidence"}).waitFor();
  const evidence=owner.getByRole("region",{name:"Saved first-run evidence"});
  await evidence.screenshot({path:resolve(folder,"demo-lookup.png")});
  assert.match(await evidence.innerText(),/6,570.00/);
  await owner.getByRole("link",{name:"Class insights"}).click();
  await owner.getByText(/5 completed first runs/).waitFor();
  await grab(owner,"insights");
  await owner.goto("/courses/shipping-rehearsal-om667");
  await owner.getByRole("link",{name:"Manage Shipping Lab"}).waitFor();
  await grab(owner,"course");
  const student=await visit("student");
  await student.getByRole("button",{name:"Start first run"}).waitFor();
  await grab(student,"start");
  console.log("PASS · seeded preview / both sign-ins / 8 enrolled / 5 complete / first-run lookup / cost reversal / private insights / fresh student");
} finally { await browser.close(); }
