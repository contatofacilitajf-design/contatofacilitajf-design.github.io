// Testes das Edge Functions sem internet: troca o Supabase e o envio de e-mail por imitações.
// Rodar: node --test testes/funcoes/funcoes.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stripTypeScriptTypes } from "node:module";

const raiz = new URL("../../", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "fj-"));
let n = 0;
async function carrega(nome, sb) {
  let handler;
  globalThis.__criar = () => sb;
  globalThis.Deno = { env: { get: (k) => ({ SUPABASE_URL: "https://x.invalid", SUPABASE_SERVICE_ROLE_KEY: "k", RESEND_API_KEY: "r" })[k] }, serve: (f) => { handler = f; } };
  const src = readFileSync(`${raiz}supabase/functions/${nome}/index.ts`, "utf8").replace(/import \{ createClient \} from "jsr:[^"]+";/, "const createClient = globalThis.__criar;");
  const arq = join(dir, `${nome}-${n++}.mjs`); writeFileSync(arq, stripTypeScriptTypes(src));
  await import(arq); return handler;
}
// imitação mínima do supabase-js: cada tabela é uma lista de linhas
function falso(tabelas, extra = {}) {
  const from = (t) => {
    let linhas = [...(tabelas[t] || [])], cab = false; const q = {};
    const passa = (f) => { linhas = linhas.filter(f); return q; };
    Object.assign(q, {
      select: (_c, o) => { cab = !!o?.head; return q; }, eq: (c, v) => passa((l) => l[c] === v), gte: (c, v) => passa((l) => l[c] >= v),
      in: (c, v) => passa((l) => v.includes(l[c])), is: (c, v) => passa((l) => (l[c] ?? null) === v),
      ilike: (c, v) => passa((l) => String(l[c]).toLowerCase() === v.replace(/\\(.)/g, "$1").toLowerCase()),
      order: (c) => { extra.ordens?.push([t, c]); return q; }, limit: () => q, range: (a, b) => { linhas = linhas.slice(a, b + 1); return q; },
      insert: (l) => { (tabelas[t] ||= []).push(l); return Promise.resolve({}); },
      maybeSingle: () => Promise.resolve({ data: linhas[0] || null }),
      then: (ok, er) => Promise.resolve({ data: cab ? null : linhas, count: linhas.length }).then(ok, er),
    }); return q;
  };
  return { from, ...extra };
}
const post = (h, url, body, headers = {}) => h(new Request("https://f.invalid/" + url, { method: "POST", headers, body: JSON.stringify(body || {}) }));

function cenario(papel, emailConta = "ze_p@teste.invalid") {
  const feitos = []; const enviados = [];
  const t = { emails: [], config: [], leads: [{ id: "L1", primeiro: "Zé", status: "nosite", email: "Ze_P@teste.invalid", apagado_em: null }],
    prestador_acesso: [{ lead_id: "L1", user_id: "U1" }], perfis: papel ? [{ id: "U1", papel }] : [] };
  const admin = { getUserById: async () => ({ data: { user: { email: emailConta } } }), generateLink: async (a) => { feitos.push(a); return { data: { properties: { hashed_token: "tok+1/x" } } }; },
    updateUserById: async () => { throw new Error("não pode trocar a senha antes de a pessoa confirmar"); } };
  globalThis.fetch = async (_u, o) => { enviados.push(JSON.parse(o.body)); return new Response("{}", { status: 200 }); };
  return { t, feitos, enviados, sb: falso(t, { auth: { admin } }) };
}
test("esqueci: prestador com perfil recebe o link e a senha atual não muda", async () => {
  const c = cenario("prestador"); const h = await carrega("portal", c.sb);
  const r = await post(h, "?acao=esqueci", { email: " ZE_P@teste.invalid " });
  assert.deepEqual(await r.json(), { ok: true });
  assert.equal(c.enviados.length, 1); assert.deepEqual(c.enviados[0].to, ["ze_p@teste.invalid"]);
  assert.match(c.enviados[0].html, /portal\/#recuperar=tok%2B1%2Fx"/); assert.equal(c.t.emails[0].situacao, "enviado");
});
test("esqueci: administração, equipe, conta de outro e-mail e e-mail desconhecido não recebem", async () => {
  for (const c of [cenario("admin"), cenario("equipe"), cenario("prestador", "outro@teste.invalid")]) {
    const h = await carrega("portal", c.sb); const r = await post(h, "?acao=esqueci", { email: "ze_p@teste.invalid" });
    assert.deepEqual(await r.json(), { ok: true }); assert.equal(c.enviados.length + c.feitos.length, 0);
  }
  const c = cenario("prestador"); const h = await carrega("portal", c.sb);
  for (const e of ["nao@existe.invalid", "%@%.%", ""]) assert.deepEqual(await (await post(h, "?acao=esqueci", { email: e })).json(), { ok: true });
  assert.equal(c.enviados.length, 0);
});
test("esqueci: no máximo 3 por dia", async () => {
  const c = cenario("prestador"); const h = await carrega("portal", c.sb);
  for (let i = 0; i < 5; i++) { await post(h, "?acao=esqueci", { email: "ze_p@teste.invalid" }); c.t.emails.forEach((e) => e.criado = new Date().toISOString()); }
  assert.equal(c.enviados.length, 3);
});
test("portal: sem login não mostra nada", async () => {
  const h = await carrega("portal", falso({})); assert.equal((await post(h, "?acao=ver")).status, 401);
});
test("backup: exige a chave, recusa config, ordena pela chave de cada tabela e o arquivo abre de volta igual", async () => {
  const arqs = {}; const ordens = []; const clientes = Array.from({ length: 2345 }, (_, i) => ({ tel: String(i), etapa: "x" }));
  const sb = falso({ config: [{ chave: "chave_interna", valor: "s" }], conversa_cliente: clientes }, { ordens, storage: { from: () => ({ upload: async (p, b) => { arqs[p] = Buffer.from(await b.arrayBuffer()); return {}; } }) } });
  const h = await carrega("backup", sb);
  assert.equal((await post(h, "?tabela=leads")).status, 401);
  for (const t of ["config", "constructor", "xx"]) assert.equal((await post(h, "?tabela=" + t, {}, { "x-chave": "s" })).status, 400);
  const j = await (await post(h, "?tabela=conversa_cliente&pasta=2026-12-27", {}, { "x-chave": "s" })).json();
  assert.equal(j.linhas, 2345); assert.deepEqual(ordens[0], ["conversa_cliente", "tel"]);
  assert.deepEqual(JSON.parse(gunzipSync(arqs["2026-12-27/conversa_cliente-00.json.gz"])), clientes);
});
test("backup: a lista da função e a do banco são a mesma", () => {
  const ts = readFileSync(raiz + "supabase/functions/backup/index.ts", "utf8").match(/PERMITIDAS[^{]*\{([\s\S]*?)\n\};/)[1];
  const daFuncao = [...ts.matchAll(/(\w+): "/g)].map((m) => m[1]).sort();
  const lista = (arq, de) => { const s = readFileSync(raiz + arq, "utf8"); return s.slice(s.indexOf(de)); };
  const velhas = [...lista("testes/banco/01_funcoes_producao.sql", "foreach t in array").split("]")[0].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  const novas = ["20261222180400_backup_completo", "20261222200200_lia_backup"].flatMap((m) => [...lista(`supabase/migrations/${m}.sql`, "depois text").split("]")[0].matchAll(/''(\w+)''/g)].map((x) => x[1]));
  assert.deepEqual(daFuncao, [...new Set([...velhas, ...novas])].sort());
});
test("webhook do WhatsApp: só aceita assinatura da Meta sobre o corpo exato", async () => {
  const arq = join(dir, "assinatura.mjs"); writeFileSync(arq, stripTypeScriptTypes(readFileSync(raiz + "supabase/functions/robo-whatsapp/assinatura.ts", "utf8")));
  const { conferirAssinatura: f } = await import(arq);
  const corpo = '{"texto":"olá"}', s = "sha256=" + createHmac("sha256", "seg").update(corpo).digest("hex");
  assert.equal(await f(corpo, s, "seg"), "ok"); assert.equal(await f(corpo + " ", s, "seg"), "errada"); assert.equal(await f(corpo, s, "outro"), "errada");
  assert.equal(await f(corpo, null, "seg"), "ausente"); assert.equal(await f(corpo, "sha256=zz", "seg"), "errada"); assert.equal(await f(corpo, s, ""), "sem_segredo");
});
