import { pathToFileURL } from "node:url";
const base = process.env.APPDATA + "/npm/node_modules/@lechcher/gflow-cli/dist/src/";
const { openBrowserSession } = await import(pathToFileURL(base + "browser/session.js"));
const s = await openBrowserSession({ profile: "default", browser: "chrome", headed: true });
const p = s.page.context().pages().find(x => x.url().includes("meta.ai"));
console.log(p ? p.url() : "sem aba meta");
if (p) { console.log(await p.evaluate(() => document.body.innerText.slice(0,2500))); await p.screenshot({ path: process.argv[2] }); }
await s.close();
