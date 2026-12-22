// Portal do prestador da Facilita JF (facilitajf.com.br/portal/). Entrada com e-mail e senha.
// A conta é criada na aprovação (função sequencia-email) com senha provisória; na 1ª entrada o prestador cria a senha dele.
// POST ?acao=ver      (Authorization: Bearer <sessão do prestador>)          -> etapas, perfil, fotos
// POST ?acao=salvar   (Authorization: Bearer <sessão>) {campos}               -> salva o perfil (vai para revisão)
// POST ?acao=esqueci  {email}                                                 -> manda um link para criar uma senha nova (a senha atual continua valendo até lá)
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const BUCKET = "fotos-prestadores";
const ORIGENS = ["https://facilitajf.com.br", "https://www.facilitajf.com.br", "https://contatofacilitajf-design.github.io"];
const ATIVOS = ["assinou", "nosite"];
const LIBERADOS = ["aprovado", ...ATIVOS];
const FROM = "Facilita JF <contato@facilitajf.com.br>";
const PORTAL = "https://facilitajf.com.br/portal/";
function cors(req: Request) {
  const o = req.headers.get("origin") || "";
  return { "Access-Control-Allow-Origin": ORIGENS.includes(o) ? o : ORIGENS[0], "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Vary": "Origin" };
}
const resp = (req: Request, s: number, o: unknown) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json", ...cors(req) } });
const txt = (v: unknown, max: number) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, max);
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const hojeBR = () => new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const urlFoto = (p: string) => p ? (/^https?:/.test(p) ? p : sb.storage.from(BUCKET).getPublicUrl(p).data.publicUrl) : "";
async function cfg(): Promise<Record<string, string>> {
  const { data } = await sb.from("config").select("chave,valor");
  return Object.fromEntries((data || []).map((x: any) => [x.chave, x.valor]));
}

// sessão do prestador -> cadastro dele
async function doLogin(req: Request) {
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) return null;
  const { data: u } = await sb.auth.getUser(jwt);
  if (!u?.user) return null;
  const { data: A } = await sb.from("prestador_acesso").select("lead_id").eq("user_id", u.user.id).maybeSingle();
  if (!A) return { user: u.user, L: null };
  const { data: L } = await sb.from("leads").select("id,nome,primeiro,tel,email,sub,bairro,status,ficha,anotacao,pag_token").eq("id", A.lead_id).is("apagado_em", null).maybeSingle();
  return { user: u.user, L };
}
function etapas(L: any, P: any) {
  const pago = ATIVOS.includes(L.status);
  const dados = !!(P && P.nome_exibicao && P.servicos && P.bairros && P.dias && P.horarios && P.sobre);
  const fotos = !!(P && P.foto_url && Array.isArray(P.fotos) && P.fotos.length >= 3);
  return { aprovado: true, pago, dados, fotos, noSite: L.status === "nosite" };
}

// ---------- esqueci a senha ----------
// Manda um link de uso único. A senha atual não muda até a pessoa criar a nova, então ninguém tranca a conta de outra pessoa.
async function esqueci(emailIn: string) {
  const email = String(emailIn || "").trim().toLowerCase();
  if (!/^[^@\s%*,()]+@[^@\s%*,()]+\.[^@\s%*,()]+$/.test(email)) return;
  const desde = new Date(Date.now() - 24 * 3600e3).toISOString();
  const { count } = await sb.from("emails").select("id", { count: "exact", head: true }).eq("tipo", "senha_portal").eq("para", email).gte("criado", desde);
  if ((count || 0) >= 3) return;
  const { data: L } = await sb.from("leads").select("id,primeiro,status").ilike("email", email.replace(/[\\_]/g, "\\$&")).in("status", LIBERADOS).is("apagado_em", null).limit(1).maybeSingle();
  if (!L) return;
  const { data: A } = await sb.from("prestador_acesso").select("user_id").eq("lead_id", L.id).maybeSingle();
  if (!A) return;
  // todo acesso tem uma linha em perfis; só a administração e a equipe ficam de fora
  const { data: perfil, error: ePerfil } = await sb.from("perfis").select("papel").eq("id", A.user_id).maybeSingle();
  if (ePerfil) throw ePerfil;
  if (perfil && ["admin", "equipe"].includes(perfil.papel)) return;
  const { data: conta, error: eConta } = await sb.auth.admin.getUserById(A.user_id);
  if (eConta) throw eConta;
  if (String(conta?.user?.email || "").toLowerCase() !== email) return; // o link só vai para o e-mail da própria conta
  const { data: g, error } = await sb.auth.admin.generateLink({ type: "recovery", email });
  if (error) throw error;
  const link = `${PORTAL}#recuperar=${encodeURIComponent(g.properties.hashed_token)}`;
  const c = await cfg(); const key = Deno.env.get("RESEND_API_KEY") || c.resend_api_key;
  const nome = String(L.primeiro || "").trim();
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#eef2ff;font-family:Arial,Helvetica,sans-serif;color:#1f2937"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:20px;overflow:hidden">
<tr><td align="center" style="padding:22px"><img src="https://facilitajf.com.br/logo-email.png" width="160" alt="Facilita JF" style="display:block;border:0;width:160px;height:auto"></td></tr>
<tr><td style="padding:0 28px 8px;font-size:16px;line-height:1.6"><h1 style="font-size:22px;margin:0 0 12px">Crie uma senha nova</h1><p>${nome ? "Oi, " + esc(nome) + "!" : "Olá!"} Você pediu para trocar a senha do seu portal de prestador. Toque no botão e escolha a senha nova.</p></td></tr>
<tr><td align="center" style="padding:8px 28px 26px"><a href="${link}" style="background:#FF8A00;color:#fff;text-decoration:none;font-weight:700;font-size:17px;padding:15px 30px;border-radius:14px;display:inline-block">Criar minha senha nova →</a><p style="font-size:13px;color:#6b7280">O link vale por pouco tempo e só funciona uma vez.<br>Não foi você? Ignore este e-mail: sua senha continua a mesma.</p></td></tr></table></td></tr></table></body></html>`;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [email], subject: "Crie uma senha nova para o portal Facilita JF", html, text: `Você pediu para trocar a senha do portal Facilita JF.\nCrie a senha nova aqui: ${link}\nO link vale por pouco tempo e só funciona uma vez. Não foi você? Ignore: sua senha continua a mesma.` }) });
  await sb.from("emails").insert({ tipo: "senha_portal", para: email, lead_id: L.id, situacao: r.ok ? "enviado" : "falhou", enviado_em: r.ok ? new Date().toISOString() : null, erro: r.ok ? null : (await r.text()).slice(0, 300) });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return resp(req, 405, { erro: "Use POST." });
  const acao = new URL(req.url).searchParams.get("acao") || "";
  const b: any = await req.json().catch(() => ({}));
  try {
    if (acao === "esqueci") { try { await esqueci(b.email); } catch (e) { console.error("esqueci", e); } return resp(req, 200, { ok: true }); } // sempre "ok": não revela quem tem conta
    const S = await doLogin(req);
    if (!S) return resp(req, 401, { erro: "login" });
    if (!S.L) return resp(req, 200, { erro: "sem_cadastro" });
    const L = S.L;
    if (!LIBERADOS.includes(L.status)) return resp(req, 200, { erro: "analise", primeiro: L.primeiro || "" });
    const { data: P0 } = await sb.from("prestador_perfil").select("*").eq("lead_id", L.id).maybeSingle();
    const fi = L.ficha || {}, F = fi.formulario || {};
    if (acao === "ver") {
      const P = P0 || {};
      return resp(req, 200, {
        ok: true, primeiro: L.primeiro || String(L.nome || "").split(/\s+/)[0] || "", tel: L.tel || "", status: L.status, pagar: L.pag_token || "",
        trocar_senha: !!S.user.user_metadata?.trocar_senha, etapas: etapas(L, P0),
        perfil: {
          nome_exibicao: P.nome_exibicao || "", servicos: P.servicos || fi.servicos || F["Serviços"] || L.sub || "", bairros: P.bairros || fi.bairros || F["Atende"] || L.bairro || "",
          dias: P.dias || "", horarios: P.horarios || "", sobre: P.sobre || F["Sobre o trabalho"] || "", faixa_preco: P.faixa_preco || "",
        },
        foto: urlFoto(P.foto_url || ""), fotos: ((P.fotos as string[]) || []).map(urlFoto), revisado: !!P.revisado,
      });
    }
    if (acao === "salvar") {
      const campos = {
        nome_exibicao: txt(b.nome_exibicao, 60), servicos: txt(b.servicos, 300), bairros: txt(b.bairros, 300), dias: txt(b.dias, 80),
        horarios: txt(b.horarios, 80), sobre: txt(b.sobre, 800), faixa_preco: txt(b.faixa_preco, 120),
      };
      if (!campos.nome_exibicao || !campos.servicos || !campos.bairros) return resp(req, 400, { erro: "Preencha pelo menos o nome, os serviços e os bairros." });
      const { error } = await sb.from("prestador_perfil").upsert({ lead_id: L.id, ...campos, whatsapp: L.tel || null, email: L.email || null, atualizado: new Date().toISOString(), revisado: false }, { onConflict: "lead_id" });
      if (error) throw error;
      if (!String(L.anotacao || "").includes("Perfil preenchido no portal em " + hojeBR()))
        await sb.from("leads").update({ anotacao: ((L.anotacao ? L.anotacao + " | " : "") + "Perfil preenchido no portal em " + hojeBR()).slice(0, 2000) }).eq("id", L.id);
      const { data: P } = await sb.from("prestador_perfil").select("*").eq("lead_id", L.id).maybeSingle();
      return resp(req, 200, { ok: true, etapas: etapas(L, P) });
    }
    return resp(req, 400, { erro: "ação desconhecida" });
  } catch (e) { console.error(e); return resp(req, 500, { erro: "Algo deu errado. Tente de novo em alguns minutos." }); }
});
