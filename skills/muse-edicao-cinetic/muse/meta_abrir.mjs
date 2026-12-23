// Abre meta.ai na mesma sessão de Chrome do gflow e tira print. uso: node meta_abrir.mjs <print.png> [url]
import { pathToFileURL } from "node:url";
const base = process.env.APPDATA + "/npm/node_modules/@lechcher/gflow-cli/dist/src/";
const { openBrowserSession } = await import(pathToFileURL(base + "browser/session.js"));
const [shot, url] = process.argv.slice(2);
const s = await openBrowserSession({ profile: "default", browser: "chrome", headed: true });
const ctx = s.page.context();
let p = ctx.pages().find(x => x.url().includes("meta.ai"));
if (!p) { p = await ctx.newPage(); await p.goto(url || "https://www.meta.ai/", { waitUntil: "domcontentloaded" }); await p.waitForTimeout(7000); }
await p.bringToFront();
console.log(p.url());
await p.screenshot({ path: shot });
await s.close();
