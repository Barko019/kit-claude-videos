// Muse (Meta AI, meta.ai): anexa imagem(ns), cola o prompt, envia, espera vídeo/imagens e baixa.
// uso: node meta_gerar.mjs <pasta_saida> <id> <prompt.txt> [img1,img2]   (MODO=video|imagem, padrão video)
// Mesma sessão de Chrome do gflow (rodar com cwd na pasta do perfil do gflow). Ritmo humano: poucas gerações.
import { pathToFileURL } from "node:url";
import fs from "node:fs";
const base = process.env.APPDATA + "/npm/node_modules/@lechcher/gflow-cli/dist/src/";
const { openBrowserSession } = await import(pathToFileURL(base + "browser/session.js"));
const [outDir, id, promptFile, imgs] = process.argv.slice(2);
const MODO = process.env.MODO || "video";
const prompt = fs.readFileSync(promptFile, "utf8").trim();
fs.mkdirSync(outDir, { recursive: true });
const s = await openBrowserSession({ profile: "default", browser: "chrome", headed: true });
const ctx = s.page.context();
let p = ctx.pages().find(x => x.url().includes("meta.ai"));
if (!p) p = await ctx.newPage();
await p.goto("https://www.meta.ai/", { waitUntil: "domcontentloaded" }); await p.waitForTimeout(6000);
await p.bringToFront();
const before = new Set(await p.evaluate(() => [...document.querySelectorAll("video, video source, img")].map(e => e.currentSrc || e.src)));
if (imgs) {
  // anexo = botão "+" (aria-label "Add attachment"); ele libera um input[type=file]
  await p.locator('[aria-label="Add attachment"]').first().click(); await p.waitForTimeout(1500);
  await p.locator("input[type=file]").first().setInputFiles(imgs.split(","));
  await p.keyboard.press("Escape").catch(() => {});
  await p.waitForTimeout(7000);
}
const box = p.locator('[data-testid="composer-input"]:visible, textarea:visible, [contenteditable=true]:visible').first();
await box.click(); await p.keyboard.insertText(prompt); await p.waitForTimeout(1000);
await p.screenshot({ path: `${outDir}/${id}-antes.png` });
// envio = setinha para cima (aria-label "Send")
await p.locator('[aria-label="Send"]').first().click();
console.log("enviado");
const deadline = Date.now() + 10 * 60 * 1000;
let novos = [];
while (Date.now() < deadline) {
  await p.waitForTimeout(8000);
  novos = await p.evaluate(([b, modo]) => {
    const sel = modo === "video" ? "video, video source" : "img";
    return [...document.querySelectorAll(sel)].map(e => ({ src: e.currentSrc || e.src, w: e.naturalWidth || e.videoWidth || 999 }))
      .filter(x => x.src && !b.includes(x.src) && x.w > 300).map(x => x.src);
  }, [[...before], MODO]);
  if (novos.length) { await p.waitForTimeout(8000); break; }
}
novos = [...new Set(novos)];
let k = 0;
for (const src of novos) {
  const b64 = await p.evaluate(async (u) => { const r = await fetch(u); const a = new Uint8Array(await r.arrayBuffer()); let s = ""; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); }, src).catch(e => null);
  if (!b64) { console.log("falhou baixar", src.slice(0, 80)); continue; }
  const f = `${outDir}/${id}-${String(++k).padStart(2, "0")}.${MODO === "video" ? "mp4" : "webp"}`;
  fs.writeFileSync(f, Buffer.from(b64, "base64")); console.log("salvo", f);
}
await p.screenshot({ path: `${outDir}/${id}-tela.png` });
await s.close();
