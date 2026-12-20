// Use only against an isolated instance with development seed accounts and mock connections.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const origin = process.env.TEST_ORIGIN || "http://localhost:3100";
async function journey() {
 if (!process.env.SEED_PASSWORD || process.env.E2E_MOCK_ONLY !== "1") throw Error("Run with an isolated mock database");
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try {
 const page=await browser.newPage({viewport:{width:1330,height:920}});
 page.on("pageerror",error=>console.log(error.message));
 page.setDefaultTimeout(15000);
 const button=name=>page.getByRole("button",{name,exact:true});
 const login=async name=>{
   await page.context().clearCookies();
   await page.goto(origin+"/login");
   await button("EN").click();
   await page.locator('[name=email]').fill(name+"@auezov.edu.kz");
   await page.locator('[name=password]').fill(process.env.SEED_PASSWORD);
   await button("Sign in").click();
   await page.waitForURL(origin+"/dashboard");
   await page.locator(".page h1").waitFor();
 };
 await login("author");
 await page.goto(origin+"/dashboard/create");
 await page.getByLabel("Title",{exact:true}).fill("DEMO – Science day");
 await page.locator("textarea").first().fill("Campus laboratory");
 await button("Instagram").click();
 await button("Telegram").click();
 await button("AI · Run").click();
 await button("Apply").click();
 await button("RU").last().click();
 await page.locator("textarea").first().fill("Лаборатория");
 await page.locator("summary").filter({hasText:"Media"}).first().click();
 const uploaded=page.waitForResponse(r=>r.url().endsWith("/media/assets") && r.request().method()==="POST");
 await page.locator("input[type=file]").first().setInputFiles("public/auezov-university.png");
 assert.equal((await uploaded).status(),201);
 await button("Save · Draft").click();
 await page.waitForURL("**/dashboard/posts/*");
 const post=page.url();
 await button("Submit for review").click();
 await page.locator(".badge").filter({hasText:"In review"}).waitFor();
 for (const role of ["manager","head","smm.admin"]){
  await login(role);
  await page.goto(post);
  const result=page.waitForResponse(r=>r.url().endsWith("/studio/posts")&&r.request().method()==="POST");
  await button("Approve").click();
  assert.equal((await result).status(),200);
 }
 await page.locator("input[type=datetime-local]").fill("2025-01-01T10:00");
 page.once("dialog",d=>d.accept());
 await button("Schedule").click();
 await page.locator(".badge").filter({hasText:"Test"}).waitFor({timeout:30000});
 await page.goto(origin+"/dashboard/analytics");
 await page.locator(".page h1").waitFor();
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 console.log("Staff sign-in, AI, translation, media, review, mock delivery, analytics passed");
 }finally{await browser.close()}
}
journey().catch(error=>{console.error(error);process.exitCode=1});
