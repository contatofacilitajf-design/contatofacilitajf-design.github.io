// A administração aprova uma sugestão da LIA e o robô envia pelo WhatsApp.
// POST { chave, texto } com o login do painel -> { ok, erro? }
// O banco (lia_enviar_inicio) confere a permissão, a pausa e o limite, impede envio repetido e escolhe entre texto livre e modelo aprovado.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = { "Access-Control-Allow-Origin": "https://facilitajf.com.br", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (s: number, o: unknown) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json", ...CORS } });
const URL_SB = Deno.env.get("SUPABASE_URL")!, META = Deno.env.get("META_WA_TOKEN") || "";
const sb = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
type Envio = { id: number; via: "texto" | "modelo"; texto: string; tel: string; lead_id: string | null; modelo?: string; params?: string[] };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const login = req.headers.get("authorization") ?? "";
  if (req.method !== "POST" || !/^Bearer .+/.test(login)) return json(401, { erro: "sem permissão" });
  const b = await req.json().catch(() => null);
  if (typeof b?.chave !== "string" || typeof b?.texto !== "string") return json(400, { erro: "Pedido inválido." });

  const { data: cs, error: ec } = await sb.from("config").select("chave,valor").in("chave", ["meta_phone_number_id", "meta_idioma"]);
  const c = Object.fromEntries((cs ?? []).map((x) => [x.chave, x.valor]));
  if (ec || !META || !c.meta_phone_number_id) return json(503, { erro: "O WhatsApp não está configurado. Nada foi enviado." });

  const comLogin = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false }, global: { headers: { Authorization: login } } });
  const { data, error } = await comLogin.rpc("lia_enviar_inicio", { p_chave: b.chave, p_texto: b.texto });
  if (error) return json(/permiss|JWT/i.test(error.message) ? 403 : 409, { erro: error.message });
  const e = data as Envio;
  const marca = async (envio: string) => { const { error: x } = await sb.from("lia_acoes").update({ envio }).eq("id", e.id); if (x) console.error("lia-enviar marcar", e.id, x.message); };

  const corpo = e.via === "modelo"
    ? { type: "template", template: { name: e.modelo, language: { code: c.meta_idioma || "pt_BR" }, components: [{ type: "body", parameters: (e.params ?? []).map((text) => ({ type: "text", text })) }] } }
    : { type: "text", text: { body: e.texto } };
  let ok = false, txt = "", ext: string | null = null;
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${c.meta_phone_number_id}/messages`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + META }, body: JSON.stringify({ messaging_product: "whatsapp", to: "55" + e.tel, ...corpo }), signal: AbortSignal.timeout(25_000) });
    ok = r.ok; txt = await r.text();
    try { ext = JSON.parse(txt)?.messages?.[0]?.id ?? null; } catch { /* sem id */ }
  } catch (x) { // sem resposta da Meta: pode ter saído, então não libera para enviar de novo
    console.error("lia-enviar", e.id, (x as Error).message); await marca("incerto");
    return json(200, { ok: false, incerto: true, erro: "O WhatsApp não confirmou o envio. Confira a conversa antes de mandar de novo." });
  }
  const { error: em } = await sb.from("mensagens").insert({ lead_id: e.lead_id, telefone: e.tel, direcao: "enviada", tipo: e.via === "modelo" ? "modelo" : "texto", modelo: e.modelo ?? null, texto: e.texto, situacao: ok ? "enviada" : "falhou", erro: ok ? null : txt.slice(0, 500), id_externo: ext, bruto: { lia_acao: e.id }, enviado: new Date().toISOString() });
  if (em) console.error("lia-enviar registrar", e.id, em.message);
  await marca(ok ? "enviada" : "falhou");
  if (ok) return json(200, { ok: true });
  console.error("lia-enviar", e.id, txt.slice(0, 300));
  return json(200, { ok: false, erro: /132001|1320\d\d/.test(txt) ? "A Meta não aceitou o modelo desta mensagem. Nada foi enviado." : /131047|re-engage/i.test(txt) ? "Passou de 24 horas desde a última mensagem da pessoa. Atualize a página e aprove de novo." : "O WhatsApp recusou o envio. Nada foi enviado." });
});
