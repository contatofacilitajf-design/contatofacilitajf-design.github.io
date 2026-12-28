#!/usr/bin/env node
// Abre o site e o painel da Facilita JF num Chromium sem tela e obedece a comandos pela entrada padrão.
// SEGURANÇA: o código do site aponta para o banco de PRODUÇÃO. Aqui nada sai da máquina: as chamadas ao
// Supabase recebem dados fictícios, os envios só são anotados, e todo outro endereço é bloqueado.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { tabelas, rpcs } from "./dados-ficticios.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, "../../..");
const FOTOS = process.env.FOTOS || "/tmp/facilitajf-fotos";
const CACHE = process.env.CACHE || "/tmp/facilitajf-cache";
fs.mkdirSync(FOTOS, { recursive: true });

function carregaPlaywright() {
  const req = createRequire(import.meta.url);
  const global = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();
  for (const nome of ["playwright", path.join(global, "playwright")]) try { return req(nome); } catch { /* tenta o próximo */ }
  throw new Error("Playwright não encontrado. Rode: npm install -g playwright && npx playwright install --with-deps chromium");
}

/* O painel e o portal pegam o supabase-js no jsdelivr, que pode estar bloqueado: usa a mesma versão, do npm. */
function supabaseJs() {
  const versao = fs.readFileSync(path.join(RAIZ, "painel/app.html"), "utf8").match(/supabase-js@([\d.]+)/)[1];
  const dir = path.join(CACHE, versao), arq = path.join(dir, "package/dist/umd/supabase.js");
  if (!fs.existsSync(arq)) {
    fs.mkdirSync(dir, { recursive: true });
    const tgz = execFileSync("npm", ["pack", "--silent", "@supabase/supabase-js@" + versao], { cwd: dir, encoding: "utf8" }).trim().split("\n").pop();
    execFileSync("tar", ["xzf", tgz], { cwd: dir });
  }
  return fs.readFileSync(arq, "utf8");
}

/* ---------- servidor dos arquivos, como o GitHub Pages ---------- */
const TIPO = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", webp: "image/webp", woff2: "font/woff2", txt: "text/plain; charset=utf-8", xml: "application/xml", webmanifest: "application/manifest+json", wasm: "application/wasm" };
const servidor = http.createServer((req, res) => {
  let p = path.join(RAIZ, path.normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
  let status = 200;
  if (!p.startsWith(RAIZ) || !fs.existsSync(p)) { p = path.join(RAIZ, "404.html"); status = 404; }
  const st = fs.statSync(p);
  res.writeHead(status, { "Content-Type": TIPO[path.extname(p).slice(1)] || "application/octet-stream", ETag: `"${st.mtimeMs.toString(16)}-${st.size}"` });
  res.end(fs.readFileSync(p));
});

/* ---------- Supabase de mentira ---------- */
const USUARIO = { id: tabelas.perfis[0].id, aud: "authenticated", role: "authenticated", email: tabelas.perfis[0].email, app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z", last_sign_in_at: new Date().toISOString() };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const VALE_ATE = Math.floor(Date.now() / 1000) + 86400;
const SESSAO = { access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: USUARIO.id, role: "authenticated", exp: VALE_ATE })}.ZmFsc28`, refresh_token: "falso", token_type: "bearer", expires_in: 86400, expires_at: VALE_ATE, user: USUARIO };
const envios = [], semDados = new Set(), bloqueados = new Set(), erros = [];

function filtra(linhas, params) {
  for (const [col, v] of params) {
    if (["select", "order", "limit", "offset", "or", "and", "on_conflict", "columns"].includes(col) || /->/.test(col)) continue;
    const m = v.match(/^(not\.)?(eq|neq|is|in)\.(.*)$/); if (!m) continue;
    const lista = m[3].replace(/^\(|\)$/g, "").split(",").map((x) => x.replace(/^"|"$/g, ""));
    linhas = linhas.filter((l) => { const a = String(l[col] ?? null); const ok = m[2] === "in" ? lista.includes(a) : m[2] === "neq" ? a !== m[3] : a === m[3]; return m[1] ? !ok : ok; });
  }
  for (const o of (params.get("order") || "").split(",").filter(Boolean).reverse()) {
    const [col, sentido] = o.split("."), s = sentido === "desc" ? -1 : 1;
    linhas = [...linhas].sort((a, b) => (a[col] === b[col] ? 0 : a[col] > b[col] ? s : -s));
  }
  const lim = Number(params.get("limit")); return lim ? linhas.slice(0, lim) : linhas;
}

async function falsoSupabase(rota, req, url) {
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" };
  const json = (corpo, status = 200, extra = {}) => rota.fulfill({ status, headers: { ...cors, "content-type": "application/json", ...extra }, body: corpo === undefined ? "" : JSON.stringify(corpo) });
  const metodo = req.method(), p = url.pathname;
  if (metodo === "OPTIONS") return rota.fulfill({ status: 204, headers: { ...cors, "access-control-allow-headers": req.headers()["access-control-request-headers"] || "*" } });
  const corpo = () => { try { return req.postDataJSON(); } catch { return req.postData(); } };
  if (p === "/auth/v1/token") return json(SESSAO);
  if (p === "/auth/v1/user") return json(USUARIO);
  if (p.startsWith("/auth/v1/")) return json({});
  if (p.startsWith("/rest/v1/rpc/")) {
    const nome = p.split("/").pop(), args = corpo() || {};
    if (rpcs[nome]) return json(rpcs[nome](args));
    semDados.add("rpc " + nome); envios.push({ metodo, destino: "rpc/" + nome, corpo: args }); return json(null);
  }
  if (p.startsWith("/rest/v1/")) {
    const nome = p.split("/").pop();
    if (metodo !== "GET" && metodo !== "HEAD") { envios.push({ metodo, destino: nome + url.search, corpo: corpo() }); return json(/return=representation/.test(req.headers().prefer || "") ? [].concat(corpo() || []) : undefined, 201); }
    if (!tabelas[nome]) semDados.add("tabela " + nome);
    const linhas = filtra(tabelas[nome] || [], url.searchParams), faixa = { "content-range": `${linhas.length ? "0-" + (linhas.length - 1) : "*"}/${linhas.length}` };
    if (metodo === "HEAD") return json(undefined, 200, faixa);
    if (/pgrst\.object/.test(req.headers().accept || "")) return linhas.length === 1 ? json(linhas[0]) : json({ code: "PGRST116", message: "0 rows", details: `The result contains ${linhas.length} rows` }, 406);
    return json(linhas, 200, faixa);
  }
  envios.push({ metodo, destino: p + url.search, corpo: corpo() }); semDados.add("função " + p + url.search);
  return json({ ok: false, erro: "simulado: sem resposta para " + p });
}

/* ---------- navegador ---------- */
const { chromium } = carregaPlaywright();
const lib = supabaseJs();
await new Promise((ok, falha) => servidor.once("error", falha).listen(Number(process.env.PORT || 0), "127.0.0.1", ok));
const BASE = "http://127.0.0.1:" + servidor.address().port;
const nav = await chromium.launch({ args: ["--no-sandbox"] });
let pagina, pendentes = 0, ultimaRede = 0;
/* a tela tira o "Carregando…" antes de terminar: só vale depois de 300 ms sem nenhum pedido em andamento */
async function quieta() {
  const fim = Date.now() + 15000; ultimaRede = Date.now();
  while (pendentes > 0 || Date.now() - ultimaRede < 300) { if (Date.now() > fim) throw new Error("a página não parou de pedir dados"); await new Promise((r) => setTimeout(r, 50)); }
}
async function novaPagina(celular) {
  if (pagina) await pagina.context().close();
  const ctx = await nav.newContext({ viewport: celular ? { width: 390, height: 844 } : { width: 1366, height: 900 }, isMobile: !!celular, hasTouch: !!celular, locale: "pt-BR", timezoneId: "America/Sao_Paulo", serviceWorkers: "block" });
  await ctx.route("**/*", (rota) => {
    const req = rota.request(), url = new URL(req.url());
    if (url.origin === BASE) return rota.continue();
    if (url.hostname.endsWith(".supabase.co")) return falsoSupabase(rota, req, url);
    if (url.hostname === "cdn.jsdelivr.net" && url.pathname.includes("supabase-js")) return rota.fulfill({ contentType: "text/javascript", body: lib });
    if (req.method() !== "GET") envios.push({ metodo: req.method(), destino: url.href, corpo: req.postData() });
    bloqueados.add(url.hostname); return rota.abort();
  });
  await ctx.routeWebSocket(/.*/, () => {}); // não liga no servidor de verdade
  pendentes = 0;
  const comeca = () => { pendentes++; ultimaRede = Date.now(); }, acaba = () => { pendentes--; ultimaRede = Date.now(); };
  pagina = await ctx.newPage(); pagina.on("request", comeca).on("requestfinished", acaba).on("requestfailed", acaba); pagina.setDefaultTimeout(10000);
  pagina.on("pageerror", (e) => erros.push(`${pagina.url()} ${e.message}`));
  pagina.on("console", (m) => { if (m.type() === "error" && !/ERR_FAILED|status of 406/.test(m.text())) erros.push(`${pagina.url()} ${m.text()}`); });
  pagina.on("dialog", (d) => { console.log("  caixa de diálogo recusada: " + d.message().split("\n")[0]); d.dismiss(); });
}

async function entra() {
  await pagina.goto(BASE + "/offline.html");
  await pagina.evaluate((s) => { localStorage.setItem("sb-xykztgmsdsztlljkruqx-auth-token", s); localStorage.setItem("fj-portal-auth", s); }, JSON.stringify(SESSAO));
}
async function painel(tela) {
  if (!/\/painel\//.test(pagina.url())) { await entra(); await pagina.goto(BASE + "/painel/#/" + tela); } else await pagina.evaluate((t) => { location.hash = "#/" + t; }, tela);
  await pagina.waitForFunction((t) => location.hash === "#/" + t && document.querySelector("#app:not([hidden]) #tela") && !document.querySelector("#tela .load"), tela);
  await quieta();
  const falha = await pagina.locator("#tela", { hasText: /Não foi possível carregar/ }).count();
  if (falha) throw new Error("a tela " + tela + " não carregou: " + (await pagina.locator("#tela").innerText()).slice(0, 200));
}

let nFoto = 0;
const COMANDOS = {
  ajuda: () => console.log(Object.keys(COMANDOS).join("  ")),
  celular: () => novaPagina(true),
  computador: () => novaPagina(false),
  abre: async (a) => { const r = await pagina.goto(BASE + (a || "/")); console.log("  " + (r ? r.status() : "") + " " + await pagina.title()); },
  entra,
  painel: (a) => painel(a || "visao"),
  telas: async () => { await painel("visao"); let ruins = 0; for (const t of await pagina.evaluate("Object.keys(TELAS)")) try { await painel(t); console.log("  ok " + t); } catch (e) { ruins++; console.log("  FALHOU " + t + ": " + e.message.split("\n")[0]); } if (ruins) throw new Error(ruins + " tela(s) com falha"); },
  espera: (a) => pagina.locator(a).first().waitFor(),
  clica: (a) => pagina.locator(a).first().click(),
  preenche: (a) => { const i = a.indexOf(" = "); return pagina.locator(a.slice(0, i)).first().fill(a.slice(i + 3)); },
  escolhe: (a) => { const i = a.indexOf(" = "); return pagina.locator(a.slice(0, i)).first().selectOption({ label: a.slice(i + 3) }); },
  tecla: (a) => pagina.keyboard.press(a),
  texto: async (a) => console.log(await pagina.locator(a || "body").first().innerText()),
  js: async (a) => console.log(JSON.stringify(await pagina.evaluate(a), null, 1)),
  // espera a rolagem suave terminar: depois de enviar um pedido, a página ainda está subindo
  foto: async (a) => { await pagina.evaluate(async () => { for (let y = -1; y !== scrollY; ) { y = scrollY; await new Promise((r) => setTimeout(r, 150)); } }); const inteira = / inteira$/.test(a), arq = path.join(FOTOS, (a.replace(/ ?inteira$/, "") || "foto-" + ++nFoto) + ".png"); await pagina.screenshot({ path: arq, fullPage: inteira }); console.log("  " + arq); },
  envios: () => { console.log(JSON.stringify(envios, null, 1)); envios.length = 0; },
  erros: () => { const e = erros.splice(0); if (e.length) throw new Error("erros na página:\n" + e.join("\n")); console.log("  nenhum erro na página"); },
  simulado: () => console.log("  respondido vazio: " + ([...semDados].join(", ") || "nada") + "\n  bloqueado: " + ([...bloqueados].join(", ") || "nada")),
};

let falhou = false;
await novaPagina(false);
console.log("pronto " + BASE);
for await (const linha of readline.createInterface({ input: process.stdin })) {
  const l = linha.trim(); if (!l || l.startsWith("#")) continue;
  const [, nome, arg] = l.match(/^(\S+)\s*(.*)$/); if (nome === "sai") break;
  console.log("> " + l);
  try { if (!COMANDOS[nome]) throw new Error("comando desconhecido; use ajuda"); await COMANDOS[nome](arg); } catch (e) { falhou = true; console.log("  ERRO " + e.message); }
}
await nav.close(); servidor.close(); servidor.closeAllConnections();
process.exit(falhou ? 1 : 0);
