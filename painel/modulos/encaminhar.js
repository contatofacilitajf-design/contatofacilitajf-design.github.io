"use strict";
/* ---------- Encaminhar pedido: prestadores pagos com o serviço marcado ---------- */
const PAGOS = (l) => ["assinou", "nosite"].includes(l.status) || ["pagante", "fundador"].includes(l.vinculo);
async function blocoEncaminhar(E) {
 const d = E.dados || {}, serv = String(d["Serviço"] || ""), bairro = fmtNome(d.Bairro || ""), cli = fmtNome(d.Nome || ""), cliTel = fmtTel(d.WhatsApp || "");
 const [ls, pfs] = await Promise.all([
  q(sb.from("leads").select("id,nome,primeiro,tel,status,vinculo,sub,ficha,bairro").is("apagado_em", null).or("status.in.(assinou,nosite),vinculo.in.(pagante,fundador)")).catch(() => []),
  q(sb.from("prestador_perfil").select("lead_id,nome_exibicao,servicos,bairros")).catch(() => [])]);
 const PF = Object.fromEntries(pfs.map((p) => [p.lead_id, p]));
 const servDe = (l) => (window.FJ_LISTA ? window.FJ_LISTA((PF[l.id] || {}).servicos || (l.ficha || {}).servicos || "") : []);
 const cands = ls.filter(PAGOS).map((l) => ({ l, servs: servDe(l), pf: PF[l.id] || {} })).map((x) => ({ ...x, faz: x.servs.includes(serv), bairroOk: !String(x.pf.bairros || "").trim() || /juiz de fora|cidade toda|inteira/i.test(x.pf.bairros || "") || (bairro && new RegExp(bairro.replace(/[.*+?^${}()|[\]\\]/g, ""), "i").test(x.pf.bairros || "")) }))
  .sort((a, b) => (b.faz - a.faz) || (b.bairroOk - a.bairroOk));
 const nomeP = (x) => fmtNome(x.pf.nome_exibicao || x.l.nome);
 const comPedido = new Set((await q(sb.from("mensagens").select("lead_id").eq("modelo", "fj_pedido_prestador").eq("direcao", "enviada").not("situacao", "in", "(falhou,failed,com_voce)").eq("bruto->>envio_id", String(E.id))).catch(() => [])).map((m) => m.lead_id));
 const recusas = new Set((await q(sb.from("pedido_ofertas").select("lead_id").eq("envio_id", E.id).eq("resposta", "recusou")).catch(() => [])).map((o) => o.lead_id));
 // vêm marcados todos os que fazem o serviço, atendem o bairro e ainda não receberam (a mesma regra do envio automático)
 const marc = new Map(cands.map((x) => [x.l.id, x.faz && x.bairroOk && !comPedido.has(x.l.id) && !recusas.has(x.l.id)]));
 const lista = h("div"), msgs = h("div"), aviso = h("div", { class: "msg" });
 const txtPrest = (x) => `Oi, ${fmtNome(x.l.primeiro || String(x.l.nome || "").split(" ")[0])}! Aqui é a LIA, assistente virtual da Facilita JF. Chegou um pedido para você:\n\n${serv} · ${bairro}\n${String(d["Descrição"] || "").trim()}\nPara quando: ${d["Para quando"] || "-"}\n\nCliente: ${cli} · ${cliTel}\n\nO cliente já sabe que você vai chamar. Pode falar direto com ele e combinar valor e horário. Depois me conta se deu certo!`;
 const txtCli = (sel) => `Oi, ${cli.split(" ")[0]}! Aqui é a LIA, assistente virtual da Facilita JF, sobre o seu pedido de ${serv.toLowerCase()}.\n\n${sel.length > 1 ? "Os profissionais indicados são:" : "O profissional indicado é:"}\n${sel.map((x) => "• " + nomeP(x) + " · " + fmtTel(x.l.tel)).join("\n")}\n\n${sel.length > 1 ? "Eles vão" : "Ele(a) vai"} te chamar no WhatsApp, e você também pode chamar direto. Qualquer coisa, estou por aqui!`;
 const copia = (t) => { navigator.clipboard && navigator.clipboard.writeText(t).then(() => toast("Mensagem copiada."), () => toast("Não consegui copiar.")); };
 const caixa = (titulo, tel, t) => h("div", { class: "card", style: "padding:10px 12px;margin:8px 0" }, h("b", { text: titulo }),
  h("p", { class: "msg", style: "white-space:pre-wrap;margin:6px 0" , text: t }),
  h("div", { class: "chips" }, h("button", { class: "btn sm sec", type: "button", onclick: () => copia(t) }, "Copiar"),
   soDig(tel) ? h("a", { class: "btn sm green", href: "https://wa.me/55" + soDig(tel).replace(/^55(?=\d{10,11}$)/, "") + "?text=" + encodeURIComponent(t), target: "_blank", rel: "noopener" }, ic("wa"), "Abrir no WhatsApp") : null));
 const redesenha = () => {
  lista.innerHTML = "";
  if (!cands.length) lista.append(h("p", { class: "msg", text: "Nenhum prestador pago ainda." }));
  cands.forEach((x) => { const cb = h("input", { type: "checkbox" }); cb.checked = !!marc.get(x.l.id); cb.onchange = () => { marc.set(x.l.id, cb.checked); redesenha(); };
   lista.append(h("label", { class: "row", style: "cursor:pointer" }, cb, h("span", { class: "rt" }, h("b", { text: nomeP(x) }), h("small", { text: fmtTel(x.l.tel) + " · " + (x.servs.join(", ") || "sem serviços marcados") })),
    recusas.has(x.l.id) ? pill("Não pode atender", "vermelho") : comPedido.has(x.l.id) ? pill("Já recebeu", "azul") : null,
    x.faz && !x.bairroOk ? pill("Não atende o bairro", "amarelo") : null,
    x.faz ? pill("Faz esse serviço", "verde") : pill("Não marcou esse serviço", "cinza"))); });
  const sel = cands.filter((x) => marc.get(x.l.id)); msgs.innerHTML = "";
  if (!cands.some((x) => x.faz)) aviso.textContent = "Nenhum prestador pago marcou \"" + serv + "\". Você pode marcar alguém manualmente ou avisar o cliente que está procurando.";
  else aviso.textContent = "";
  if (!sel.length) return;
  msgs.append(h("h3", { text: "Mensagens", style: "margin:12px 0 4px" }));
  sel.forEach((x) => msgs.append(caixa("Para " + nomeP(x) + " · " + fmtTel(x.l.tel), x.l.tel, txtPrest(x))));
  msgs.append(caixa("Para o cliente " + cli + " · " + cliTel, d.WhatsApp, txtCli(sel)));
  msgs.append(h("button", { class: "btn green", type: "button", style: "margin:0 8px 8px 0", onclick: async (ev) => { const bt = ev.currentTarget;
   if (!confirm("Enviar o pedido pelo robô (WhatsApp da Facilita) para " + sel.map(nomeP).join(", ") + " e mandar o contato " + (sel.length > 1 ? "deles" : "dele(a)") + " para o cliente " + cli + "?")) return;
   bt.disabled = true; const t0 = bt.textContent; bt.textContent = "Enviando…";
   try { const { data: { session } } = await sb.auth.getSession();
    const r = await fetch("https://xykztgmsdsztlljkruqx.supabase.co/functions/v1/pedido-lista", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
     body: JSON.stringify({ modo: "encaminhar", envio_id: E.id, lead_ids: sel.map((x) => x.l.id) }) });
    const j = await r.json().catch(() => ({})); if (!r.ok || j.erro) throw new Error(j.erro || ("Erro " + r.status));
    if (!j.ok) throw new Error("Nenhuma mensagem saiu" + (j.falhas && j.falhas.length ? ": " + j.falhas.join(", ") : "."));
    toast("Enviado pelo robô para " + j.enviados.join(", ") + (j.cliente ? ". Cliente avisado ✓" : ". Cliente NÃO avisado" + (j.cliente_motivo ? " (" + j.cliente_motivo + ")" : "")) + (j.falhas && j.falhas.length ? ". Falhou: " + j.falhas.join(", ") : ""));
    document.querySelectorAll(".ovl").forEach((o) => o.remove()); reabrir();
   } catch (e) { bt.disabled = false; bt.textContent = t0; erro(e); } } }, ic("wa"), "Enviar pelo robô"));
  msgs.append(h("button", { class: "btn sec", type: "button", onclick: async () => {
   try { const nomes = sel.map(nomeP).join(", "), agora = new Date().toISOString();
    // fica registrado quem recebeu à mão: o robô não manda este pedido de novo para essas pessoas
    const { data: minhas, error } = await sb.from("mensagens").update({ situacao: "manual", enviado: agora }).eq("situacao", "com_voce").eq("bruto->>envio_id", String(E.id)).in("lead_id", sel.map((x) => x.l.id)).select("lead_id"); if (error) throw error;
    const ja = new Set((minhas || []).map((m) => m.lead_id)), faltam = sel.filter((x) => !ja.has(x.l.id) && !comPedido.has(x.l.id));
    if (faltam.length) await q(sb.from("mensagens").insert(faltam.map((x) => ({ lead_id: x.l.id, telefone: soDig(x.l.tel).slice(-11), direcao: "enviada", tipo: "manual", modelo: "fj_pedido_prestador", situacao: "manual",
     texto: "[pedido #" + E.id + " enviado à mão pela equipe]", bruto: { envio_id: E.id, manual: true }, enviado: agora }))));
    await q(sb.from("envios").update({ etapa: "avisado", etapa_quando: new Date().toISOString(), prestador_id: sel.length === 1 ? sel[0].l.id : E.prestador_id,
     obs: ((E.obs ? E.obs + " | " : "") + "Encaminhado em " + new Date().toLocaleDateString("pt-BR") + " para: " + nomes).slice(-2000) }).eq("id", E.id));
    toast("Pedido marcado como encaminhado."); document.querySelectorAll(".ovl").forEach((o) => o.remove()); reabrir(); } catch (e) { erro(e); } } }, ic("check"), "Marcar como encaminhado"));
 };
 redesenha();
 return h("div", { class: "card" }, h("h3", { text: "Encaminhar para prestadores" }), h("p", { class: "msg", style: "margin:0 0 8px", text: "Só aparecem prestadores que pagaram. O pedido vai para todos os que fazem \"" + serv + "\" e atendem o bairro." }), aviso, lista, msgs);
}
/* Chamar prestadores da lista: quando nenhum pagante faz o serviço, o robô oferece o pedido para quem ainda não paga.
   Quem responder "Quero esse pedido" segue para o cadastro e o pagamento. */
async function blocoLista(E) {
 const URL_ROBO = "https://xykztgmsdsztlljkruqx.supabase.co/functions/v1/pedido-lista";
 const chama = async (corpo) => { const { data: { session } } = await sb.auth.getSession();
  const r = await fetch(URL_ROBO, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ envio_id: E.id, ...corpo }) });
  const j = await r.json().catch(() => ({})); if (!r.ok || j.erro) throw new Error(j.erro || ("Erro " + r.status)); return j; };
 const d = E.dados || {};
 const fServ = h("input", { class: "inp", value: String(d["Serviço"] || "").toLowerCase(), placeholder: "Ex.: eletricista, vidraceiro" });
 const fDesc = h("input", { class: "inp", value: String(d["Descrição"] || "").replace(/\s+/g, " ").trim().slice(0, 140), maxlength: 140 });
 const info = h("div", { class: "msg" }), lista = h("div"), rodape = h("div");
 const feitos = h("div");
 const ofs0 = await q(sb.from("pedido_ofertas").select("lead_id,criado").eq("envio_id", E.id).order("criado", { ascending: false })).catch(() => []);
 const auto = await q(sb.from("mensagens").select("lead_id,criado,bruto").in("modelo", ["fj_pedido_lista", "fj_pedido_esperando"]).eq("direcao", "enviada").neq("situacao", "falhou").eq("bruto->>envio_id", String(E.id))).catch(() => []);
 const vistoO = new Set(ofs0.map((o) => o.lead_id));
 const ofs = ofs0.concat(auto.filter((m) => m.lead_id && !vistoO.has(m.lead_id) && vistoO.add(m.lead_id)).map((m) => ({ lead_id: m.lead_id, criado: m.criado, grupo: (m.bruto || {}).grupo })));
 if (ofs.length) {
  const ls = await q(sb.from("leads").select("id,nome,tel,status").in("id", ofs.map((o) => o.lead_id))).catch(() => []);
  const L = Object.fromEntries(ls.map((l) => [l.id, l]));
  feitos.append(h("p", { class: "msg", style: "margin:4px 0", text: "Já chamados para este pedido (" + ofs.length + "). Quando alguém pagar, ele aparece acima em \"Encaminhar para prestadores\": aí é só mandar o pedido." }),
   h("div", { class: "rows" }, ofs.map((o) => { const l = L[o.lead_id] || {}; return h("button", { class: "row", type: "button", onclick: () => detLead(o.lead_id) },
    h("span", { class: "rt" }, h("b", { text: fmtNome(l.nome || o.lead_id) }), h("small", { text: fmtTel(l.tel || "") + " · " + (o.grupo === "frio" ? "novo contato, " : o.grupo === "quente" ? "já conversou, " : "") + "chamado " + DT(o.criado) })),
    ["assinou", "nosite"].includes(l.status) ? pill("Pagou: encaminhe!", "verde") : stPill(l.status)); })));
 }
 let cands = [], marc = new Map();
 const desenha = () => {
  lista.innerHTML = ""; rodape.innerHTML = "";
  cands.forEach((x) => { const cb = h("input", { type: "checkbox" }); cb.checked = !!marc.get(x.id); cb.onchange = () => { marc.set(x.id, cb.checked); desenha(); };
   lista.append(h("label", { class: "row", style: "cursor:pointer" }, cb, h("span", { class: "rt" }, h("b", { text: fmtNome(x.nome) }), h("small", { text: fmtTel(x.tel) + " · " + (x.sub || "") + " · " + (x.bairro || "sem bairro") })),
    x.mesmoBairro ? pill("Mesmo bairro", "verde") : null, stPill(x.status))); });
  const sel = cands.filter((x) => marc.get(x.id));
  if (!cands.length) return;
  rodape.append(h("p", { class: "msg", style: "margin:8px 0", text: "Mensagem: “Estou precisando de " + fServ.value.trim().toLowerCase() + " no bairro " + (d.Bairro || "") + "… O cliente pediu: " + fDesc.value.trim() + "”. Vai só para quem está marcado (máx. 15 por vez)." }),
   h("button", { class: "btn green", type: "button", disabled: !sel.length, onclick: async (ev) => { const bt = ev.currentTarget;
    if (!confirm("Mandar o pedido pelo WhatsApp para " + sel.length + " prestador(es)?")) return;
    bt.disabled = true;
    try { const j = await chama({ modo: "enviar", lead_ids: sel.map((x) => x.id), servico: fServ.value.trim(), descricao: fDesc.value.trim() });
     toast(j.enviados + " prestador(es) chamado(s)." + (j.falhas && j.falhas.length ? " " + j.falhas.length + " falharam." : ""));
     document.querySelectorAll(".ovl").forEach((o) => o.remove()); detEnvio(E.id); } catch (e) { bt.disabled = false; erro(e); } } }, ic("wa"), "Mandar para " + sel.length));
 };
 const buscar = async (ev) => { const bt = ev && ev.currentTarget;
  if (bt) bt.disabled = true; info.className = "msg"; info.textContent = "Procurando na base…"; lista.innerHTML = ""; rodape.innerHTML = "";
  try { const j = await chama({ modo: "previa", servico: fServ.value.trim(), descricao: fDesc.value.trim() });
   cands = j.candidatos || []; marc = new Map(cands.map((x, i) => [x.id, i < 10]));
   info.textContent = j.aviso || (cands.length ? cands.length + " prestador(es) de " + (j.subs || []).join(", ") + ". Os 10 primeiros já vêm marcados (primeiro quem já conversou com a gente, depois quem é do bairro)." : "Ninguém na base para esse serviço.");
   if (j.modelo && j.modelo !== "APPROVED") { info.className = "msg err"; info.textContent += " Atenção: a mensagem ainda está em análise na Meta (" + j.modelo + "). Dá para ver a lista, mas o envio só funciona depois da aprovação."; }
   desenha(); } catch (e) { info.className = "msg err"; info.textContent = e.message; }
  if (bt) bt.disabled = false;
 };
 return h("div", { class: "card" }, h("h3", { text: "Chamar prestadores da lista" }),
  h("p", { class: "msg", style: "margin:0 0 8px", text: "Para quando nenhum pagante faz o serviço. O robô manda o pedido para quem ainda não paga, e quem quiser pegar precisa se cadastrar e ativar (R$ 9,90)." }),
  feitos, h("div", { class: "fld" }, h("label", { text: "Serviço (como vai aparecer na mensagem)" }), fServ), h("div", { class: "fld" }, h("label", { text: "O que o cliente pediu (sem nome nem telefone)" }), fDesc),
  h("button", { class: "btn sm", type: "button", onclick: buscar }, "Ver quem recebe"), info, lista, rodape);
}
/* ---------- controle de encaminhamentos (pedido -> prestadores -> cliente) ---------- */
const SIT_MSG = { read: ["Lida", "verde"], delivered: ["Entregue", "azul"], sent: ["Enviada", "cinza"], enviada: ["Enviada", "cinza"], manual: ["Enviado à mão", "azul"], com_voce: ["Com você para enviar", "amarelo"], failed: ["Falhou", "vermelho"], falhou: ["Falhou", "vermelho"] };
const sitMsg = (s) => pill(...(SIT_MSG[s] || [s || "—", "cinza"]));
async function encaminhamentos(ids) {
 if (!ids.length) return {};
 const ms = await q(sb.from("mensagens").select("lead_id,modelo,situacao,criado,telefone,texto,envio:bruto->>envio_id").in("modelo", ["fj_pedido_prestador", "fj_indicados_cliente"]).eq("direcao", "enviada").in("bruto->>envio_id", ids.map(String)).order("criado")).catch(() => []);
 const lids = [...new Set(ms.filter((m) => m.lead_id).map((m) => m.lead_id))];
 const ls = lids.length ? await q(sb.from("leads").select("id,nome,tel").in("id", lids)).catch(() => []) : [];
 const pf = lids.length ? await q(sb.from("prestador_perfil").select("lead_id,nome_exibicao").in("lead_id", lids)).catch(() => []) : [];
 const N = Object.fromEntries(ls.map((l) => [l.id, l])); pf.forEach((p) => { if (N[p.lead_id] && p.nome_exibicao) N[p.lead_id].exib = p.nome_exibicao; });
 const R = {};
 for (const m of ms) { const e = (R[m.envio] = R[m.envio] || { prest: [], cli: [] });
  if (m.modelo === "fj_pedido_prestador") { const l = N[m.lead_id] || {}; e.prest.push({ ...m, nome: fmtNome(l.exib || l.nome || m.telefone), tel: l.tel || m.telefone }); } else e.cli.push(m); }
 return R;
}
function cardEncaminhamentos(e) {
 const prest = (e && e.prest) || [], cli = (e && e.cli) || [];
 return h("div", { class: "card" }, h("h3", { text: "Encaminhamentos" }),
  prest.length ? h("div", { class: "rows" }, prest.map((m) => h("button", { class: "row", type: "button", onclick: () => m.lead_id && detLead(m.lead_id) },
   h("span", { class: "rt" }, h("b", { text: m.nome }), h("small", { text: fmtTel(m.tel) + (m.situacao === "com_voce" ? " · falta você enviar, desde " : ["falhou", "failed"].includes(m.situacao) ? " · o pedido não chegou em " : " · recebeu o pedido em ") + DT(m.criado) })), sitMsg(m.situacao))))
   : h("p", { class: "msg", text: "Ainda não foi encaminhado para nenhum prestador pagante." }),
  h("p", { class: "msg", style: "margin:10px 0 0" }, h("b", { text: "Cliente: " }),
   cli.length ? (cli.every((m) => ["falhou", "failed"].includes(m.situacao)) ? "os contatos não chegaram em " : "recebeu os contatos em ") + cli.map((m) => DT(m.criado) + " (" + (SIT_MSG[m.situacao] || [m.situacao])[0].toLowerCase() + ")").join(", ") : "ainda não recebeu contatos de profissionais."));
}
/* Como o pedido terminou (envios.resultado). As respostas dos profissionais e a etapa preenchem sozinhas; aqui dá para completar. */
const RESULT = { virou_servico: ["Virou serviço", "verde"], em_negociacao: ["Em negociação", "azul"], sem_resposta: ["Cliente não respondeu", "amarelo"], nao_fechou: ["Não fechou", "cinza"], sem_profissional: ["Sem profissional disponível", "vermelho"], cancelado: ["Cancelado", "cinza"] };
const semResultado = (p) => !p.resultado && Date.now() - new Date(p.criado).getTime() > 864e5;
/* Resultado do atendimento: foi pela Facilita, quem fez e a nota (1 a 5) que o cliente deu para a plataforma */
const NOTA = (n) => "★".repeat(n) + "☆".repeat(5 - n) + " " + n + "/5";
function cardResultado(E, prest, feito) {
 const op = (v, t, sel) => h("option", { value: v, text: t, selected: sel });
 const fac = h("select", { class: "sel", "aria-label": "O serviço foi pela Facilita?" }, op("", "Ainda não sei", E.pela_facilita == null), op("sim", "Sim, foi pela Facilita", E.pela_facilita === true), op("nao", "Não foi pela Facilita", E.pela_facilita === false));
 const vistos = new Map(); prest.forEach((m) => { if (m.lead_id && !vistos.has(m.lead_id)) vistos.set(m.lead_id, m.nome); });
 if (E.prestador_id && !vistos.has(E.prestador_id)) vistos.set(E.prestador_id, "Prestador já registrado");
 const quem = h("select", { class: "sel", "aria-label": "Quem fez o serviço?" }, op("", "Não informado", !E.prestador_id), [...vistos].map(([k, t]) => op(k, t, E.prestador_id === k)));
 const fim = h("select", { class: "sel", "aria-label": "Como o pedido terminou?" }, op("", "Ainda não registrado", !E.resultado), Object.entries(RESULT).map(([k, t]) => op(k, t[0], E.resultado === k)));
 const nota = h("select", { class: "sel", "aria-label": "Nota do cliente para a Facilita" }, op("", "Sem nota ainda", !E.avaliacao), [5, 4, 3, 2, 1].map((n) => op(String(n), NOTA(n), E.avaliacao === n)));
 const txt = h("textarea", { class: "inp", rows: 2, placeholder: "O que o cliente falou (opcional)" }); txt.value = E.avaliacao_texto || "";
 const nome = fmtNome((E.dados || {}).Nome || "").split(" ")[0];
 const perg = "Oi" + (nome ? ", " + nome : "") + "! Que bom que deu certo 😊 Me ajuda com duas perguntas rápidas?\n\n1. O serviço foi feito por um profissional que a Facilita indicou? Qual o nome dele?\n2. De 1 a 5, que nota você dá para a Facilita JF?\n\nSe quiser, conta também o que podemos melhorar.";
 const salvar = h("button", { class: "btn sm", type: "button", onclick: async () => { salvar.disabled = true;
  try { const n = nota.value ? Number(nota.value) : null, pf = fac.value === "sim" ? true : fac.value === "nao" ? false : null;
   const u = { pela_facilita: pf, prestador_id: quem.value || null, avaliacao: n, avaliacao_texto: txt.value.trim() || null };
   if ((fim.value || null) !== (E.resultado || null)) { u.resultado = fim.value || null; u.resultado_quando = fim.value ? new Date().toISOString() : null; }
   const et = n ? "avaliado" : E.etapa === "avaliado" ? "feito" : pf === true && !["feito", "cancelado"].includes(E.etapa) ? "feito" : null;
   if (et && et !== E.etapa) { u.etapa = et; u.etapa_quando = new Date().toISOString(); }
   await q(sb.from("envios").update(u).eq("id", E.id)); toast("Resultado salvo."); feito(); } catch (e) { erro(e); } finally { salvar.disabled = false; } } }, "Salvar resultado");
 const fld = (t, x) => h("div", { class: "fld" }, h("label", { text: t }), x);
 return h("div", { class: "card" }, h("h3", { text: "Resultado do atendimento" }), fld("Como o pedido terminou?", fim), fld("O serviço foi pela Facilita?", fac), fld("Quem fez o serviço?", quem), fld("Nota do cliente para a Facilita", nota), fld("Comentário do cliente", txt),
  h("div", { class: "chips" }, salvar, h("button", { class: "btn sm sec", type: "button", onclick: () => { navigator.clipboard && navigator.clipboard.writeText(perg).then(() => toast("Pergunta copiada. Cole na conversa do cliente."), () => toast("Não consegui copiar.")); } }, "Copiar pergunta da nota")));
}
async function detEnvio(id) {
 const E = await q(sb.from("envios").select("*").eq("id", id).maybeSingle()).catch(erro); if (!E) return toast("Registro não encontrado.");
 const d = E.dados || {}; const tel = soDig(d.WhatsApp);
 const corpo = [h("div", { class: "chips" }, E.tipo === "pedido" ? etPill(E.etapa) : pill(({ nova: "Nova", vista: "Vista", aprovada: "Aprovada", recusada: "Recusada" })[E.situacao] || E.situacao, E.situacao === "nova" ? "amarelo" : E.situacao === "recusada" ? "vermelho" : "verde"), pill("Recebido " + DT(E.criado), "cinza")),
  kv(Object.entries(d).filter(([k]) => !/^Abrir conversa$/.test(k)).map(([k, v]) => [k, typeof v === "object" ? JSON.stringify(v) : v])), E.obs ? kv([["Observação", E.obs]]) : null];
 if (E.tipo === "pedido" && admin()) {
  const s = h("select", { class: "sel" }, ["novo", "sem_prestador", "avisado", "orcamento", "aceito", "feito", "avaliado", "cancelado"].map((k) => h("option", { value: k, text: ETAPA[k][0], selected: (E.etapa || "novo") === k })));
  corpo.push(h("div", { class: "card" }, h("h3", { text: "Mudar a etapa do pedido" }), h("div", { class: "filtros" }, s, h("button", { class: "btn sm", type: "button", onclick: async () => {
   try { await q(sb.from("envios").update({ etapa: s.value, etapa_quando: new Date().toISOString() }).eq("id", id)); toast("Etapa atualizada."); o.remove(); reabrir(); } catch (e) { erro(e); } } }, "Salvar"))));
 }
 if (E.tipo === "pedido" && admin()) { /* fotos que o cliente mandou pelo WhatsApp */
  const fs = await q(sb.rpc("fotos_do_pedido", { p_id: E.id })).catch(() => []);
  if (fs && fs.length) { const url = (k) => sb.storage.from("fotos-prestadores").getPublicUrl(typeof k === "string" ? k : k.fotos_do_pedido).data.publicUrl;
   corpo.push(h("div", { class: "card" }, h("h3", { text: "Fotos do cliente (" + fs.length + ")" }), h("p", { class: "msg", style: "margin:0 0 8px", text: "Recebidas pelo WhatsApp. Vão junto, por link, quando o pedido é enviado ao prestador." }),
    h("div", { style: "display:grid;grid-template-columns:repeat(3,1fr);gap:8px" }, fs.map((k) => h("div", { class: "ft-grade" }, h("a", { href: url(k), target: "_blank", rel: "noopener" }, h("img", { src: url(k), alt: "Foto do cliente", loading: "lazy", style: "width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;border:1px solid var(--line)" })), acoesFoto(url(k)))))));
  }
 }
 if (E.tipo === "pedido" && admin()) { const enc = (await encaminhamentos([E.id]))[E.id];
  corpo.push(cardResultado(E, (enc && enc.prest) || [], () => { o.remove(); reabrir(); }), cardEncaminhamentos(enc)); }
 if (E.tipo === "pedido" && admin()) corpo.push(await blocoEncaminhar(E));
 if (E.tipo === "pedido" && admin() && !["feito", "avaliado", "cancelado"].includes(E.etapa)) corpo.push(await blocoLista(E));
 if (E.tipo !== "pedido" && admin()) {
  const muda = (sit) => async () => { try { await q(sb.from("envios").update({ situacao: sit }).eq("id", id)); toast("Cadastro marcado como " + sit + "."); o.remove(); reabrir(); } catch (e) { erro(e); } };
  const lixeira = async () => {
   if (!confirm("Mover esta ficha para a Lixeira? Ela deixará de aparecer em Cadastros recebidos, mas poderá ser recuperada.")) return;
   try { await q(sb.from("envios").update({ apagado_em: new Date().toISOString(), apagado_motivo: "Removido pela administradora" }).eq("id", id)); toast("Ficha movida para a Lixeira."); o.remove(); reabrir(); } catch (e) { erro(e); }
  };
  corpo.push(h("div", { class: "chips" }, h("button", { class: "btn sm green", type: "button", onclick: muda("aprovada") }, ic("check"), "Aprovado"), h("button", { class: "btn sm sec", type: "button", onclick: muda("vista") }, "Marcar como visto"), h("button", { class: "btn sm red", type: "button", onclick: muda("recusada") }, ic("x"), "Recusar"), h("button", { class: "btn sm red", type: "button", onclick: lixeira }, ic("trash"), "Mover para a Lixeira")));
 }
 if (tel) corpo.push(h("a", { class: "btn sm green", href: "https://wa.me/55" + tel.replace(/^55/, ""), target: "_blank", rel: "noopener" }, ic("wa"), "Abrir WhatsApp"));
 if (E.lead_id) corpo.push(h("button", { class: "btn sm sec", type: "button", onclick: () => { o.remove(); detLead(E.lead_id); } }, "Ver o contato ligado"));
 const o = gaveta((E.tipo === "pedido" ? "Pedido: " : "Cadastro: ") + (fmtNome(d.Nome) || "sem nome"), corpo);
}
const atual = () => location.hash.slice(2);
