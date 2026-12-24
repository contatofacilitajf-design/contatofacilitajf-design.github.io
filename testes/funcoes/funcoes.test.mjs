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
test("backup: copia a tabela que a LIA incluiu, na ordem de todas as colunas da chave, e nunca a config", async () => {
  const ordens = [], arqs = [];
  const sb = falso({ config: [{ chave: "chave_interna", valor: "s" }], backup_extra: [{ tabela: "aud_itens", ordem: "tipo,nome" }, { tabela: "config", ordem: "chave" }], aud_itens: [{ tipo: "a", nome: "b" }] }, { ordens, storage: { from: () => ({ upload: async (p) => { arqs.push(p); return {}; } }) } });
  const h = await carrega("backup", sb), pede = (t) => post(h, "?pasta=2026-12-27&tabela=" + t, {}, { "x-chave": "s" });
  assert.equal((await (await pede("aud_itens")).json()).linhas, 1); assert.deepEqual(ordens, [["aud_itens", "tipo"], ["aud_itens", "nome"]]); assert.deepEqual(arqs, ["2026-12-27/aud_itens-00.json.gz"]);
  assert.equal((await pede("config")).status, 400);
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
// ---------- LIA respondendo pelo robô ----------
async function carregaLia(sb, ia) {
  let handler; globalThis.__criar = () => sb; globalThis.__IA = ia;
  globalThis.Deno = { env: { get: () => "x" }, serve: (f) => { handler = f; } };
  const id = n++, guia = `guia-${id}.mjs`, le = (a) => readFileSync(`${raiz}supabase/functions/lia/${a}`, "utf8");
  writeFileSync(join(dir, guia), stripTypeScriptTypes(le("guia.ts").replace(/^import .*$/gm, "")));
  writeFileSync(join(dir, `lia-${id}.mjs`), stripTypeScriptTypes(le("index.ts")).replace(/import \{ createClient \} from "jsr:[^"]+";/, "const createClient = globalThis.__criar;").replace(/import Anthropic from "npm:[^"]+";/, "const Anthropic = globalThis.__IA;").replace("./guia.ts", "./" + guia));
  await import(join(dir, `lia-${id}.mjs`)); return handler;
}
function cenarioLia({ inicio = { situacao: "novo", id: 7, modelo: "claude-opus-5-6", anterior: null, aprovadas: [], memoria: [], contexto: {} }, saida, falha }) {
  const rpcs = [], pedidos = [];
  class IA { constructor(o) { this.o = o; this.beta = { messages: { create: async (p, o2) => { pedidos.push({ p, o: this.o, o2 }); if (falha) throw new IA.APIConnectionTimeoutError("demorou"); return { model: p.model, stop_reason: "end_turn", usage: { input_tokens: 100, output_tokens: 50 }, content: [{ type: "text", text: JSON.stringify(saida) }] }; } } }; } }
  for (const e of ["APIError", "AuthenticationError", "PermissionDeniedError", "RateLimitError", "BadRequestError", "APIConnectionTimeoutError"]) IA[e] = class extends Error {};
  const sb = falso({ config: [{ chave: "chave_interna", valor: "seg" }, { chave: "lia_api_key", valor: "sk" }] }, { rpc: async (nome, args) => { rpcs.push([nome, args]); return { data: nome.endsWith("inicio") ? inicio : { situacao: args.p_situacao, texto: args.p_texto ?? null, motivo: args.p_motivo ?? args.p_erro ?? null } }; } });
  return { rpcs, pedidos, abre: () => carregaLia(sb, IA) };
}
const entendido = { intencao: "pedido", servico: "eletricista", bairro: "São Pedro", quando: "" }, chama = (h, chave = "seg", tel = "32999998888") => post(h, "", { responder: { tel } }, { "x-chave": chave });
test("LIA pelo robô: só com a chave interna, e só com telefone válido", async () => {
  const c = cenarioLia({}); const h = await c.abre();
  for (const k of ["", "errada"]) assert.equal((await chama(h, k)).status, 401);
  assert.equal((await chama(h, "seg", "abc")).status, 400); assert.equal((await post(h, "", { responder: { tel: "32999998888" } })).status, 401); assert.equal(c.rpcs.length + c.pedidos.length, 0);
});
test("LIA pelo robô: devolve o texto e o que entendeu, uma tentativa e 20 segundos no máximo", async () => {
  const c = cenarioLia({ saida: { acao: "responder", texto: "Qual o problema?", motivo: "", entendido } }); const r = await (await chama(await c.abre())).json();
  assert.equal(r.situacao, "pronto"); assert.equal(r.texto, "Qual o problema?"); assert.deepEqual(r.entendido, entendido); assert.deepEqual(c.rpcs.map((x) => x[0]), ["lia_responde_inicio", "lia_responde_grava"]);
  const { p, o, o2 } = c.pedidos[0]; assert.equal(o.maxRetries, 0); assert.equal(o2.timeout, 20000); assert.equal(p.output_config.effort, "low"); assert.ok(p.output_config.format.schema.required.includes("entendido"));
  assert.match(p.system[0].text, /Você é a LIA, assistente virtual/); assert.match(p.system[0].text, /sem revisão/); assert.doesNotMatch(p.system[0].text, /J[eé]ssica|ajusta se quiser|aprovado logo/);
});
test("LIA pelo robô: desligada não gasta; demora vira erro para o robô seguir as regras dele", async () => {
  const d = cenarioLia({ inicio: { situacao: "desligada" } }); assert.deepEqual(await (await chama(await d.abre())).json(), { situacao: "desligada" }); assert.equal(d.pedidos.length, 0);
  const f = cenarioLia({ falha: true }); assert.equal((await (await chama(await f.abre())).json()).situacao, "erro");
});
