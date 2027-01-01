"use strict";
/* ---------- 7. Financeiro ---------- */
/* ---------- Contas a pagar ---------- */
const hojeISO = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const DDATA = (d) => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "—";
const grade2 = (...x) => h("div", { style: "display:grid;grid-template-columns:1fr 1fr;gap:0 14px" }, ...x);
async function cardContasPagar() {
 let cs = null; try { cs = await q(sb.from("contas_pagar").select("*").eq("cancelada", false).order("vencimento").limit(500)); } catch (e) { cs = null; }
 const novo = admin() ? h("button", { class: "btn sm green", type: "button", onclick: () => formConta() }, ic("plus"), "Nova conta") : null;
 const card = h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Contas a pagar" }), novo));
 if (!cs) { card.append(h("p", { class: "msg", text: "As contas a pagar ainda não foram ligadas no banco de dados." })); return card; }
 const hoje = hojeISO(), em7 = new Date(Date.now() + 7 * 864e5 - 3 * 3600e3).toISOString().slice(0, 10);
 const abertas = cs.filter((x) => !x.pago_em), pagas = cs.filter((x) => x.pago_em).sort((a, b) => String(b.pago_em).localeCompare(String(a.pago_em))).slice(0, 20);
 const venc = abertas.filter((x) => x.vencimento < hoje), semana = abertas.filter((x) => x.vencimento >= hoje && x.vencimento <= em7), depois = abertas.filter((x) => x.vencimento > em7);
 const soma = (l) => BRL(l.reduce((a, x) => a + Number(x.valor || 0), 0));
 card.append(h("div", { class: "chips", style: "margin:0 0 10px" }, pill("Vencidas: " + venc.length + " · " + soma(venc), venc.length ? "vermelho" : "cinza"), pill("Vencem em 7 dias: " + semana.length + " · " + soma(semana), semana.length ? "amarelo" : "cinza"), pill("Depois: " + depois.length + " · " + soma(depois), "cinza")));
 const acoes = (x) => admin() ? h("span", { class: "chips" }, !x.pago_em ? h("button", { class: "btn sm green", type: "button", onclick: (ev) => { ev.stopPropagation(); pagarConta(x); } }, ic("check"), "Paguei") : null) : null;
 const linhas = (l) => tabela([["Vencimento", (x) => DDATA(x.vencimento)], ["Descrição", (x) => x.descricao + (x.recorrente ? " (todo mês)" : "")], ["Categoria", (x) => x.categoria], ["Valor", (x) => BRL(x.valor), "n"], ["", (x) => acoes(x)]], l, (x) => admin() && formConta(x));
 if (!abertas.length) card.append(vazio("Nenhuma conta em aberto.", "Toque em Nova conta para lançar aluguel, internet, anúncios e o que mais for pagar."));
 if (venc.length) card.append(h("h4", { text: "Vencidas", style: "margin:10px 0 4px;color:#B42318" }), linhas(venc));
 if (semana.length) card.append(h("h4", { text: "Vencem nos próximos 7 dias", style: "margin:10px 0 4px" }), linhas(semana));
 if (depois.length) card.append(h("h4", { text: "Próximas", style: "margin:10px 0 4px" }), linhas(depois));
 if (pagas.length) card.append(h("details", { style: "margin-top:10px" }, h("summary", { text: "Pagas recentemente (" + pagas.length + ")" }), tabela([["Pago em", (x) => DDATA(x.pago_em)], ["Descrição", (x) => x.descricao], ["Valor", (x) => BRL(x.valor), "n"]], pagas, (x) => admin() && formConta(x))));
 return card;
}
async function pagarConta(x) {
 try { await q(sb.from("contas_pagar").update({ pago_em: hojeISO() }).eq("id", x.id)); toast(x.recorrente ? "Paga. A do mês que vem já foi lançada." : "Conta marcada como paga."); abrir("financeiro"); } catch (e) { erro(e); }
}
function formConta(x) {
 x = x || {}; const msg = h("div", { class: "msg" });
 const desc = h("input", { class: "inp", value: x.descricao || "", placeholder: "Ex.: Internet, anúncio no Instagram, domínio" });
 const cat = h("input", { class: "inp", value: x.categoria || "", placeholder: "Ex.: Marketing, Ferramentas, Impostos", list: "cats-conta" });
 const dl = h("datalist", { id: "cats-conta" }, ["Marketing", "Ferramentas e sistemas", "Impostos e taxas", "Telefone e internet", "Contador", "Outros"].map((t) => h("option", { value: t })));
 const val = h("input", { class: "inp", inputmode: "decimal", value: x.valor != null ? String(x.valor).replace(".", ",") : "", placeholder: "0,00" });
 const ven = h("input", { class: "inp", type: "date", value: x.vencimento || hojeISO() });
 const rec = h("input", { type: "checkbox" }); rec.checked = !!x.recorrente;
 const pago = h("input", { class: "inp", type: "date", value: x.pago_em || "" });
 const obs = h("textarea", { class: "inp", rows: 2 }); obs.value = x.obs || "";
 const fl = (t, el) => h("label", { class: "fld" }, h("span", { text: t }), el);
 const salvar = h("button", { class: "btn green", type: "button" }, ic("check"), "Salvar");
 salvar.onclick = async () => {
  const v = Number(String(val.value).replace(/\./g, "").replace(",", ".")); if (!desc.value.trim()) { msg.className = "msg err"; msg.textContent = "Escreva a descrição."; return; }
  if (!(v >= 0) || val.value.trim() === "") { msg.className = "msg err"; msg.textContent = "Valor inválido."; return; } if (!ven.value) { msg.className = "msg err"; msg.textContent = "Escolha o vencimento."; return; }
  const dados = { descricao: desc.value.trim(), categoria: cat.value.trim() || null, valor: v, vencimento: ven.value, recorrente: rec.checked, pago_em: pago.value || null, obs: obs.value.trim() || null };
  salvar.disabled = true;
  try { if (x.id) await q(sb.from("contas_pagar").update(dados).eq("id", x.id)); else await q(sb.from("contas_pagar").insert(dados)); toast("Conta salva."); o.remove(); abrir("financeiro"); } catch (e) { msg.className = "msg err"; msg.textContent = e.message || String(e); } finally { salvar.disabled = false; } };
 const cancelar = x.id ? h("button", { class: "btn sm red", type: "button", onclick: async () => { if (!confirm("Cancelar esta conta? Ela sai da lista, mas fica guardada no histórico.")) return;
  try { await q(sb.from("contas_pagar").update({ cancelada: true }).eq("id", x.id)); toast("Conta cancelada."); o.remove(); abrir("financeiro"); } catch (e) { erro(e); } } }, ic("trash"), "Cancelar conta") : null;
 const o = gaveta(x.id ? "Editar conta" : "Nova conta a pagar", fl("Descrição", desc), fl("Categoria", cat), dl, grade2(fl("Valor (R$)", val), fl("Vencimento", ven)),
  h("label", { class: "opcao", style: "display:flex;gap:8px;align-items:center;margin:8px 0" }, rec, h("span", { text: "Repete todo mês (ao pagar, a próxima é lançada sozinha)" })),
  fl("Paga em (deixe vazio se ainda não pagou)", pago), fl("Observação", obs), h("div", { class: "chips" }, salvar, cancelar), msg);
}
TELAS.financeiro = async (c) => {
 const [pg, gs] = await Promise.all([q(sb.from("pagamentos").select("*").eq("teste", false).order("pago_em", { ascending: false }).limit(500)), q(sb.from("gastos").select("*").order("data", { ascending: false }).limit(500))]);
 const rec = pg.reduce((a, p) => a + Number(p.valor || 0), 0), gas = gs.reduce((a, g) => a + Number(g.valor || 0), 0);
 cab(c, "Financeiro", "Contas a pagar, pagamentos recebidos dos prestadores e gastos da operação.");
 c.append(h("div", { class: "kpis" },
  h("div", { class: "kpi green" }, h("span", { class: "kb" }, ic("dollar")), h("span", { class: "kt" }, h("span", { class: "kv", text: BRL(rec) }), h("span", { class: "kl", text: "Recebido" }))),
  h("div", { class: "kpi orange" }, h("span", { class: "kb" }, ic("wallet")), h("span", { class: "kt" }, h("span", { class: "kv", text: BRL(gas) }), h("span", { class: "kl", text: "Gastos" }))),
  h("div", { class: "kpi blue" }, h("span", { class: "kb" }, ic("chart")), h("span", { class: "kt" }, h("span", { class: "kv", text: BRL(rec - gas) }), h("span", { class: "kl", text: "Resultado" }))),
  h("div", { class: "kpi purple" }, h("span", { class: "kb" }, ic("users")), h("span", { class: "kt" }, h("span", { class: "kv", text: N(new Set(pg.map((p) => p.lead_id)).size) }), h("span", { class: "kl", text: "Prestadores que pagaram" })))));
 c.append(await cardContasPagar());
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Pagamentos" })), tabela([["Data", (p) => DT(p.pago_em)], ["Nome", (p) => p.nome], ["E-mail", (p) => p.email], ["Forma", (p) => p.metodo], ["Valor", (p) => BRL(p.valor), "n"]], pg, (p) => p.lead_id ? detLead(p.lead_id) : null)));
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Gastos" })), tabela([["Data", (g) => DIA(g.data)], ["Descrição", (g) => g.descricao], ["Categoria", (g) => g.categoria], ["Recorrente", (g) => g.recorrente ? "Sim" : "Não"], ["Valor", (g) => BRL(g.valor), "n"]], gs)));
};
TELAS.cobrancas = async (c) => {
 const [ft, ev] = await Promise.all([q(sb.from("faturas").select("*").order("vencimento", { ascending: false }).limit(500)), q(sb.from("eventos_cakto").select("id,recebido,evento,email,valor,resultado,lead_id").order("recebido", { ascending: false }).limit(200))]);
 cab(c, "Cobranças e assinaturas", "Mensalidades dos prestadores e avisos dos meios de pagamento.");
 const SIT = { vencida: ["Vencida", "vermelho"], em_dia: ["Em dia", "verde"], sem_pedido: ["Sem pedido: não cobrar", "azul"], isento: ["Isento", "cinza"] };
 const rn = admin() ? await q(sb.rpc("mensalidades_painel")).catch(() => null) : null;
 if (rn) c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Próximas renovações" })), h("p", { class: "msg", style: "margin:0 0 8px", text: "Os R$ 29,90 só são cobrados na renovação se chegou pedido compatível no WhatsApp do profissional desde o último pagamento. Mês sem pedido, nada é cobrado." }),
  tabela([["Profissional", (r) => fmtNome(r.nome)], ["Último pagamento", (r) => DDATA(r.ultimo_pagamento)], ["Pedido desde o último pagamento", (r) => DDATA(r.primeiro_pedido)], ["Próxima cobrança", (r) => DDATA(r.vence)], ["Valor", (r) => Number(r.valor) > 0 ? BRL(r.valor) : "—", "n"], ["Situação", (r) => pill(...(SIT[r.situacao] || [r.situacao, "cinza"]))]], rn, (r) => detLead(r.lead_id))));
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Faturas" })), ft.length ? tabela([["Referência", (f) => f.referencia], ["Vencimento", (f) => DIA(f.vencimento)], ["Valor", (f) => BRL(f.valor), "n"], ["Situação", (f) => pill(f.situacao, f.situacao === "paga" ? "verde" : f.situacao === "atrasada" ? "vermelho" : "amarelo")]], ft, (f) => detLead(f.lead_id))
  : vazio("Nenhuma fatura registrada ainda.", "As mensalidades passam a aparecer aqui quando a cobrança recorrente for ligada.")));
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Avisos de pagamento (histórico)" })), tabela([["Recebido", (e) => DT(e.recebido)], ["Evento", (e) => e.evento], ["E-mail", (e) => e.email], ["Valor", (e) => e.valor ? BRL(e.valor) : "—", "n"], ["Resultado", (e) => e.resultado]], ev)));
};
