// baixa as imagens geradas (não anexos) da conversa aberta no meta.ai. uso: node meta_ultimas.mjs <pasta> <id>
import { pathToFileURL } from "node:url"; import fs from "node:fs";
const base = process.env.APPDATA + "/npm/node_modules/@lechcher/gflow-cli/dist/src/";
const { openBrowserSession } = await import(pathToFileURL(base + "browser/session.js"));
const [out, id] = process.argv.slice(2);
const s = await openBrowserSession({ profile: "default", browser: "chrome", headed: true });
const p = s.page.context().pages().find(x => x.url().includes("meta.ai"));
const srcs = await p.evaluate(() => [...document.querySelectorAll("img")].map(i => [i.currentSrc || i.src, i.naturalWidth, i.naturalHeight]).filter(x => x[1] > 400));
console.log(srcs.map(x => x[1] + "x" + x[2] + " " + x[0].slice(0, 90)).join("\n"));
let k = 0;
for (const [src] of srcs) { const b = await p.evaluate(async (u) => { const r = await fetch(u); const a = new Uint8Array(await r.arrayBuffer()); let s = ""; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); }, src).catch(() => null);
  if (b) { const f = `${out}/${id}-g${++k}.img`; fs.writeFileSync(f, Buffer.from(b, "base64")); console.log("salvo", f); } }
await s.close();
