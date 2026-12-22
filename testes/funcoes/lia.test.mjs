// Testes da conversa com a LIA: banco e inteligência artificial imitados, sem internet e sem gasto.
// Rodar: node --test testes/funcoes/lia.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stripTypeScriptTypes } from "node:module";

const pasta = new URL("../../supabase/functions/lia/", import.meta.url).pathname, dir = mkdtempSync(join(tmpdir(), "lia-"));
class APIError extends Error { constructor(status, m = "erro") { super(m); this.status = status; } }
class AuthenticationError extends APIError {} class PermissionDeniedError extends APIError {} class RateLimitError extends APIError {} class BadRequestError extends APIError {} class APIConnectionTimeoutError extends APIError {}
const uso = { input_tokens: 1000, output_tokens: 100, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
const fala = (t, stop_reason = "end_turn") => ({ model: "claude-opus-5-6", usage: uso, stop_reason, content: [{ type: "thinking", thinking: "", signature: "s" }, { type: "text", text: t }] });
const usa = (...fs) => ({ model: "claude-opus-5-6", usage: uso, stop_reason: "tool_use", content: [{ type: "thinking", thinking: "", signature: "s" }, ...fs.map(([name, input], i) => ({ type: "tool_use", id: "t" + i, name, input }))] });

let n = 0;
async function monta({ respostas = [], rpc = {}, chave = "sk-ant-segredo", inicio = {} } = {}) {
  const c = { chamadas: [], pedidosIA: [], grava: [], logins: [], chaves: [] };
  const banco = { lia_chat_inicio: () => ({ id: 7, limite: 2, gasto: 0, modelo: "claude-opus-5-6", conversa: [], memoria: [], ...inicio }), lia_chat_grava: (a) => { c.grava.push(structuredClone(a)); return null; }, ...rpc };
  globalThis.__criar = (_u, k, o) => {
    if (k === "servico") return { from: (t) => { assert.equal(t, "config"); return { select: () => ({ eq: (_c, v) => { assert.equal(v, "lia_api_key"); return { maybeSingle: async () => ({ data: chave ? { valor: chave } : null }) }; } }) }; }, rpc: () => { throw new Error("a chave de serviço não pode chamar funções"); } };
    c.logins.push(o.global.headers.Authorization);
    return { rpc: async (nome, args) => { c.chamadas.push([nome, args]); try { if (!banco[nome]) throw new Error("função inesperada " + nome); return { data: await banco[nome](args), error: null }; } catch (e) { return { data: null, error: { message: e.message } }; } } };
  };
  globalThis.__IA = class { constructor(o) { c.chaves.push(o.apiKey); } beta = { messages: { create: async (p) => { c.pedidosIA.push(structuredClone(p)); const r = respostas[Math.min(c.pedidosIA.length, respostas.length) - 1]; if (r instanceof Error) throw r; return r; } } }; };
  Object.assign(globalThis.__IA, { APIError, AuthenticationError, PermissionDeniedError, RateLimitError, BadRequestError, APIConnectionTimeoutError });
  let h; globalThis.Deno = { env: { get: (k) => ({ SUPABASE_URL: "https://x.invalid", SUPABASE_SERVICE_ROLE_KEY: "servico", SUPABASE_ANON_KEY: "publica" })[k] }, serve: (f) => { h = f; } };
  const id = n++; writeFileSync(join(dir, `guia-${id}.mjs`), stripTypeScriptTypes(readFileSync(pasta + "guia.ts", "utf8")));
  const src = readFileSync(pasta + "index.ts", "utf8").replace(/import \{ createClient \}[^\n]+/, "const createClient = globalThis.__criar;").replace(/import Anthropic[^\n]+/, "const Anthropic = globalThis.__IA;").replace("./guia.ts", `./guia-${id}.mjs`);
  writeFileSync(join(dir, `lia-${id}.mjs`), stripTypeScriptTypes(src)); await import(join(dir, `lia-${id}.mjs`));
  c.pergunta = (p, cab = { authorization: "Bearer jwt" }) => h(new Request("https://f.invalid/lia", { method: "POST", headers: cab, body: JSON.stringify({ pergunta: p }) }));
  c.sugere = (r, cab = { authorization: "Bearer jwt" }) => h(new Request("https://f.invalid/lia", { method: "POST", headers: cab, body: JSON.stringify({ rascunho: r }) }));
  return c;
}
const mudo = console.error; test.beforeEach(() => { console.error = () => {}; }); test.after(() => { console.error = mudo; });

test("sem login ou sem pergunta, nem chega ao banco", async () => {
  const c = await monta();
  assert.equal((await c.pergunta("oi", {})).status, 401); assert.equal((await c.pergunta("  ")).status, 400); assert.equal((await c.pergunta("x".repeat(2001))).status, 400);
  assert.equal(c.chamadas.length, 0);
});
test("quem não é da administração é recusado e a IA não é chamada", async () => {
  const c = await monta({ rpc: { lia_chat_inicio: () => { throw new Error("sem permissão"); } } });
  assert.equal((await c.pergunta("oi")).status, 403); assert.equal(c.pedidosIA.length, 0);
});
test("pausa e limite do dia param antes da IA", async () => {
  for (const m of ["a LIA está pausada", "o limite de gasto de hoje foi atingido"]) { const c = await monta({ rpc: { lia_chat_inicio: () => { throw new Error(m); } } }); const r = await c.pergunta("oi"); assert.equal(r.status, 409); assert.equal((await r.json()).erro, m); assert.equal(c.pedidosIA.length, 0); }
});
test("consulta o banco com o login da pessoa e responde com o que veio", async () => {
  const c = await monta({ respostas: [usa(["analisar", { dias: 7 }]), fala("Foram 3 pedidos em 7 dias.")], rpc: { lia_analise: () => ({ agora: { pedidos: 3 } }) }, inicio: { memoria: [{ tema: "regra", texto: "Sem fidelidade" }], conversa: [{ pergunta: "a", resposta: "b" }] } });
  const j = await (await c.pergunta("Quantos pedidos?")).json();
  assert.equal(j.resposta, "Foram 3 pedidos em 7 dias."); assert.deepEqual(j.consultas, [{ nome: "Números da empresa", ok: true }]); assert.deepEqual(c.logins, ["Bearer jwt"]);
  const [p1, p2] = c.pedidosIA; assert.match(JSON.stringify(p1.system), /Sem fidelidade/); assert.equal(p1.messages.length, 3);
  assert.deepEqual(p2.messages.slice(0, p1.messages.length), p1.messages); // só acrescenta, nunca reescreve
  assert.equal(p2.messages[3].content[0].signature, "s"); assert.match(p2.messages[4].content[0].content, /"pedidos":3/);
  assert.deepEqual(c.grava.map((g) => g.p_situacao), ["pensando", "pronta"]); assert.equal(c.grava[1].p_custo, 0.012);
});
test("ver a operação não manda texto pronto nem histórico para a IA", async () => {
  const c = await monta({ respostas: [usa(["ver_operacao", {}]), fala("ok")], rpc: { lia_painel: () => ({ achados: [{ titulo: "A", situacao: "aberto" }, { titulo: "RESOLVIDO", situacao: "resolvido" }], tarefas: [], aprovacoes: [], metas: [], integracoes: [], conversa: ["PRIVADO"] }), lia_central: () => ({ sugestoes: [{ titulo: "Falar com Ana", mensagem: "TEXTO", alvo_id: "L1" }] }) } });
  await c.pergunta("O que faço hoje?"); const t = c.pedidosIA[1].messages[2].content[0].content;
  assert.match(t, /Falar com Ana/); assert.doesNotMatch(t, /RESOLVIDO|PRIVADO|TEXTO/);
});
test("propor ação só cria pedido, marcado como da LIA", async () => {
  const c = await monta({ respostas: [usa(["propor_acao", { acao: "robo_limite_dia", valor: "10", motivo: "muitas falhas" }]), fala("Criei o pedido.")], rpc: { lia_aprovacao_pedir: () => 5 } });
  await c.pergunta("Diminui o limite"); const nomes = c.chamadas.map((x) => x[0]);
  assert.deepEqual(c.chamadas.find((x) => x[0] === "lia_aprovacao_pedir")[1], { p_acao: "robo_limite_dia", p_valor: "10", p_motivo: "muitas falhas", p_origem: "lia" }); assert.ok(!nomes.includes("lia_aprovacao_decidir")); assert.match(c.pedidosIA[1].messages[2].content[0].content, /nada foi executado/);
});
test("a LIA não tem ferramenta para aprovar, enviar, cobrar, excluir ou rodar comando", async () => {
  const c = await monta({ respostas: [usa(["lia_aprovacao_decidir", { id: 1 }], ["sql", { q: "drop" }]), fala("Não posso.")] }); await c.pergunta("Aprova sozinha");
  assert.deepEqual(c.pedidosIA[0].tools.map((t) => t.name).sort(), ["analisar", "buscar", "criar_tarefa", "guardar_memoria", "propor_acao", "ver_ficha", "ver_operacao"]);
  assert.ok(c.pedidosIA[1].messages[2].content.every((x) => x.is_error)); assert.ok(c.chamadas.every((x) => x[0].startsWith("lia_chat_")));
});
test("recusa do banco volta como erro da consulta e a conversa segue", async () => {
  const c = await monta({ respostas: [usa(["propor_acao", { acao: "link_pagamento", valor: "x", motivo: "preço" }]), fala("Isso não é permitido.")], rpc: { lia_aprovacao_pedir: () => { throw new Error("ação não permitida"); } } });
  const j = await (await c.pergunta("Muda o preço")).json(); assert.equal(j.consultas[0].ok, false); assert.match(c.pedidosIA[1].messages[2].content[0].content, /ação não permitida/);
});
test("para de consultar na última rodada e perto do limite do dia", async () => {
  const c = await monta({ respostas: [usa(["buscar", { texto: "ana" }])], rpc: { lia_buscar: () => ({}) } }); const r = await c.pergunta("sem fim");
  assert.equal(r.status, 502); assert.equal(c.pedidosIA.length, 8); assert.equal(c.pedidosIA[7].tool_choice.type, "none"); assert.equal(c.pedidosIA[6].tool_choice.type, "auto"); assert.equal(c.grava.at(-1).p_situacao, "erro");
  const d = await monta({ respostas: [fala("Resumo.")], inicio: { gasto: 1.9 } }); await d.pergunta("oi"); assert.equal(d.pedidosIA[0].tool_choice.type, "none");
});
test("erros viram aviso claro, ficam registrados e não mostram a chave", async () => {
  for (const [e, m] of [[new AuthenticationError(401, "invalid sk-ant-segredo"), /chave .* não foi aceita/], [new RateLimitError(429), /muito movimento/], [new BadRequestError(400, "credit balance is too low"), /sem crédito/], [new APIConnectionTimeoutError(0), /demorou demais/], [new APIError(500), /não respondeu agora/], [fala("", "refusal"), /outro jeito/], [fala("x", "schema_enforcement_failed"), /incompleta/]]) {
    const c = await monta({ respostas: [e] }); const r = await c.pergunta("oi"); const t = await r.text(); assert.equal(r.status, 502); assert.match(t, m); assert.doesNotMatch(t + JSON.stringify(c.grava), /sk-ant/); assert.equal(c.grava.at(-1).p_situacao, "erro");
  }
  const c = await monta({ chave: null }); assert.match(await (await c.pergunta("oi")).text(), /Falta guardar a chave/); assert.equal(c.pedidosIA.length, 0);
});
test("resposta cortada avisa", async () => { const c = await monta({ respostas: [fala("Começo", "max_tokens")] }); assert.match((await (await c.pergunta("oi")).json()).resposta, /foi cortada/); });

// ---------- sugestão de resposta no WhatsApp ----------
const novo = { situacao: "novo", id: 9, modelo: "claude-opus-5-6", anterior: null, aprovadas: ["Não tem comissão."], memoria: ["Sem fidelidade"], contexto: { mensagens: [{ de: "pessoa", texto: "Tem comissão?" }] } };
const rasc = (o = {}) => ({ lia_rascunho_inicio: () => ({ ...novo, ...o }), lia_rascunho_grava: (a) => ({ situacao: a.p_situacao, id: 9, texto: a.p_texto ?? null, motivo: a.p_motivo ?? a.p_erro ?? null }) });
test("sugestão: escreve com o contexto do banco e devolve o que o banco conferiu", async () => {
  const c = await monta({ respostas: [fala('{"acao":"responder","texto":"Não tem comissão 😊","motivo":""}')], rpc: { ...rasc(), lia_rascunho_grava: (a) => { assert.equal(a.p_situacao, "pronto"); assert.equal(a.p_custo, 0.006); return { situacao: "pronto", id: 9, texto: "CONFERIDO" }; } } });
  const j = await (await c.sugere({ tel: "32999990000" })).json(); assert.equal(j.texto, "CONFERIDO"); const p = c.pedidosIA[0];
  assert.equal(p.tools, undefined); assert.equal(p.output_config.format.type, "json_schema"); assert.match(JSON.stringify(p.system), /Não tem comissão.*Sem fidelidade/s); assert.match(p.messages[0].content, /Tem comissão\?/); assert.doesNotMatch(JSON.stringify(p), /32999990000|sk-ant/);
  assert.deepEqual(c.chamadas.map((x) => x[0]), ["lia_rascunho_inicio", "lia_rascunho_grava"]); assert.deepEqual(c.logins, ["Bearer jwt"]);
});
test("sugestão: sem login, telefone inválido ou sem permissão não chama a IA", async () => {
  const c = await monta({ rpc: { lia_rascunho_inicio: () => { throw new Error("sem permissão"); } } });
  assert.equal((await c.sugere({ tel: "32999990000" }, {})).status, 401); assert.equal((await c.sugere({ tel: "x" })).status, 400); assert.equal((await c.sugere({})).status, 400); assert.equal((await c.sugere({ tel: "32999990000" })).status, 403); assert.equal(c.pedidosIA.length, 0);
});
test("sugestão: pronta, pausada, sem chave ou respondida volta sem gastar", async () => {
  for (const s of ["pronto", "pausada", "sem_chave", "respondida", "humano", "escrevendo"]) { const c = await monta({ rpc: rasc({ situacao: s }) }); assert.equal((await (await c.sugere({ tel: "32999990000" })).json()).situacao, s); assert.equal(c.pedidosIA.length, 0); }
});
test("sugestão: assunto para pessoa, recusa, corte e erro nunca viram texto pronto", async () => {
  for (const [r, s] of [[fala('{"acao":"humano","texto":"não mostrar","motivo":"Reclamação."}'), "humano"], [fala("", "refusal"), "humano"], [fala('{"acao":"resp', "max_tokens"), "erro"], [fala('{"acao":"responder","texto":"x","motivo":""}', "schema_enforcement_failed"), "erro"], [new RateLimitError(429), "erro"], [new AuthenticationError(401, "sk-ant-segredo"), "erro"]]) {
    const c = await monta({ respostas: [r], rpc: rasc() }); const t = await (await c.sugere({ tel: "32999990000" })).text(); const j = JSON.parse(t); assert.equal(j.situacao, s); assert.equal(j.texto, null); assert.ok(j.motivo); assert.doesNotMatch(t, /sk-ant|não mostrar/);
  }
});
test("sugestão: pedir outra mostra a anterior para a IA", async () => {
  const c = await monta({ respostas: [fala('{"acao":"responder","texto":"b","motivo":""}')], rpc: rasc({ anterior: "Texto antigo" }) }); await c.sugere({ tel: "32999990000", nova: true });
  assert.equal(c.chamadas[0][1].p_nova, true); assert.match(c.pedidosIA[0].messages[0].content, /Texto antigo/);
});
