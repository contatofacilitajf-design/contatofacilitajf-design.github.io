// Conversa com a LIA. Só a administração usa.
// POST { pergunta } com o login do painel -> { id, resposta, consultas }
// POST { rascunho: { tel, nova } } -> { situacao, id, texto, motivo }: sugestão de resposta para uma conversa do WhatsApp. Não envia nada.
// POST { responder: { tel } } com x-chave, só para o robô do WhatsApp -> { situacao, texto, motivo, entendido }. Quem envia é o robô; se não vier "pronto", ele segue as regras dele.
// Toda leitura e gravação passa pelas funções lia_* do banco. No painel, com o login de quem perguntou: elas conferem a permissão, a pausa e o limite de gasto.
// A chave de serviço lê a chave da IA e atende o robô, só pelas funções lia_responde_*. A chave da IA nunca volta para a tela nem para o registro.
import { createClient } from "jsr:@supabase/supabase-js@2";
import Anthropic from "npm:@anthropic-ai/sdk@1.25.0";
import { FERRAMENTAS, FORMATO_WHATSAPP, FORMATO_WHATSAPP_DIRETO, GUIA, GUIA_WHATSAPP, GUIA_WHATSAPP_DIRETO, NOME_CONSULTA, PRECO } from "./guia.ts";

const CORS = { "Access-Control-Allow-Origin": "https://facilitajf.com.br", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (s: number, o: unknown) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json", ...CORS } });
const RODADAS = 8, TEMPO_TOTAL = 125_000, MAX_RESULTADO = 40_000;
const servico = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

type Banco = (nome: string, args?: Record<string, unknown>) => Promise<unknown>;
type Entrada = Record<string, unknown>;
const texto = (v: unknown) => typeof v === "string" ? v : "";

// Cada ferramenta vira uma função controlada do banco. Não existe caminho para comando livre.
async function executar(rpc: Banco, nome: string, e: Entrada): Promise<unknown> {
  switch (nome) {
    case "analisar": return await rpc("lia_analise", { p_dias: Number.isInteger(e.dias) ? e.dias : 30 });
    case "ver_operacao": {
      const [p, c] = await Promise.all([rpc("lia_painel"), rpc("lia_central")]) as [Record<string, any>, Record<string, any>];
      const aberto = (x: { situacao: string }) => x.situacao === "aberto" || x.situacao === "aberta" || x.situacao === "pendente";
      return { achados: p.achados.filter(aberto), tarefas: p.tarefas.filter(aberto), aprovacoes_pendentes: p.aprovacoes.filter(aberto), metas: p.metas, integracoes: p.integracoes,
        sugestoes: c.sugestoes.slice(0, 25).map((s: Record<string, unknown>) => ({ titulo: s.titulo, motivo: s.motivo, prioridade: s.prioridade, tipo_alvo: s.alvo_tipo, id: s.alvo_id, desde: s.desde })) };
    }
    case "buscar": return await rpc("lia_buscar", { p_texto: texto(e.texto) });
    case "ver_ficha": return await rpc("lia_ficha", { p_tipo: texto(e.tipo), p_id: texto(e.id) });
    case "criar_tarefa": return { tarefa: await rpc("lia_tarefa_criar", { p_titulo: texto(e.titulo), p_detalhe: texto(e.detalhe), p_prioridade: e.prioridade ?? 2, p_vence: /^\d{4}-\d{2}-\d{2}$/.test(texto(e.vence)) ? e.vence : null, p_origem: "lia" }) };
    case "guardar_memoria": return { memoria: await rpc("lia_memoria_salvar", { p_tema: texto(e.tema), p_texto: texto(e.texto), p_origem: "lia" }) };
    case "propor_acao": return { pedido: await rpc("lia_aprovacao_pedir", { p_acao: texto(e.acao), p_valor: e.acao === "campanha_rascunho" ? e.campanha ?? {} : texto(e.valor), p_motivo: texto(e.motivo), p_origem: "lia" }), situacao: "esperando a aprovação da pessoa; nada foi executado" };
    default: throw new Error("consulta desconhecida");
  }
}

function custo(modelo: string, u: Anthropic.Beta.BetaUsage): number {
  const [ent, sai, le, gr] = PRECO[modelo] ?? [5, 25, 0.5, 6.25]; // modelo reserva: conta pelo preço mais alto
  const lido = u.cache_read_input_tokens ?? 0, gravado = u.cache_creation_input_tokens ?? 0;
  const vezes = modelo === "claude-haiku-5-5" && u.input_tokens + lido + gravado > 100_000 ? 5 : 1;
  return vezes * (u.input_tokens * ent + u.output_tokens * sai + lido * le + gravado * gr) / 1e6;
}

function erroParaPessoa(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return "A chave da inteligência artificial não foi aceita. Confira em Ajustes.";
  if (e instanceof Anthropic.RateLimitError) return "A inteligência artificial está com muito movimento. Tente de novo em alguns minutos.";
  if (e instanceof Anthropic.BadRequestError && /credit|billing/i.test(e.message)) return "A conta da inteligência artificial está sem crédito. Adicione crédito na conta da Anthropic.";
  if (e instanceof Anthropic.APIConnectionTimeoutError) return "A resposta demorou demais. Tente uma pergunta mais curta.";
  return "A inteligência artificial não respondeu agora. Nada foi alterado. Tente de novo.";
}

const chaveIA = async () => texto((await servico.from("config").select("valor").eq("chave", "lia_api_key").maybeSingle()).data?.valor);

// Sugestão de resposta. O banco decide se cabe uma, monta o contexto sem telefone, documento ou e-mail e confere o texto antes de mostrar.
type Inicio = { situacao: string; id: number; modelo: string; anterior: string | null; aprovadas: string[]; memoria: string[]; contexto: unknown };
async function rascunho(rpc: Banco, tel: string, nova: boolean, direto = false): Promise<Response> {
  let ini: Inicio;
  try { ini = await rpc(direto ? "lia_responde_inicio" : "lia_rascunho_inicio", direto ? { p_tel: tel } : { p_tel: tel, p_nova: nova }) as Inicio; }
  catch (e) { const m = (e as Error).message; return json(/permiss|JWT/i.test(m) ? 403 : 409, { erro: m }); }
  if (ini.situacao !== "novo") return json(200, ini);
  let gasto = 0, usos = {}, entendido: unknown = null;
  const grava = async (situacao: string, extra: Record<string, unknown> = {}) => json(200, { ...await rpc(direto ? "lia_responde_grava" : "lia_rascunho_grava", { p_id: ini.id, p_situacao: situacao, p_custo: Number(gasto.toFixed(6)), p_modelo: ini.modelo, p_usos: usos, ...extra }) as object, ...(entendido ? { entendido } : {}) });
  try {
    const ia = new Anthropic({ apiKey: await chaveIA(), maxRetries: direto ? 0 : 1 });
    const system: Anthropic.Beta.BetaTextBlockParam[] = [{ type: "text", text: (direto ? GUIA_WHATSAPP_DIRETO : GUIA_WHATSAPP) + "\n\n# Respostas aprovadas\n" + ini.aprovadas.map((r) => "- " + r).join("\n"), cache_control: { type: "ephemeral" } }];
    if (ini.memoria.length) system.push({ type: "text", text: "# Decisões guardadas pela administração\n" + ini.memoria.map((m) => "- " + m).join("\n") });
    const agora = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "full", timeStyle: "short" });
    const r = await ia.beta.messages.create({
      model: ini.modelo, max_tokens: 4000, system, output_config: { effort: direto ? "low" : "medium", format: { type: "json_schema", schema: direto ? FORMATO_WHATSAPP_DIRETO : FORMATO_WHATSAPP } },
      messages: [{ role: "user", content: `Agora: ${agora}, horário de Brasília.\n<contexto>\n${JSON.stringify(ini.contexto)}\n</contexto>${ini.anterior ? `\nA administração não gostou desta sugestão e quer outra, diferente:\n<anterior>${ini.anterior}</anterior>` : ""}\nEscreva a próxima resposta da Facilita JF.` }],
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
    }, { timeout: direto ? 20_000 : 60_000 });
    gasto = custo(r.model, r.usage); usos = { entrada: r.usage.input_tokens, saida: r.usage.output_tokens, cache_lido: r.usage.cache_read_input_tokens ?? 0, cache_gravado: r.usage.cache_creation_input_tokens ?? 0 };
    if (r.stop_reason === "refusal") return await grava("humano", { p_motivo: "A LIA não escreveu uma resposta para este assunto." });
    let j: { acao?: unknown; texto?: unknown; motivo?: unknown; entendido?: unknown } = {};
    if (r.stop_reason === "end_turn") try { j = JSON.parse(r.content.flatMap((b) => b.type === "text" ? [b.text] : []).join("")); } catch { /* resposta fora do formato: cai no erro abaixo */ }
    if (direto) entendido = j.entendido ?? null;
    if (j.acao === "humano") return await grava("humano", { p_motivo: texto(j.motivo) || "A LIA prefere que você responda." });
    if (j.acao === "responder") return await grava("pronto", { p_texto: texto(j.texto) });
    console.error("lia rascunho", ini.id, "parou em " + r.stop_reason); return await grava("erro", { p_erro: "A sugestão veio incompleta. Tente de novo." });
  } catch (e) {
    console.error("lia rascunho", ini.id, e instanceof Anthropic.APIError ? `api ${e.status} ${e.type ?? ""}` : (e as Error).message);
    try { return await grava("erro", { p_erro: erroParaPessoa(e) }); } catch { return json(502, { erro: erroParaPessoa(e) }); }
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const doRobo = req.headers.get("x-chave");
  if (doRobo !== null) {
    const certa = texto((await servico.from("config").select("valor").eq("chave", "chave_interna").maybeSingle()).data?.valor);
    if (req.method !== "POST" || !certa || doRobo !== certa) return json(401, { erro: "sem permissão" });
    const tel = texto((await req.json().catch(() => null))?.responder?.tel);
    if (!/^\d{10,13}$/.test(tel)) return json(400, { erro: "Conversa inválida." });
    return await rascunho(async (nome, args) => { const { data, error } = await servico.rpc(nome, args); if (error) throw new Error(error.message); return data; }, tel, false, true);
  }
  const login = req.headers.get("authorization") ?? "";
  if (req.method !== "POST" || !/^Bearer .+/.test(login)) return json(401, { erro: "sem permissão" });
  let pergunta = "", pedido: { tel?: unknown; nova?: unknown } | null = null;
  try { const b = await req.json(); pergunta = texto(b?.pergunta).trim(); pedido = b?.rascunho ?? null; } catch { /* corpo inválido: cai na recusa abaixo */ }
  if (pedido && !/^\d{10,13}$/.test(texto(pedido.tel))) return json(400, { erro: "Conversa inválida." });
  if (!pedido && (!pergunta || pergunta.length > 2000)) return json(400, { erro: "Escreva uma pergunta de até 2.000 letras." });

  const comLogin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false }, global: { headers: { Authorization: login } } });
  const rpc: Banco = async (nome, args) => { const { data, error } = await comLogin.rpc(nome, args); if (error) throw new Error(error.message); return data; };
  if (pedido) return await rascunho(rpc, texto(pedido.tel), pedido.nova === true);

  let ini: { id: number; limite: number; gasto: number; modelo: string; conversa: { pergunta: string; resposta: string }[]; memoria: { tema: string; texto: string }[] };
  try { ini = await rpc("lia_chat_inicio", { p_pergunta: pergunta }) as typeof ini; }
  catch (e) { const m = (e as Error).message; return json(/permiss|JWT/i.test(m) ? 403 : 409, { erro: m }); }

  const comeco = Date.now(), usos = { rodadas: 0, entrada: 0, saida: 0, cache_lido: 0, cache_gravado: 0 }, consultas: { nome: string; ok: boolean }[] = [];
  let gasto = 0;
  const grava = (situacao: string, extra: Record<string, unknown> = {}) => rpc("lia_chat_grava", { p_id: ini.id, p_situacao: situacao, p_custo: Number(gasto.toFixed(6)), p_modelo: ini.modelo, p_consultas: consultas, p_usos: usos, ...extra });
  const falha = async (msg: string, detalhe: string) => { console.error("lia", ini.id, detalhe); await grava("erro", { p_erro: msg }).catch((e) => console.error("lia gravar", (e as Error).message)); return json(502, { erro: msg }); };

  try {
    const chave = await chaveIA();
    if (!chave) return await falha("Falta guardar a chave da inteligência artificial em Ajustes.", "sem chave");
    const ia = new Anthropic({ apiKey: chave, maxRetries: 1 });
    const agora = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "full", timeStyle: "short" });
    const system: Anthropic.Beta.BetaTextBlockParam[] = [{ type: "text", text: GUIA, cache_control: { type: "ephemeral" } }];
    if (ini.memoria.length) system.push({ type: "text", text: "# Memória guardada pela administração\n" + ini.memoria.map((m) => `- (${m.tema}) ${m.texto}`).join("\n") });
    const messages: Anthropic.Beta.BetaMessageParam[] = ini.conversa.flatMap((c) => [{ role: "user" as const, content: c.pergunta }, { role: "assistant" as const, content: c.resposta || "(sem resposta)" }]);
    messages.push({ role: "user", content: `[Agora: ${agora}, horário de Brasília]\n${pergunta}` });

    for (let rodada = 1; rodada <= RODADAS; rodada++) {
      const resta = TEMPO_TOTAL - (Date.now() - comeco);
      if (resta < 8_000) return await falha("A resposta demorou demais. Tente uma pergunta mais curta.", "tempo");
      // na última rodada, ou perto do limite do dia, ela responde com o que já consultou
      const fecha = rodada === RODADAS || ini.gasto + gasto >= ini.limite * 0.9 || resta < 40_000;
      const r = await ia.beta.messages.create({
        model: ini.modelo, max_tokens: 6000, system, messages, tools: FERRAMENTAS, tool_choice: { type: fecha ? "none" : "auto" }, output_config: { effort: "medium" },
        betas: ["server-side-fallback-2026-07-01"], fallbacks: "default", cache_control: { type: "ephemeral" },
      }, { timeout: Math.min(resta, 100_000) });
      gasto += custo(r.model, r.usage);
      usos.rodadas++; usos.entrada += r.usage.input_tokens; usos.saida += r.usage.output_tokens; usos.cache_lido += r.usage.cache_read_input_tokens ?? 0; usos.cache_gravado += r.usage.cache_creation_input_tokens ?? 0;

      if (r.stop_reason === "tool_use") {
        await grava("pensando"); // o gasto fica registrado mesmo se a função cair no meio
        messages.push({ role: "assistant", content: r.content });
        const pedidos = r.content.filter((b) => b.type === "tool_use");
        const resultados = await Promise.all(pedidos.map(async (b): Promise<Anthropic.Beta.BetaToolResultBlockParam> => {
          try {
            const saida = JSON.stringify(await executar(rpc, b.name, (b.input ?? {}) as Entrada));
            consultas.push({ nome: NOME_CONSULTA[b.name] ?? b.name, ok: true });
            return { type: "tool_result", tool_use_id: b.id, content: saida.length > MAX_RESULTADO ? saida.slice(0, MAX_RESULTADO) + " [cortado: peça um período ou uma busca menor]" : saida };
          } catch (e) {
            consultas.push({ nome: NOME_CONSULTA[b.name] ?? b.name, ok: false });
            return { type: "tool_result", tool_use_id: b.id, is_error: true, content: "Não deu certo: " + (e as Error).message };
          }
        }));
        messages.push({ role: "user", content: resultados });
        continue;
      }
      if (r.stop_reason === "pause_turn") { messages.push({ role: "assistant", content: r.content }); continue; }
      if (r.stop_reason === "refusal") return await falha("A inteligência artificial não respondeu a essa pergunta. Tente escrever de outro jeito.", "recusa");
      let resposta = r.content.flatMap((b) => b.type === "text" ? [b.text] : []).join("\n").trim();
      if (!resposta || (r.stop_reason !== "end_turn" && r.stop_reason !== "max_tokens")) return await falha("A resposta veio incompleta. Tente de novo.", "parou em " + r.stop_reason);
      if (r.stop_reason === "max_tokens") resposta += "\n\n(A resposta foi cortada por ser longa. Peça para continuar.)";
      await grava("pronta", { p_resposta: resposta });
      return json(200, { id: ini.id, resposta, consultas });
    }
    return await falha("Não consegui concluir. Tente uma pergunta mais direta.", "rodadas");
  } catch (e) {
    return await falha(erroParaPessoa(e), e instanceof Anthropic.APIError ? `api ${e.status} ${e.type ?? ""}` : (e as Error).message);
  }
});
