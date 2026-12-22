// Abre as telas num navegador de verdade, em tamanho de computador e de celular, com o Supabase imitado. Não acessa a internet.
// Rodar: node testes/telas/telas.mjs [pasta para as imagens]   (precisa do pacote playwright)
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
const req = createRequire(import.meta.url);
let pw; try { pw = req("playwright"); } catch { pw = req(execSync("npm root -g").toString().trim() + "/playwright"); }
const raiz = new URL("../../", import.meta.url).pathname, fotos = process.argv[2];
const saude = { quando: "2026-12-22T18:00:00Z", alertas: [{ nivel: "medio", texto: 'A rotina "robo-whatsapp" teve 3 falha(s) em 24 horas.' }, { nivel: "alto", texto: 'A rotina "fila-emails" falhou 400 de 1440 vezes em 24 horas.' }],
  rotinas: [{ nome: "fila-emails", total: 1440, falhas: 400, ultima_ok: "2026-12-22T17:59:00Z", erro: "job startup timeout" }, { nome: "cobrancas-do-dia", total: 1, falhas: 0, ultima_ok: "2026-12-22T13:07:00Z", erro: null }],
  emails: { na_fila: 0, falhas_24h: 1 }, whatsapp: { enviadas_24h: 500, falhas_24h: 112, recebidas_24h: 90, ultima_recebida: "2026-12-22T17:31:00Z" }, pedidos: { sem_prestador: 2 }, servidor: {}, backup: { ultimo: "2026-12-20" } };
const falso = (cfg) => `window.__log=[];window.supabase={createClient:()=>{let sess=${cfg.sessao ? "{access_token:'x'}" : "null"};return{
 rpc:async()=>(${JSON.stringify(cfg.rpc || {})}),
 auth:{getSession:async()=>({data:{session:sess}}),verifyOtp:async(a)=>{__log.push(['verifyOtp',a]);if(a.token_hash!=='bom')return{error:{message:'expired'}};sess={access_token:'x'};return{}},updateUser:async(a)=>{__log.push(['updateUser',a]);return{}},refreshSession:async()=>({}),signOut:async()=>{sess=null}}}}}`;
const nav = await pw.chromium.launch({ executablePath: existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined });
async function abre(caminho, cfg, tam) {
  const ctx = await nav.newContext({ viewport: tam }); const p = await ctx.newPage(); p.erros = []; p.on("pageerror", (e) => p.erros.push(String(e)));
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.host === "cdn.jsdelivr.net") return r.fulfill({ contentType: "text/javascript", body: falso(cfg) });
    if (u.host.endsWith("supabase.co")) return r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: JSON.stringify(cfg.api || {}) });
    const arq = raiz + u.pathname.slice(1) + (u.pathname.endsWith("/") ? "index.html" : "");
    return u.host === "facilitajf.com.br" && existsSync(arq) ? r.fulfill({ body: readFileSync(arq), contentType: arq.endsWith(".html") ? "text/html" : undefined }) : r.abort();
  });
  await p.goto("https://facilitajf.com.br" + caminho); await p.waitForTimeout(150); return p;
}
const semRolar = async (p) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "a página não pode rolar para o lado");
for (const [nome, tam] of [["computador", { width: 1280, height: 900 }], ["celular", { width: 375, height: 760 }]]) {
  const foto = (p, t) => fotos ? p.screenshot({ path: `${fotos}/${t}-${nome}.png`, fullPage: true }) : null;
  let p = await abre("/portal/#recuperar=bom", {}, tam);
  await p.getByText("Escolha a senha nova do seu portal.").waitFor(); assert.ok(!p.url().includes("bom"), "o código não fica no endereço");
  await p.fill("[name=s1]", "senha-nova-1"); await p.fill("[name=s2]", "senha-nova-1"); await foto(p, "portal-senha-nova"); await p.click("#fSenha button");
  await p.getByText("Senha criada").waitFor();
  assert.deepEqual((await p.evaluate(() => __log)).map((x) => x[0]), ["verifyOtp", "updateUser"]); await semRolar(p); assert.deepEqual(p.erros, []);
  p = await abre("/portal/#recuperar=velho", {}, tam); await p.getByText("Esse link já foi usado ou venceu").waitFor(); await semRolar(p); assert.deepEqual(p.erros, []);
  p = await abre("/portal/", {}, tam); await p.getByRole("heading", { name: "Entrar no meu portal" }).waitFor(); assert.deepEqual(p.erros, []);
  p = await abre("/painel/saude.html", { sessao: 1, rpc: { data: saude } }, tam);
  assert.match(await p.locator(".linha").first().innerText(), /^Urgente: A rotina "Envio de e-mails"/); assert.equal(await p.locator("tbody tr").count(), 2); await foto(p, "saude"); await semRolar(p); assert.deepEqual(p.erros, []);
  p = await abre("/painel/saude.html", { sessao: 1, rpc: { error: { message: "sem permissão" } } }, tam); await p.getByText("Só a administração pode ver").waitFor();
  p = await abre("/painel/saude.html", {}, tam); await p.getByText("Entre primeiro no").waitFor();
  console.log("ok  telas no " + nome);
}
await nav.close();
