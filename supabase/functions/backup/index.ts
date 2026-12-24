// Backup semanal do banco da Facilita JF, em partes pequenas (cada chamada faz até 5.000 linhas de uma tabela).
// Quem dispara é a função SQL public.backup_semanal(), pelo agendador, com x-chave = config.chave_interna.
// POST ?tabela=T&parte=N&pasta=AAAA-MM-DD -> grava backups/<pasta>/<T>-<N>.json.gz (bucket PRIVADO)
// POST ?acao=limpar                         -> mantém só as 8 pastas mais novas
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
// tabela -> coluna de ordenação (a chave primária). "config" não entra: guarda chaves secretas.
const PERMITIDAS: Record<string, string> = {
  leads: "id", historico: "id", mensagens: "id", envios: "id", pedido_ofertas: "id", servicos_prestador: "id", prestador_perfil: "lead_id", prestador_acesso: "user_id",
  perfis: "id", pagamentos: "id", eventos_cakto: "id", faturas: "id", gastos: "id", emails: "id", posts: "id", faq: "id", faq_pendentes: "id", status_antigo: "id", auditoria: "id",
  conversa_cliente: "tel", contas_pagar: "id", indicacoes: "id", fichas: "id", crm_contatos: "id", crm_campanhas: "id", crm_campanha_contatos: "id", crm_interacoes: "id",
  contatos_divulgacao: "tel", fotos_whatsapp: "id", modelos_whatsapp: "nome", servico_situacoes: "id", whatsapp_reenvios: "id", cobranca_robo_livre: "lead_id",
  lia_regras: "tipo", lia_acoes: "id", lia_tarefas: "id", lia_memoria: "id", lia_metas: "chave", lia_aprovacoes: "id", lia_atividades: "id", lia_achados: "chave", lia_relatorios: "id", lia_conversa: "id",
};
const POR_PARTE = 5000, MANTER = 8;
const json = (s: number, o: unknown) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const { data: ch } = await sb.from("config").select("valor").eq("chave", "chave_interna").maybeSingle();
  if (!ch?.valor || req.headers.get("x-chave") !== ch.valor) return json(401, { erro: "sem permissão" });
  const u = new URL(req.url);

  if (u.searchParams.get("acao") === "limpar") {
    const { data: itens } = await sb.storage.from("backups").list("", { limit: 1000 });
    const pastas = (itens || []).map((x) => x.name).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)).sort().reverse();
    for (const velha of pastas.slice(MANTER)) {
      const { data: arqs } = await sb.storage.from("backups").list(velha, { limit: 1000 });
      if (arqs?.length) await sb.storage.from("backups").remove(arqs.map((a) => `${velha}/${a.name}`));
    }
    return json(200, { mantidas: pastas.slice(0, MANTER), removidas: pastas.slice(MANTER) });
  }

  const tabela = u.searchParams.get("tabela") || "", parte = Number(u.searchParams.get("parte") || 0);
  const pasta = /^\d{4}-\d{2}-\d{2}$/.test(u.searchParams.get("pasta") || "") ? u.searchParams.get("pasta")! : new Date().toISOString().slice(0, 10);
  // tabelas criadas depois ficam em backup_extra (tabela, colunas da chave primária), que só o banco preenche
  let ordem = Object.hasOwn(PERMITIDAS, tabela) ? PERMITIDAS[tabela] : "";
  if (!ordem && tabela && tabela !== "config") ordem = (await sb.from("backup_extra").select("ordem").eq("tabela", tabela).maybeSingle()).data?.ordem || "";
  if (!ordem || !Number.isInteger(parte) || parte < 0) return json(400, { erro: "tabela ou parte inválida" });
  try {
    const linhas: unknown[] = [];
    for (let de = parte * POR_PARTE; de < (parte + 1) * POR_PARTE; de += 1000) {
      const { data, error } = await ordem.split(",").reduce((q: any, col) => q.order(col), sb.from(tabela).select("*")).range(de, de + 999);
      if (error) throw error;
      linhas.push(...(data || []));
      if (!data || data.length < 1000) break;
    }
    const corpo = new Blob([JSON.stringify(linhas)]).stream().pipeThrough(new CompressionStream("gzip"));
    const arquivo = await new Response(corpo).blob();
    const { error } = await sb.storage.from("backups").upload(`${pasta}/${tabela}-${String(parte).padStart(2, "0")}.json.gz`, arquivo, { contentType: "application/gzip", upsert: true });
    if (error) throw error;
    return json(200, { pasta, tabela, parte, linhas: linhas.length, bytes: arquivo.size });
  } catch (e) {
    const msg = String((e as Error).message || e).slice(0, 200);
    await sb.from("emails").insert({ tipo: "admin_alerta", para: "contatofacilitajf@gmail.com", extra: { evento: "Backup semanal com erro", texto: `${tabela} parte ${parte}: ${msg}` } });
    return json(500, { erro: msg });
  }
});
