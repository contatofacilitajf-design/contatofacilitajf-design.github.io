"use strict";
/* ---------- Auditoria de contatos (Valida JF) ----------
   Só lê os resultados do Valida JF. Esta tela não envia mensagem nem altera telefone ou e-mail. */
const VJ_GERAL = { APROVADO: ["Aprovado", "verde"], APROVADO_COM_RESSALVA: ["Aprovado com ressalva", "azul"], PENDENTE: ["Pendente", "amarelo"], REPROVADO: ["Reprovado", "vermelho"], DUPLICADO: ["Duplicado", "cinza"], BLOQUEADO: ["Bloqueado", "vermelho"] };
const VJ_TEL = { VALIDO: ["Formato válido", "verde"], INVALIDO: ["Inválido", "vermelho"], INCOMPLETO: ["Incompleto", "vermelho"], DUPLICADO: ["Duplicado", "cinza"], FIXO: ["Possível fixo", "amarelo"], AUSENTE: ["Sem telefone", "cinza"] };
const VJ_WA = { CONFIRMADO: ["Confirmado", "verde"], NAO_CONFIRMADO: ["Não confirmado", "vermelho"], NAO_VERIFICADO: ["Não verificado", "amarelo"], NUMERO_INVALIDO: ["Número inválido", "vermelho"], ERRO: ["Erro no envio", "amarelo"] };
const VJ_EMAIL = { ENTREGUE: ["Já recebeu e-mail", "verde"], MX_CONFIGURADO: ["Domínio recebe e-mail (MX)", "azul"], NAO_VERIFICADO: ["Não verificado", "amarelo"], AUSENTE: ["Sem e-mail", "cinza"], INVALIDO: ["Formato inválido", "vermelho"], VOLTOU: ["Voltou", "vermelho"], RECLAMOU: ["Marcou como spam", "vermelho"],
 DUPLICADO: ["Duplicado", "cinza"], DOMINIO_SUSPEITO: ["Domínio suspeito", "vermelho"], DESCARTAVEL: ["Possível descartável", "vermelho"], DOMINIO_INEXISTENTE: ["Domínio inexistente", "vermelho"], SEM_MX: ["Sem MX", "vermelho"] };
const VJ_FONTE = { leads: "Cadastro", agenda: "Agenda", crm: "CRM" };
const VJ_FILTROS = [["todos", "Todos"], ["aprovados", "Aprovados"], ["ressalva", "Com ressalva"], ["pendentes", "Pendentes"], ["invalidos", "Inválidos"], ["wa_sim", "WhatsApp confirmado"], ["wa_nao", "WhatsApp não confirmado"], ["wa_falha", "Com falha na Meta"], ["email_ruim", "E-mail inválido"], ["duplicados", "Duplicados"], ["bloqueados", "Bloqueados"]];
/* o que fazer com cada recusa da Meta */
const VJ_CAUSA = { 131026: ["Provavelmente sem WhatsApp", "Usar e-mail ou ligação. O número sai das campanhas."], 131042: ["Cobrança da conta na Meta", "Não é problema do número."], 131047: ["Passou das 24 horas", "Só com modelo aprovado."], 131048: ["Limite de envio por qualidade", "Mandar menos por dia. Não é problema do número."],
 131049: ["A Meta segurou a propaganda", "Esperar 1 ou 2 dias antes de tentar de novo."], 130472: ["Número em teste da Meta", "Não recebe propaganda, mas pode conversar se escrever primeiro."], 132001: ["Modelo de mensagem não encontrado", "Conferir o nome do modelo."] };
const vjPill = (m, k) => { const x = m[k] || [k || "—", "cinza"]; return pill(x[0], x[1]); };
const vjMascTel = (t) => { const d = soDig(t); return d.length >= 8 ? "(" + d.slice(0, 2) + ") *****-" + d.slice(-4) : d ? "****" : ""; };
const vjMascEmail = (e) => { const [a, b] = String(e || "").split("@"); return b ? a.slice(0, 2) + "***@" + b : ""; };
const vjPct = (a, b) => b ? (100 * a / b).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%" : "—";

TELAS.auditoria = async (c) => {
 const R = await q(sb.rpc("valida_resumo"));
 const vl = lugar("auditoria"); let filtro = vl ? vl.f : "todos", txt = vl ? vl.t : "", pg = vl ? vl.p : 0; const POR = 50;
 const baixar = async (b, inteiro) => {
  if (inteiro && !confirm("Baixar com telefone e e-mail completos? O arquivo terá dados pessoais: guarde com cuidado e não compartilhe.")) return;
  b.disabled = true; const orig = [...b.childNodes];
  try { const linhas = []; let total = 1;
   for (let p = 0; linhas.length < total; p++) { const r = await q(sb.rpc("valida_lista", { p_filtro: filtro, p_busca: txt, p_pag: p, p_tam: 1000 })); total = r.total; if (!r.linhas.length) break; linhas.push(...r.linhas); b.textContent = N(linhas.length) + " de " + N(total) + "…"; }
   if (!linhas.length) return toast("Nenhum contato neste filtro.");
   const rot = (m, k) => (m[k] || [k])[0];
   /* evita que o Excel execute texto de contato como fórmula */
   const lim = (v) => /^[=+\-@\t\r]/.test(String(v || "")) ? "'" + v : v;
   csv("auditoria-contatos-" + filtro + "-" + hojeSP(), [["Nome", (x) => lim(x.nome)], ["Telefone", (x) => inteiro ? fmtTel(x.tel) : vjMascTel(x.tel)], ["Status do telefone", (x) => rot(VJ_TEL, x.tel_status)], ["Status do WhatsApp", (x) => rot(VJ_WA, x.wa_status)], ["Detalhe do WhatsApp", (x) => x.wa_motivo],
    ["E-mail", (x) => lim(inteiro ? x.email : vjMascEmail(x.email))], ["Status do e-mail", (x) => rot(VJ_EMAIL, x.email_status)], ["Situação geral", (x) => rot(VJ_GERAL, x.geral)], ["Pode entrar em campanha de WhatsApp", (x) => x.libera_whatsapp ? "sim" : "não"], ["Pode entrar em campanha de e-mail", (x) => x.libera_email ? "sim" : "não"],
    ["Última verificação", (x) => DT(x.verificado_em)], ["Motivo", (x) => x.motivo], ["Origem", (x) => lim(x.origem || VJ_FONTE[x.fonte])]], linhas);
  } catch (e) { erro(e); } finally { b.disabled = false; b.replaceChildren(...orig); } };
 cab(c, "Auditoria de contatos", "O Valida JF confere telefone, WhatsApp e e-mail de toda a base. Esta tela não envia mensagens.",
  h("button", { class: "btn sm sec", type: "button", onclick: (e) => baixar(e.currentTarget, false) }, ic("dl"), "Baixar CSV"),
  h("button", { class: "btn sm sec", type: "button", onclick: (e) => baixar(e.currentTarget, true) }, ic("dl"), "CSV completo"),
  h("button", { class: "btn sm", type: "button", onclick: async () => { try { await q(sb.rpc("valida_pedir")); toast("Pedido feito. A base é conferida de novo em até 3 minutos."); } catch (e) { erro(e); } } }, ic("refresh"), "Verificar de novo"));
 const kpi = (cor, i, v, l, d) => h("div", { class: "kpi " + cor }, h("div", { class: "kb" }, ic(i)), h("div", { class: "kt" }, h("div", { class: "kv", text: v }), h("div", { class: "kl", text: l }), h("div", { class: "kd", text: d })));
 c.append(h("div", { class: "kpis" },
  kpi("blue", "users", N(R.total), "Contatos analisados", "Última conferência: " + DT(R.ultima)),
  kpi("green", "ucheck", N(R.aprovado + R.ressalva), "Aprovados", N(R.ressalva) + " com ressalva · " + vjPct(R.aprovado + R.ressalva, R.total)),
  kpi("purple", "wa", N(R.wa_sim), "WhatsApp confirmado", N(R.wa_nv) + " nunca verificados"),
  kpi("orange", "alert", N(R.reprovado + R.bloqueado), "Fora das campanhas", N(R.reprovado) + " reprovados · " + N(R.bloqueado) + " bloqueados")));
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("shield"), "O que isto quer dizer"), pill(R.trava === "sim" ? "Trava ligada" : "Trava desligada", R.trava === "sim" ? "verde" : "amarelo")),
  h("p", { class: "msg", style: "margin:0", text: "Formato válido não prova que o número tem WhatsApp. A Meta não oferece consulta prévia: só conta como confirmado quem já recebeu ou mandou mensagem. Domínio com MX recebe e-mail, mas isso não garante que a caixa exista." }),
  R.dominios_pendentes || R.fila ? h("p", { class: "msg", style: "margin:8px 0 0", text: "Ainda na fila: " + N(R.dominios_pendentes) + " domínio(s) e " + N(R.fila) + " contato(s)." }) : null));
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("chart"), "Relatório da base")), kv([
  ["Telefones com formato válido", N(R.tel_ok)], ["Telefones inválidos ou incompletos", N(R.tel_ruim)], ["WhatsApp confirmado", N(R.wa_sim)], ["WhatsApp não confirmado (recusado)", N(R.wa_nao)], ["WhatsApp nunca verificado", N(R.wa_nv)], ["Com erro que não é do número", N(R.wa_erro)],
  ["E-mails com formato válido", N(R.email_formato)], ["E-mails com domínio que recebe (MX)", N(R.email_mx)], ["E-mails com problema", N(R.email_ruim)], ["Duplicados", N(R.duplicado)], ["Pendentes", N(R.pendente)], ["Bloqueados (pediram para não receber)", N(R.bloqueado)]]),
  R.causas.length ? [h("h4", { text: "Principais causas", style: "margin:14px 0 6px" }), tabela([["Causa", (x) => x.motivo], ["Contatos", (x) => N(x.n), "n"]], R.causas)] : null));
 const E = R.envios, M = R.emails;
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("alert"), "Rejeições da Meta (30 dias)"), h("span", { class: "msg", text: "Falharam " + N(E.falhas) + " de " + N(E.total) + " modelos (" + vjPct(E.falhas, E.total) + "). Últimos 7 dias: " + vjPct(E.falhas7, E.total7) })),
  tabela([["Causa", (x) => (VJ_CAUSA[x.codigo] || ["Outro erro"])[0]], ["Código", (x) => x.codigo || "—"], ["Falhas", (x) => N(x.n), "n"], ["Contatos afetados", (x) => N(x.contatos), "n"], ["Em 7 dias", (x) => N(x.n7), "n"], ["Última", (x) => DT(x.ultima)], ["O que fazer", (x) => (VJ_CAUSA[x.codigo] || ["", "Abrir a conversa e ler o erro."])[1]]], R.rejeicoes),
  h("p", { class: "msg", style: "margin:10px 0 0", text: "E-mail de prospecção: voltaram " + N(M.voltaram) + " de " + N(M.total) + " (" + vjPct(M.voltaram, M.total) + "), e " + N(M.spam) + " marcado(s) como spam." })));

 const chips = h("div", { class: "chips rolar" }), lista = h("div"), pag = h("div", { class: "pag" });
 const busca = h("input", { class: "inp", type: "search", placeholder: "Nome, telefone ou e-mail", value: txt });
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("search"), "Contatos")), chips, h("div", { style: "height:10px" }), h("div", { class: "filtros" }, busca), h("div", { style: "height:12px" }), lista, pag));
 const pintaChips = () => chips.replaceChildren(...VJ_FILTROS.map(([k, t]) => h("button", { class: "chip" + (k === filtro ? " on" : ""), type: "button", "aria-pressed": String(k === filtro), onclick: () => { filtro = k; pg = 0; pintaChips(); carregar(); } }, t + " ", h("span", { class: "ct", text: N(R.filtros[k]) }))));
 let vez = 0, tt; busca.oninput = () => { clearTimeout(tt); tt = setTimeout(() => { txt = busca.value.trim(); pg = 0; carregar(); }, 350); };
 async function carregar() {
  const eu = ++vez; LUGAR.auditoria = { f: filtro, t: txt, p: pg }; lista.replaceChildren(h("div", { class: "load", text: "Carregando…" })); pag.replaceChildren();
  let r; try { r = await q(sb.rpc("valida_lista", { p_filtro: filtro, p_busca: txt, p_pag: pg, p_tam: POR })); } catch (e) { if (eu === vez) lista.replaceChildren(vazio("Erro ao carregar.", e.message)); return; }
  if (eu !== vez) return; // a pessoa já trocou o filtro ou a busca
  const t = tabela([["Nome", (x) => x.nome || "Sem nome"], ["Situação geral", (x) => vjPill(VJ_GERAL, x.geral)], ["Telefone", (x) => x.tel], ["Status do telefone", (x) => vjPill(VJ_TEL, x.tel_status)], ["Status do WhatsApp", (x) => h("span", { title: x.wa_motivo || "" }, vjPill(VJ_WA, x.wa_status))],
   ["E-mail", (x) => x.email], ["Status do e-mail", (x) => vjPill(VJ_EMAIL, x.email_status)], ["Motivo", (x) => x.motivo], ["Origem", (x) => x.origem || VJ_FONTE[x.fonte]], ["Última verificação", (x) => DT(x.verificado_em)]], r.linhas,
   (x) => x.lead_id ? detLead(x.lead_id) : toast("Este contato está só " + (x.fonte === "agenda" ? "na agenda" : "no CRM") + ", sem ficha no painel."));
  lista.replaceChildren(t);
  pag.replaceChildren(h("span", { text: N(Math.min(r.total, pg * POR + 1)) + "–" + N(Math.min(r.total, (pg + 1) * POR)) + " de " + N(r.total) }),
   h("button", { class: "btn sm sec", type: "button", disabled: pg === 0, onclick: () => { pg--; carregar(); } }, "Anterior"), h("button", { class: "btn sm sec", type: "button", disabled: (pg + 1) * POR >= r.total, onclick: () => { pg++; carregar(); } }, "Próxima"));
 }
 pintaChips(); await carregar();
};
