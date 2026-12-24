"use strict";
/* ---------- LIA | Central de Inteligência ----------
   A LIA observa, explica, sugere e prepara. Com o envio automático ligado, ela também manda as mensagens dos tipos liberados, uma por vez e dentro do limite do dia.
   Autorizar um cartão faz na hora o que ele diz: envia a mensagem, publica o perfil, aprova o cadastro ou responde a conversa. Sem poder enviar agora, ela espera na fila ou o cartão explica o motivo.
   O que muda configuração passa pela aba Aprovações, guarda o valor anterior e pode ser desfeito. */
const LIA_PRIO = { 1: ["Urgente", "vermelho"], 2: ["Importante", "amarelo"], 3: ["Quando der", "azul"] };
const LIA_DEC = { aprovada: ["Aprovada", "verde"], adiada: ["Adiada", "amarelo"], dispensada: ["Dispensada", "cinza"] };
const liaAbrir = (tipo, id) => { if (tipo === "conversa") { BUSCA_WA = id; return abrir("whatsapp"); } return tipo === "envio" ? detEnvio(Number(id)) : detLead(id); };
const LIA_DESISTIU = { resolveu_sozinho: "Resolveu sozinho", achou_outro: "Achou outro profissional", preco: "Preço", demora: "Demora", so_curiosidade: "Só queria saber", sem_resposta: "Não respondeu", outro: "Outro motivo" };
const liaTextoDe = (s, cartao) => cartao && cartao.texto && cartao.pode ? cartao.texto : s.mensagem;
const liaRobo = async (acao, corpo) => {
 const { data: { session } } = await sb.auth.getSession();
 const r = await fetch("https://xykztgmsdsztlljkruqx.supabase.co/functions/v1/robo-whatsapp?acao=" + acao, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify(corpo) });
 const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.erro || "o robô não respondeu"); return j;
};
/* cartões sem mensagem pronta: mostram o que a autorização faz e o que ela muda. Devolve o conteúdo e o botão. */
function liaConferir(s, x, pronto) {
 const itens = (xs) => h("dl", { class: "lia-d" }, xs.map((i) => [h("dt", null, i.nome, i.mudou ? pill("Mudou", "amarelo") : ""), h("dd", null, i.valor || "Apagado", i.mudou ? h("small", { text: "Antes: " + (i.antes || "vazio") }) : "")]));
 const autorizar = (fazer) => { const b = liaBt("", "green", fazer); b.append(ic("check"), "Autorizar"); return b; };
 if (x.tipo === "conversa") {
  const t = h("textarea", { class: "inp", rows: "3", maxlength: "3000", placeholder: "Escreva a resposta", "aria-label": "Resposta para a pessoa" });
  const recebida = [h("p", { class: "msg", text: "A pessoa escreveu:" }), h("blockquote", { text: x.texto || "Mandou foto, áudio ou arquivo. Abra a conversa para ver." })];
  if (!x.janela) return { corpo: [...recebida, h("p", { class: "lia-a", text: "Passaram as 24 horas da Meta. Abra a conversa para mandar um modelo aprovado." })], botoes: [h("button", { class: "btn sm green", type: "button", onclick: () => liaAbrir("conversa", x.telefone) }, "Abrir a conversa")] };
  let rascunho = null;
  return { corpo: [...recebida, t], botoes: [autorizar(async () => {
   const texto = t.value.trim(); if (!texto) return toast("Escreva a resposta ou peça uma para a LIA.");
   await liaRobo("responder", { lead_id: x.lead_id, texto }); if (rascunho) sb.rpc("lia_rascunho_uso", { p_id: rascunho, p_uso: "enviado", p_final: texto }).then(() => {}, () => {}); toast("Resposta enviada."); pronto();
  }), liaBt("LIA, escreva", "sec", async () => {
   const { data, error } = await sb.functions.invoke("lia", { body: { rascunho: { tel: x.telefone, nova: !!rascunho } } });
   if (error || !data || data.situacao !== "pronto") return toast((data && data.motivo) || "A LIA não conseguiu escrever agora. Você pode responder aqui mesmo.");
   rascunho = data.id; t.value = data.texto;
  })] };
 }
 const mudou = x.itens.filter((i) => i.mudou), resto = x.itens.filter((i) => !i.mudou), perfil = x.tipo === "perfil";
 const urls = (x.fotos || []).map((k) => /^https?:/.test(k) ? k : sb.storage.from("fotos-prestadores").getPublicUrl(k).data.publicUrl);
 const corpo = [
  perfil && !x.novo ? h("p", { class: "msg", text: mudou.length || x.fotos_mudaram ? "O que mudou desde a última conferência:" : "Nada mudou nos dados que aparecem no site." }) : h("p", { class: "msg", text: perfil ? "Primeira conferência deste perfil. É isto que o cliente vai ver:" : "O que a pessoa informou:" }),
  itens(perfil && !x.novo ? mudou : x.itens),
  urls.length ? h("div", { class: "lia-ft" }, urls.map((u) => h("a", { href: u, target: "_blank", rel: "noopener" }, h("img", { src: u, alt: "Foto do prestador", loading: "lazy" })))) : perfil ? h("p", { class: "msg", text: "Sem foto." }) : "",
  perfil && !x.novo && resto.length ? h("details", null, h("summary", { text: "Ver o perfil inteiro" }), itens(resto)) : "",
  h("p", { class: "lia-a", text: x.motivo || (perfil ? (x.pago ? "Ao autorizar, o perfil aparece no site." : "Ao autorizar, o perfil fica pronto. Ele entra no site quando a assinatura for ativada.") : x.manda_link ? "Ao autorizar, a LIA aprova o cadastro e manda o link de pagamento pelo WhatsApp." : "Ao autorizar, a ficha fica como aprovada. Nenhuma mensagem é enviada.") })];
 return { corpo, botoes: x.motivo ? [] : [autorizar(async () => {
  const r = await q(sb.rpc("lia_autorizar", { p_chave: s.chave, p_versao: x.versao }));
  if (r.aprovar) try { await liaRobo("aprovar", { lead_id: r.aprovar }); r.aviso = "Cadastro aprovado. O link de pagamento foi enviado."; } catch (e) {
   if (await q(sb.rpc("lia_autorizar_volta", { p_chave: s.chave }))) throw new Error("O cadastro não foi aprovado: " + e.message); r.aviso = "Cadastro aprovado, mas a mensagem não saiu: " + e.message; }
  toast(r.aviso); pronto();
 })] };
}
/* o que a LIA não soube responder: a resposta vai para a pessoa e, se marcado, a LIA passa a saber */
function liaPergunta(x) {
 const linha = h("div", { class: "lia-s" }), t = h("textarea", { class: "inp", rows: "3", maxlength: "3000", placeholder: "Escreva a resposta", "aria-label": "Resposta para " + x.nome });
 const aprende = h("input", { type: "checkbox", checked: true, "aria-label": "Ensinar esta resposta para a LIA" }), pode = x.janela && x.lead_id;
 const responder = liaBt("", "green", async () => {
  const texto = t.value.trim(); if (!texto) return toast("Escreva a resposta.");
  await liaRobo("responder", { lead_id: x.lead_id, texto }); linha.remove();
  const r = await q(sb.rpc("lia_pergunta_fecha", { p_id: x.id, p_resposta: texto, p_aprende: aprende.checked })); toast("Resposta enviada. " + r.aviso);
 }); responder.append(ic("check"), "Responder");
 linha.append(h("div", { class: "lia-t" }, h("button", { class: "lia-nome", type: "button", title: "Abrir a conversa", onclick: () => liaAbrir("conversa", x.telefone) }, x.nome), h("small", { text: ha(x.criado) })),
  h("blockquote", { text: x.pergunta || "Mandou foto, áudio ou arquivo. Abra a conversa para ver." }), x.motivo ? h("p", { class: "msg", text: x.motivo }) : "",
  pode ? t : h("p", { class: "lia-a", text: x.janela ? "Este número ainda não tem cadastro. Responda pela conversa." : "Passaram as 24 horas da Meta. Abra a conversa para mandar um modelo aprovado." }),
  pode ? h("div", { class: "tog" }, h("b", { text: "Ensinar para a LIA" }), h("label", { class: "sw" }, aprende, h("span"))) : "",
  h("div", { class: "chips" }, pode ? responder : h("button", { class: "btn sm green", type: "button", onclick: () => liaAbrir("conversa", x.telefone) }, "Abrir a conversa"), liaBt("Dispensar", "sec", async () => { await q(sb.rpc("lia_pergunta_fecha", { p_id: x.id, p_resposta: null, p_aprende: false })); linha.remove(); toast("Dispensada."); })));
 return linha;
}
function liaSugestao(s, aoDecidir, comTexto, auto, cartao, conferir) {
 const p = LIA_PRIO[s.prioridade] || LIA_PRIO[3], linha = h("div", { class: "lia-s" }), aviso = h("p", { class: "lia-a" }), ultima = s.envio && s.envio.ultima;
 /* o texto do cartão é sempre o que vai sair: fora das 24 horas, o do modelo aprovado */
 const texto = liaTextoDe(s, cartao), envia = cartao && cartao.pode;
 const mostra = (rotulo, cor, t) => aviso.replaceChildren(pill(rotulo, cor), t ? " " + t : "");
 const naoVai = (motivo) => aviso.replaceChildren("A LIA não consegue enviar agora. " + motivo);
 /* aprovar = a LIA envia na hora ou, sem poder agora, põe na fila */
 const aprovar = liaBt("", "green", async () => {
  const x = await q(sb.rpc("lia_aprovar_envio", { p_chave: s.chave }));
  if (x.situacao === "enviada") { toast("Autorizada. A mensagem está saindo agora."); return aoDecidir(linha, texto); }
  if (x.situacao === "na_fila") { toast("Autorizada. Ela está na fila."); mostra("Na fila", "azul", x.motivo + " A LIA envia assim que puder."); aprovar.replaceWith(tirar); return; }
  naoVai(x.motivo); aprovar.remove();
 });
 aprovar.append(ic("check"), "Autorizar");
 const tirar = liaBt("Tirar da fila", "sec", async () => { await q(sb.rpc("lia_aprovar_cancela", { p_chave: s.chave })); toast("Saiu da fila. Nada foi enviado."); aviso.replaceChildren(); tirar.replaceWith(aprovar); });
 const dispensar = liaBt("Dispensar", "sec", async () => { await q(sb.rpc("lia_decidir", { p_chave: s.chave, p_decisao: "dispensada" })); toast("Dispensada por 30 dias."); aoDecidir(linha, null); });
 /* o cliente não quer mais: guarda o motivo e tira da lista */
 const desistiu = () => { const k = h("select", { class: "sel", "aria-label": "Motivo da desistência" }, h("option", { value: "", text: "Desistiu porque…" }), Object.entries(LIA_DESISTIU).map(([v, t]) => h("option", { value: v, text: t })));
  k.onchange = async () => { if (!k.value) return; try { await q(sb.rpc("lia_desistencia", { p_chave: s.chave, p_motivo: k.value })); toast("Motivo guardado."); aoDecidir(linha, null); } catch (e) { k.value = ""; erro(e); } }; return k; };
 if (cartao && cartao.na_fila) mostra("Na fila", "azul", (cartao.motivo || cartao.espera || "") + " A LIA envia assim que puder.");
 else if (cartao && !envia) naoVai(cartao.motivo);
 else if (auto && !auto.motivo) mostra("A LIA vai enviar", "verde", "");
 else if (envia && (cartao.motivo || cartao.espera)) mostra("Vai para a fila", "cinza", cartao.motivo || cartao.espera);
 const caso = !cartao && conferir ? liaConferir(s, conferir, () => aoDecidir(linha, null)) : null;
 linha.append(h("div", { class: "lia-t" }, pill(p[0], p[1]), h("button", { class: "lia-nome", type: "button", title: "Ver detalhes", onclick: () => liaAbrir(s.alvo_tipo, s.alvo_id) }, s.titulo), h("small", { text: ha(s.desde) })),
  h("p", { text: s.motivo }), ultima ? h("p", { class: "msg", text: "Última mensagem enviada para a pessoa: " + DT(ultima) + "." }) : "", envia && comTexto && texto ? h("blockquote", { text: texto }) : "", ...(caso ? caso.corpo : []), aviso,
  h("div", { class: "chips" }, cartao && cartao.na_fila ? tirar : envia ? aprovar : cartao ? "" : caso ? caso.botoes : h("button", { class: "btn sm green", type: "button", onclick: () => liaAbrir(s.alvo_tipo, s.alvo_id) }, "Abrir"), dispensar, s.tipo === "pedido_incompleto" ? desistiu() : ""));
 return linha;
}
function liaRegra(r) {
 const liga = h("input", { type: "checkbox", checked: r.ligada, "aria-label": "Sugerir: " + r.titulo });
 const lim = h("input", { class: "inp", type: "number", min: "0", max: "50", value: r.limite_dia, "aria-label": "Limite por dia: " + r.titulo });
 const salvar = async () => {
  const n = Number(lim.value);
  if (!Number.isInteger(n) || n < 0 || n > 50) { lim.value = r.limite_dia; return toast("O limite vai de 0 a 50 por dia."); }
  try { await q(sb.rpc("lia_regra", { p_tipo: r.tipo, p_ligada: liga.checked, p_limite: n })); r.ligada = liga.checked; r.limite_dia = n; toast("Regra salva."); }
  catch (e) { liga.checked = r.ligada; lim.value = r.limite_dia; erro(e); }
 };
 liga.onchange = salvar; lim.onchange = salvar;
 return h("div", { class: "tog" }, h("b", { text: r.titulo }), h("div", { class: "lia-r" }, h("label", null, "Por dia ", lim), h("label", { class: "sw" }, liga, h("span"))));
}
const LIA_ABAS = [["hoje", "Hoje"], ["conversa", "Conversa"], ["operacao", "Operação"], ["tarefas", "Tarefas"], ["aprovacoes", "Aprovações"], ["gestao", "Gestão"], ["memoria", "Memória"], ["ajustes", "Ajustes"]];
const LIA_NIVEL = { alto: ["Grave", "vermelho"], medio: ["Atenção", "amarelo"], baixo: ["Melhoria", "azul"] };
const LIA_TEMA = { decisao: "Decisão", regra: "Regra", preferencia: "Preferência", aprendizado: "Aprendizado", contexto: "Contexto" };
const LIA_ACAO = { robo_limite_dia: "Limite diário do robô", divulgacao_limite_dia: "Limite diário da divulgação", robo_ligado: "Robô do WhatsApp", divulgacao_contatos_ligada: "Divulgação para contatos", campanha_rascunho: "Rascunho de campanha" };
const LIA_SIT = { pendente: ["Esperando você", "amarelo"], executada: ["Feita", "verde"], recusada: ["Recusada", "cinza"], desfeita: ["Desfeita", "azul"], vencida: ["Venceu", "cinza"] };
const LIA_QUEM = { lia: "LIA", rotina: "Rotina automática", pessoa: "Administração" };
const LIA_MODELO = { "claude-opus-5-6": "Mais completo (Opus)", "claude-sonnet-5-6": "Intermediário, cerca de metade do custo (Sonnet)", "claude-haiku-5-5": "Mais barato e mais simples (Haiku)" };
const US = (n) => "US$ " + Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const diaBR = (s) => s ? String(s).slice(0, 10).split("-").reverse().slice(0, 2).join("/") : "";
const liaCard = (icone, titulo, ...resto) => h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic(icone), titulo)), resto);
const liaBt = (txt, classe, fazer) => { const b = h("button", { class: "btn sm " + classe, type: "button" }, txt); b.onclick = async () => { b.disabled = true; try { await fazer(); } catch (e) { erro(e); } finally { b.disabled = false; } }; return b; };
/* grava no banco e recarrega a mesma aba */
const liaFaz = (nome, args, aviso) => async () => { await q(sb.rpc(nome, args)); if (aviso) toast(aviso); await reabrir(); };
const liaNumeros = (xs) => h("div", { class: "lia-n" }, xs.filter(Boolean).map(([n, v, p]) => h("div", null, h("b", { text: v }), h("span", { text: n }), p ? h("small", { text: p }) : null)));
let LIA_ABA = "hoje", LIA_OCUPADA = false;
const LIA_ENVIO = { enviando: ["Enviando", "azul"], enviada: ["Enviada", "azul"], entregue: ["Entregue", "azul"], lida: ["Lida", "azul"], nao_entregue: ["Não entregue", "vermelho"], falhou: ["Não saiu", "vermelho"], incerta: ["Sem confirmação", "amarelo"] };
/* envio automático: liga, pausa, mostra o que vai sair e o que já saiu */
function liaAuto(a) {
 const vao = a.fila.filter((f) => !f.motivo), muda = (liga) => liaFaz("lia_auto_ajusta", { p_ligada: liga, p_limite: a.limite }, liga ? "Envio automático ligado." : "Envio automático desligado.");
 const vaoSair = h("details", { class: "lia-g" }, h("summary", null, h("b", { text: a.ligada ? "Próximas mensagens" : "O que ela enviaria" }), h("span", { class: "pill p-cinza", text: N(vao.length) })),
  vao.length ? vao.map((f) => h("div", { class: "lia-s" }, h("div", { class: "lia-t" }, h("b", { text: f.titulo })), h("blockquote", { text: f.texto }))) : h("div", { class: "msg", text: "Ninguém pode receber mensagem agora. O motivo está em cada sugestão." }));
 const jaForam = a.envios.length ? h("details", { class: "lia-g" }, h("summary", null, h("b", { text: "O que ela já enviou" }), h("span", { class: "pill p-cinza", text: N(a.envios.length) })),
  tabela([["Quando", (x) => DT(x.criado)], ["Assunto", (x) => x.titulo], ["Mensagem", (x) => x.texto], ["Situação", (x) => { const k = x.resolveu ? ["Resolvido", "verde"] : x.respondeu ? ["Respondeu", "verde"] : LIA_ENVIO[x.situacao]; return pill(k[0], k[1]); }]], a.envios, (x) => liaAbrir(x.alvo_tipo, x.alvo_id))) : "";
 return liaCard("send", "Envio automático", h("p", { style: "margin:0 0 10px" }, pill(a.ligada ? "Ligado" : "Desligado", a.ligada ? "verde" : "cinza"), " " + (a.ligada ? N(a.hoje) + " de " + N(a.limite) + " mensagens hoje." + (a.bloqueio ? " " + a.bloqueio : "") : "A LIA só envia o que você autorizar nos cartões abaixo.")),
  h("div", { class: "chips" }, a.ligada ? liaBt("Parar os envios", "sec", muda(false)) : liaBt("Ligar", "", async () => { if (confirm("Ligar o envio automático? A LIA vai enviar até " + N(a.limite) + " mensagens por dia, uma por vez, das 8h às 20h. Elas saem do mesmo limite do robô, que continua em " + N(a.total) + " por dia no total.")) await muda(true)(); }), h("button", { class: "btn sm sec", type: "button", onclick: () => liaIr("ajustes") }, "Ajustar")), vaoSair, jaForam);
}

function liaHoje(c, d, p, a) {
 const dela = new Set(p.tarefas.filter((t) => t.situacao === "aberta" && !liaSua(t)).map((t) => t.titulo)), suas = p.tarefas.filter((t) => t.situacao === "aberta" && t.dono === "voce").length;
 const graves = p.achados.filter((a) => a.situacao === "aberto" && a.nivel === "alto" && a.tipo === "problema" && !dela.has(a.titulo)), espera = p.aprovacoes.filter((a) => a.situacao === "pendente").length;
 if (p.ajustes.pausada) c.append(h("div", { class: "al medio" }, ic("alert"), "A LIA está pausada: não verifica a operação, não conversa, não envia e não propõe nada. Religue em Ajustes."));
 if (graves.length || espera || suas) c.append(liaCard("alert", "Precisa de você", h("div", { class: "lia-al" },
  graves.map((a) => h("button", { class: "al alto", type: "button", onclick: () => liaIr("operacao") }, ic("alert"), a.titulo)), espera ? h("button", { class: "al medio", type: "button", onclick: () => liaIr("aprovacoes") }, ic("clock"), espera + (espera === 1 ? " pedido espera" : " pedidos esperam") + " a sua aprovação") : null,
  suas ? h("button", { class: "al medio", type: "button", onclick: () => liaIr("tarefas") }, ic("clip"), suas + (suas === 1 ? " tarefa precisa" : " tarefas precisam") + " de você. A LIA cuida das outras") : null)));
 const pergs = a.perguntas || []; if (pergs.length) c.append(liaCard("alert", "A LIA não soube responder", pergs.map(liaPergunta)));
 c.append(liaAuto(a)); const auto = Object.fromEntries(a.ligada ? a.fila.map((f) => [f.chave, f]) : []);
 const conta = h("span", { class: "pill p-azul" }), lista = h("div");
 const semNada = () => { const n = lista.querySelectorAll(".lia-s:not(.feita)").length; conta.textContent = N(n); if (!lista.children.length) lista.append(vazio("Tudo em dia.", "Quando aparecer algo para fazer, a LIA mostra aqui.")); };
 const some = (linha, texto) => {
  if (texto) { linha.classList.add("feita"); linha.replaceChildren(h("div", { class: "lia-t" }, pill("Enviando", "verde"), h("small", { text: "O resultado aparece em O que ela já enviou." })), h("blockquote", { text: texto })); }
  else linha.remove();
  semNada();
 };
 /* cartões do mesmo tipo ficam juntos, com o texto igual uma vez só */
 const grupos = new Map(); d.sugestoes.forEach((s) => grupos.set(s.tipo, [...(grupos.get(s.tipo) || []), s]));
 for (const [tipo, xs] of grupos) {
  const t0 = liaTextoDe(xs[0], a.cartoes[xs[0].chave]), texto = xs.length > 1 && xs.every((x) => liaTextoDe(x, a.cartoes[x.chave]) === t0) ? t0 : null, ct = h("span", { class: "pill p-cinza", text: N(xs.length) });
  const g = h("details", { class: "lia-g", open: xs[0].prioridade === 1 || grupos.size === 1 }, h("summary", null, h("b", { text: (d.regras.find((r) => r.tipo === tipo) || {}).titulo || xs[0].titulo }), ct), texto ? h("div", { class: "lia-gt" }, "Texto para todos:", h("blockquote", { text: texto })) : "");
  const tira = (linha, t) => { some(linha, t); const n = g.querySelectorAll(".lia-s:not(.feita)").length; ct.textContent = N(n); if (!g.querySelector(".lia-s")) { g.remove(); semNada(); } };
  g.append(...xs.map((s) => liaSugestao(s, tira, !texto, auto[s.chave], a.cartoes[s.chave], (a.conferir || {})[s.chave]))); lista.append(g);
 }
 semNada();
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("clip"), "Com quem falar agora"), conta), lista));
 c.append(liaCard("chart", "Últimos 7 dias", liaNumeros(d.semana.map((x) => [x.nome, N(x.agora), "7 dias antes: " + N(x.antes)]))));
 c.append(liaCard("clock", "Resumos da LIA", p.relatorios.length ? p.relatorios.map((r) => {
  const n = r.dados.numeros, a = r.dados.antes, t = r.dados.tarefas;
  return h("details", { class: "lia-rel" }, h("summary", { text: (r.tipo === "diaria" ? "Dia " : "Semana até ") + diaBR(r.dia) + ": " + N(n.pedidos) + " pedidos, " + N(n.cadastros) + " cadastros, " + BRL(n.recebido) }),
   liaNumeros([["Pedidos", N(n.pedidos), "antes: " + N(a.pedidos)], ["Interessados", N(n.interessados), "antes: " + N(a.interessados)], ["Aprovados", N(n.aprovados), "antes: " + N(a.aprovados)], ["Recebido", BRL(n.recebido), "antes: " + BRL(a.recebido)], ["Mensagens não entregues", N(n.mensagens_nao_entregues), "de " + N(n.mensagens_enviadas) + " enviadas"], ["Tarefas abertas", N(t.abertas), N(t.atrasadas) + " atrasadas"]]),
   r.dados.achados.length ? h("ul", null, r.dados.achados.map((x) => h("li", { text: x.titulo }))) : h("p", { text: "Nenhum problema aberto." }));
 }) : vazio("Nenhum resumo ainda.", "O do dia sai às 7h30 e o da semana, às segundas.")));
}

function liaTexto(t) { return h("div", { class: "lia-tx" }, String(t || "").split(/(\*\*[^*\n]+\*\*)/).map((x) => /^\*\*.+\*\*$/.test(x) ? h("b", { text: x.slice(2, -2) }) : x)); }
function liaFala(x) {
 const nomes = [...new Set((x.consultas || []).filter((k) => k.ok).map((k) => k.nome))];
 return h("div", { class: "lia-f" }, h("div", { class: "eu", text: x.pergunta }),
  x.situacao === "pensando" ? h("div", { class: "ela esp", text: "Consultando os dados…" }) : x.situacao === "erro" ? h("div", { class: "ela al medio" }, ic("alert"), x.erro || "Não consegui responder.") :
   h("div", { class: "ela" }, liaTexto(x.resposta), h("small", { text: DT(x.criado || new Date()) + (nomes.length ? " · Consultou: " + nomes.join(", ") : " · Sem consulta aos dados") })));
}
function liaConversa(c, p) {
 if (!p.ajustes.chave) { c.append(liaCard("msg", "Conversa com a LIA", vazio("Falta a chave da inteligência artificial.", "O resto da central funciona sem ela. Guarde a chave em Ajustes para conversar."), h("div", { class: "chips" }, liaBt("Abrir Ajustes", "", async () => liaIr("ajustes"))))); return; }
 const falas = h("div", { class: "lia-c", "aria-live": "polite" }, p.conversa.map(liaFala)), campo = h("textarea", { class: "inp", rows: "2", maxlength: "2000", placeholder: "Pergunte sobre a Facilita JF", "aria-label": "Pergunta para a LIA" }), envia = h("button", { class: "btn", type: "submit" }, ic("send"), "Perguntar");
 const ideias = h("div", { class: "lia-i" }, ["O que devo fazer hoje?", "Como foi a semana?", "Quais serviços têm pedido e não têm prestador?", "Qual mensagem do WhatsApp trouxe mais resposta?"].map((t) => h("button", { class: "btn sm sec", type: "button", onclick: () => { campo.value = t; form.requestSubmit(); } }, t)));
 const form = h("form", { class: "lia-p" }, campo, envia);
 form.onsubmit = async (e) => {
  e.preventDefault(); const pergunta = campo.value.trim(); if (!pergunta || LIA_OCUPADA) return;
  LIA_OCUPADA = true; envia.disabled = true; campo.value = ""; let fala = liaFala({ pergunta, situacao: "pensando" }); falas.append(fala); fala.scrollIntoView({ block: "nearest" });
  let r;
  try {
   const { data, error } = await sb.functions.invoke("lia", { body: { pergunta } });
   let m = error && error.message; if (error && error.context && error.context.json) try { m = (await error.context.json()).erro || m; } catch { /* fica a mensagem geral */ }
   r = error ? { pergunta, situacao: "erro", erro: /Failed to send|fetch/i.test(m) ? "Sem conexão agora. Atualize a página para ver se a resposta chegou." : m.charAt(0).toUpperCase() + m.slice(1) } : { pergunta, situacao: "pronta", resposta: data.resposta, consultas: data.consultas };
  } catch { r = { pergunta, situacao: "erro", erro: "Sem conexão agora. Atualize a página para ver se a resposta chegou." }; }
  const nova = liaFala(r); fala.replaceWith(nova); nova.scrollIntoView({ block: "nearest" }); LIA_OCUPADA = false; envia.disabled = false;
  if (r.situacao === "erro") campo.value = pergunta;
 };
 campo.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && innerWidth > 700) { e.preventDefault(); form.requestSubmit(); } };
 c.append(liaCard("msg", "Conversa com a LIA", falas, ideias, form, h("div", { class: "msg", text: "A LIA consulta o sistema e pode errar na leitura: confira antes de decidir. Ela não envia mensagem, não cobra e não muda cadastro. Gasto de hoje: " + US(p.ajustes.gasto_hoje) + " de " + US(p.ajustes.limite) + "." })));
}

function liaOperacao(c, p) {
 const linha = (a) => { const n = LIA_NIVEL[a.nivel]; return h("div", { class: "lia-s" }, h("div", { class: "lia-t" }, a.situacao === "resolvido" ? pill("Resolvido", "verde") : a.situacao === "ignorado" ? pill("Ignorado", "cinza") : pill(n[0], n[1]), h("b", { text: a.titulo }), h("small", { text: a.situacao === "resolvido" ? "Resolvido " + ha(a.resolvido_em).toLowerCase() : "Desde " + DT(a.visto_primeiro) })),
  a.situacao === "resolvido" ? null : [h("p", null, h("b", { text: "Impacto: " }), a.impacto), h("p", null, h("b", { text: "Correção: " }), a.sugestao), a.vezes > 1 ? h("p", { class: "msg", text: "Já apareceu " + a.vezes + " vezes." }) : null,
   h("div", { class: "chips" }, a.situacao === "ignorado" ? liaBt("Voltar a acompanhar", "sec", liaFaz("lia_achado_situacao", { p_chave: a.chave, p_situacao: "aberto" })) : [p.tarefas.some((x) => x.situacao === "aberta" && x.titulo === a.titulo) ? liaBt("Ver o andamento", "", () => liaIr("tarefas")) : liaBt("Deixar com a LIA", "", liaFaz("lia_tarefa_criar", { p_titulo: a.titulo.slice(0, 200), p_detalhe: a.sugestao, p_prioridade: a.nivel === "alto" ? 1 : 2 }, "A LIA assumiu. Veja em Tarefas.")), liaBt("Ignorar", "sec", liaFaz("lia_achado_situacao", { p_chave: a.chave, p_situacao: "ignorado" }, "Ignorado. A LIA não insiste nesse ponto."))])]); };
 const grupo = (t, i, f, nada) => { const xs = p.achados.filter(f); if (xs.length || nada) c.append(liaCard(i, t, xs.length ? xs.map(linha) : vazio(nada, "A LIA verifica a operação de hora em hora."))); };
 c.append(h("div", { class: "chips" }, liaBt("Verificar agora", "", async () => { const r = await q(sb.rpc("lia_verificar_agora")); toast(r.pausada ? "A LIA está pausada." : r.ocupada ? "Já há uma verificação em andamento." : "Verificado: " + N(r.abertos) + " em aberto."); await reabrir(); }), h("a", { class: "btn sm sec", href: "/painel/saude.html" }, ic("shield"), "Saúde do sistema")));
 grupo("Problemas", "alert", (a) => a.situacao === "aberto" && a.tipo === "problema", "Nenhum problema aberto."); grupo("Oportunidades", "target", (a) => a.situacao === "aberto" && a.tipo === "oportunidade");
 grupo("Ignorados", "x", (a) => a.situacao === "ignorado"); grupo("Resolvidos nos últimos 14 dias", "check", (a) => a.situacao === "resolvido");
 const r = p.rascunhos; if (r) c.append(liaCard("wa", "Sugestões da LIA no WhatsApp em 30 dias", liaNumeros([["Escritas", N(r.feitos)], ["Enviadas sem mudança", N(r.enviados)], ["Enviadas com mudança", N(r.editados)], ["Não usadas", N(r.nao_usados)], ["Passadas para você", N(r.para_pessoa)], ["Com erro", N(r.erros)]]), h("div", { class: "msg", text: "A sugestão aparece ao abrir uma conversa sem resposta. Esses números vão mostrar se a LIA pode, mais tarde, responder sozinha." })));
 c.append(liaCard("globe", "Integrações", p.integracoes.map((x) => h("div", { class: "tog" }, h("div", null, h("b", { text: x.nome }), x.ultimo ? h("div", { class: "msg", style: "margin:2px 0 0", text: x.o_que.charAt(0).toUpperCase() + x.o_que.slice(1) + ": " + DT(x.ultimo) }) : null), pill(x.ligada ? "Configurada" : "Falta configurar", x.ligada ? "verde" : "amarelo")))));
}

/* tarefa sem dono foi criada por uma pessoa ou ainda não passou pela LIA */
const liaSua = (x) => !x.dono || x.dono === "voce";
const LIA_LEVA = { aprovacoes: ["Ver o pedido", () => liaIr("aprovacoes")], hoje: ["Conferir", () => liaIr("hoje")], financeiro: ["Abrir Financeiro", () => abrir("financeiro")], conversas: ["Abrir conversas", () => abrir("whatsapp")], pedidos: ["Abrir pedidos", () => abrir("pedidos")] };
function liaTarefas(c, p) {
 const t = h("input", { class: "inp", maxlength: "200", required: true, placeholder: "O que precisa ser feito", "aria-label": "Nova tarefa" }), v = h("input", { class: "inp", type: "date", "aria-label": "Prazo" }), pr = h("select", { class: "sel", "aria-label": "Prioridade" }, [[1, "Urgente"], [2, "Importante"], [3, "Quando der"]].map(([k, n]) => h("option", { value: k, selected: k === 2 }, n)));
 const form = h("form", { class: "filtros" }, t, v, pr, h("button", { class: "btn sm", type: "submit" }, ic("plus"), "Criar"));
 form.onsubmit = async (e) => { e.preventDefault(); try { await liaFaz("lia_tarefa_criar", { p_titulo: t.value.trim(), p_vence: v.value || null, p_prioridade: Number(pr.value) }, "Tarefa criada.")(); } catch (x) { erro(x); } };
 const ab = p.tarefas.filter((x) => x.situacao === "aberta"), fe = p.tarefas.filter((x) => x.situacao !== "aberta");
 const linha = (x) => { const k = LIA_PRIO[x.prioridade], sua = liaSua(x), atr = sua && x.vence && x.vence < hojeSP(), ir = LIA_LEVA[x.acao];
  return h("div", { class: "lia-s" }, h("div", { class: "lia-t" }, sua ? pill(k[0], k[1]) : null, h("b", { text: x.titulo }), h("small", { class: atr ? "lia-atr" : null, text: !sua ? "Desde " + diaBR(x.criado) : x.vence ? (atr ? "Atrasada desde " : "Até ") + diaBR(x.vence) : "Sem prazo" })),
   x.andamento || x.detalhe ? h("p", { text: x.andamento || x.detalhe }) : null,
   sua ? h("div", { class: "chips" }, x.acao === "proposito" ? liaBt("Foi de propósito", "green", liaFaz("lia_tarefa_proposito", { p_id: x.id }, "Anotado. A tarefa saiu da lista.")) : null, ir ? liaBt(ir[0], "", ir[1]) : null,
    x.acao === "proposito" ? null : liaBt("Feita", ir ? "sec" : "green", liaFaz("lia_tarefa_situacao", { p_id: x.id, p_situacao: "feita" }, "Tarefa feita.")), liaBt("Cancelar", "sec", liaFaz("lia_tarefa_situacao", { p_id: x.id, p_situacao: "cancelada" }))) : null); };
 const suas = ab.filter(liaSua), dela = ab.filter((x) => x.dono === "lia"), espera = ab.filter((x) => x.dono === "espera");
 /* vários sumiços de uma vez costumam ser a mesma limpeza: uma decisão só, com a lista à vista */
 const sumiu = suas.filter((x) => x.acao === "proposito"), junta = sumiu.length > 1 ? h("div", { class: "lia-s" }, h("div", { class: "lia-t" }, h("b", { text: N(sumiu.length) + " itens sumiram do sistema" })), h("p", { text: "Foi você quem mandou retirar? Se foi, um toque encerra todos." }),
  h("details", { class: "lia-g" }, h("summary", null, "Ver a lista"), h("ul", null, sumiu.map((x) => h("li", { text: x.titulo.replace("Sumiu do sistema: ", "") })))),
  h("div", { class: "chips", style: "margin-top:12px" }, liaBt("Foi de propósito, encerrar todos", "green", async () => { for (const x of sumiu) await q(sb.rpc("lia_tarefa_proposito", { p_id: x.id })); toast("Anotado. As tarefas saíram da lista."); await reabrir(); }))) : null;
 c.append(liaCard("clip", "Precisa de você", form, suas.length ? [junta, suas.filter((x) => !junta || x.acao !== "proposito").map(linha)] : vazio("Nada depende de você agora.", "A LIA cuida do resto e avisa aqui quando precisar de uma decisão.")));
 if (dela.length) c.append(liaCard("refresh", "A LIA está cuidando", dela.map(linha)));
 if (espera.length) c.append(liaCard("clock", "A LIA está acompanhando", espera.map(linha)));
 if (fe.length) c.append(liaCard("check", "Encerradas nos últimos 14 dias", tabela([["Tarefa", (x) => x.titulo], ["Situação", (x) => pill(x.situacao === "feita" ? "Feita" : "Cancelada", x.situacao === "feita" ? "verde" : "cinza")], ["Resultado", (x) => x.resultado], ["Quando", (x) => DT(x.encerrada_em)]], fe)));
}

function liaAprovacoes(c, p) {
 const vl = (v) => v == null ? "—" : v === "sim" ? "ligado" : v === "nao" ? "desligado" : String(v), pe = p.aprovacoes.filter((x) => x.situacao === "pendente"), ou = p.aprovacoes.filter((x) => x.situacao !== "pendente");
 const oque = (x) => x.acao === "campanha_rascunho" ? "Criar o rascunho “" + x.valor.nome + "”" : LIA_ACAO[x.acao] + ": de " + vl(x.antes) + " para " + vl(x.valor);
 c.append(liaCard("shield", "Esperando a sua decisão", h("div", { class: "msg", style: "margin:0 0 6px", text: "Nada muda antes de você aprovar. Preço, cobrança, envio em massa e exclusão não passam por aqui: a LIA não faz." }),
  pe.length ? pe.map((x) => h("div", { class: "lia-s" }, h("div", { class: "lia-t" }, pill("Pedido por " + LIA_QUEM[x.origem], "azul"), h("b", { text: oque(x) }), h("small", { text: ha(x.pedido_em) })), h("p", { text: x.motivo }), x.valor.mensagem ? [h("blockquote", { text: x.valor.mensagem }), h("p", { class: "msg", text: "Aprovar cria só o rascunho na Central de Marketing. Nada é enviado." })] : null,
   h("div", { class: "chips" }, liaBt("Aprovar", "green", liaFaz("lia_aprovacao_decidir", { p_id: x.id, p_aprova: true }, "Aprovado e feito.")), liaBt("Recusar", "sec", liaFaz("lia_aprovacao_decidir", { p_id: x.id, p_aprova: false }, "Recusado."))))) : vazio("Nada esperando.", "Quando a LIA propuser uma mudança, ela aparece aqui.")));
 if (ou.length) c.append(liaCard("clock", "Decididas", ou.map((x) => { const s = LIA_SIT[x.situacao]; return h("div", { class: "lia-s" }, h("div", { class: "lia-t" }, pill(s[0], s[1]), h("b", { text: oque(x) }), h("small", { text: DT(x.decidido_em) + (x.quem ? " por " + x.quem : "") })), x.situacao === "executada" ? h("div", { class: "chips" }, liaBt("Desfazer", "sec", liaFaz("lia_aprovacao_desfazer", { p_id: x.id }, "Desfeito: voltou ao que era."))) : null); })));
}

async function liaGestao(c, p) {
 const fm = (u, v) => v == null ? "Sem dado" : u === "reais" ? BRL(v) : u === "porcento" ? N(v) + "%" : N(v);
 c.append(liaCard("target", "Metas", p.metas.map((m) => {
  const alvo = h("input", { class: "inp", type: "number", min: "1", step: "any", value: m.alvo, "aria-label": "Alvo: " + m.titulo }), prazo = h("input", { class: "inp", type: "date", value: m.prazo, "aria-label": "Prazo: " + m.titulo }), pct = m.alvo && m.agora != null ? Math.min(100, Math.round(100 * m.agora / m.alvo)) : null;
  return h("div", { class: "lia-m" }, h("div", null, h("b", { text: m.titulo }), h("span", { text: fm(m.unidade, m.agora) + (m.alvo ? " de " + fm(m.unidade, m.alvo) + " (" + pct + "%)" : ", sem alvo definido") }), pct != null ? h("div", { class: "lia-b" }, h("i", { style: "width:" + pct + "%" })) : null, m.por_semana ? h("small", { text: "Para chegar lá: " + N(m.por_semana) + " novos por semana até " + diaBR(m.prazo) + "." }) : null),
   h("details", null, h("summary", { text: "Mudar" }), h("div", { class: "lia-r" }, alvo, prazo, liaBt("Salvar", "", async () => { await liaFaz("lia_meta_salvar", { p_chave: m.chave, p_alvo: alvo.value ? Number(alvo.value) : null, p_prazo: prazo.value || null }, "Meta salva.")(); }))));
 })));
 const corpo = h("div", { class: "lia-g" }), dias = h("select", { class: "sel", "aria-label": "Período" }, [7, 30, 90].map((n) => h("option", { value: n, selected: n === 30 }, "Últimos " + n + " dias")));
 const carregar = async () => {
  corpo.replaceChildren(h("div", { class: "load", text: "Calculando…" })); let a, radar, rec; try { [a, radar, rec] = await Promise.all([q(sb.rpc("lia_analise", { p_dias: Number(dias.value) })), q(sb.rpc("lia_radar_ver")), q(sb.rpc("lia_recuperacao"))]); } catch (e) { corpo.replaceChildren(vazio("Não foi possível calcular.", e.message)); return; }
  const n = a.agora, b = a.antes, f = a.financeiro, cmp = (k, fmt = N) => [fmt(n[k]), "antes: " + fmt(b[k])], tx = (x, y) => y ? Math.round(100 * x / y) + "%" : "—";
  corpo.replaceChildren(
   liaCard("chart", "Resultado do período", liaNumeros([["Pedidos", ...cmp("pedidos")], ["Pedidos concluídos", ...cmp("pedidos_concluidos")], ["Nota média", n.nota_media == null ? "—" : N(n.nota_media), N(n.avaliacoes) + " avaliações"], ["Interessados", ...cmp("interessados")], ["Aprovados", ...cmp("aprovados")], ["Pagamentos", ...cmp("pagamentos")], ["Recebido", ...cmp("recebido", BRL)], ["Pediram para parar", ...cmp("pararam_contato")]]), n.pedidos < 10 ? h("div", { class: "msg", text: "Ainda são poucos pedidos para tirar conclusão." }) : null),
   liaCard("wallet", "Mensalidades", liaNumeros([["Assinantes", N(f.assinantes)], ["Vencidas", N(f.vencidas)], ["Vencem em 7 dias", N(f.vencem_7_dias)], ["Vencem em 30 dias", N(f.vencem_30_dias), f.proximo_vencimento ? "próxima: " + DIA(f.proximo_vencimento) : null], ["Por mês, se todos renovarem", BRL(f.se_todos_renovarem), "é um teto, não uma previsão"], f.tem_gastos_anotados ? ["Gastos do período", BRL(f.gastos_no_periodo || 0)] : null]), f.tem_gastos_anotados ? null : h("div", { class: "msg", text: "Nenhum gasto foi anotado, então ainda não dá para calcular o lucro." })),
   liaCard("wrench", "Procura por serviço em 90 dias", tabela([["Serviço", (x) => x.servico], ["Pedidos", (x) => N(x.pedidos), "n"], ["Sem prestador", (x) => N(x.sem_prestador), "n"], ["Prestadores ativos", (x) => x.ativos ? N(x.ativos) : pill("Nenhum ativo", "vermelho"), "n"], ["Contatos na base", (x) => N(x.na_base), "n"]], a.demanda_90_dias)),
   liaCard("pin", "Radar de demanda por bairro em 90 dias", tabela([["Bairro", (x) => x.bairro], ["Serviço", (x) => x.servico], ["Pedidos", (x) => N(x.pedidos), "n"], ["Parados", (x) => x.parados ? pill(N(x.parados), "vermelho") : "0", "n"], ["Prestadores ativos", (x) => N(x.ativos) + (x.ativos_no_bairro ? " (" + N(x.ativos_no_bairro) + " no bairro)" : ""), "n"], ["O que fazer", (x) => x.acao]], radar), radar.length < 20 ? h("div", { class: "msg", text: "Ainda são poucos pedidos. Use como pista, não como tendência." }) : null),
   liaCard("users", "Clientes que não terminaram o pedido", h("p", { style: "margin:0 0 8px", text: rec.parados ? N(rec.parados) + (rec.parados === 1 ? " cliente parou" : " clientes pararam") + " no meio do pedido. Eles estão na aba Hoje." : "Ninguém parado no meio do pedido agora." }), rec.motivos.length ? tabela([["Motivo da desistência, 90 dias", (x) => LIA_DESISTIU[x.motivo] || x.motivo], ["Vezes", (x) => N(x.vezes), "n"]], rec.motivos) : null),
   liaCard("mega", "Resultado das mensagens do WhatsApp", tabela([["Mensagem", (x) => x.modelo], ["Enviadas", (x) => N(x.enviadas), "n"], ["Entregues", (x) => tx(x.entregues, x.enviadas), "n"], ["Não entregues", (x) => tx(x.nao_entregues, x.enviadas), "n"], ["Responderam em 3 dias", (x) => N(x.pessoas_que_responderam) + " (" + tx(x.pessoas_que_responderam, x.entregues) + ")", "n"]], a.mensagens)),
   liaCard("users", "Mercado: contatos e prestadores por área", tabela([["Área", (x) => x.categoria], ["Contatos não abordados", (x) => N(x.na_base), "n"], ["Prestadores ativos", (x) => N(x.ativos), "n"]], a.mercado)));
 };
 dias.onchange = carregar; c.append(h("div", { class: "filtros" }, dias), corpo); await carregar();
}

function liaMemoria(c, p) {
 const t = h("input", { class: "inp", maxlength: "600", required: true, placeholder: "Ex.: não abordar aos domingos", "aria-label": "O que a LIA deve lembrar" }), k = h("select", { class: "sel", "aria-label": "Tipo" }, Object.entries(LIA_TEMA).map(([v, n]) => h("option", { value: v }, n))), form = h("form", { class: "filtros" }, t, k, h("button", { class: "btn sm", type: "submit" }, ic("plus"), "Guardar"));
 form.onsubmit = async (e) => { e.preventDefault(); try { await liaFaz("lia_memoria_salvar", { p_tema: k.value, p_texto: t.value.trim() }, "Guardado.")(); } catch (x) { erro(x); } };
 c.append(liaCard("star", "O que a LIA lembra", h("div", { class: "msg", style: "margin:0 0 10px", text: "Decisões, regras e preferências que valem em toda conversa. Não guarde telefone, documento ou e-mail." }), form,
  p.memoria.length ? p.memoria.map((m) => h("div", { class: "tog" }, h("div", null, h("b", { text: m.texto }), h("div", { class: "msg", style: "margin:2px 0 0", text: LIA_TEMA[m.tema] + " · " + LIA_QUEM[m.origem] + " · " + DT(m.criado) })), liaBt("Arquivar", "sec", liaFaz("lia_memoria_arquivar", { p_id: m.id }, "Arquivado.")))) : vazio("Nada guardado ainda.", "")));
}

function liaAjustes(c, d, p, x) {
 const a = p.ajustes, lim = h("input", { class: "inp", type: "number", min: "0", max: "20", step: "0.5", value: a.limite, "aria-label": "Limite de gasto por dia, em dólares" }), mod = h("select", { class: "sel", "aria-label": "Modelo" }, Object.entries(LIA_MODELO).map(([v, n]) => h("option", { value: v, selected: v === a.modelo }, n))), liga = h("input", { type: "checkbox", checked: !a.pausada, "aria-label": "LIA ligada" });
 const salvar = async () => { if (lim.value === "") return toast("Digite o limite, de 0 a 20 dólares."); await liaFaz("lia_ajustes", { p_pausada: !liga.checked, p_limite: Number(lim.value), p_modelo: mod.value }, "Ajustes salvos.")(); };
 liga.onchange = () => salvar().catch((e) => { liga.checked = !liga.checked; erro(e); });
 const ch = h("input", { class: "inp", type: "password", placeholder: "sk-ant-...", autocomplete: "off", "aria-label": "Chave da Anthropic" });
 c.append(liaCard("gear", "Funcionamento", h("div", { class: "tog" }, h("div", null, h("b", { text: "LIA ligada" }), h("div", { class: "msg", style: "margin:2px 0 0", text: "Desligar pausa na hora as verificações, os resumos, a conversa, as propostas e o envio automático. Não mexe no robô do WhatsApp." })), h("label", { class: "sw" }, liga, h("span"))),
  h("div", { class: "tog" }, h("div", null, h("b", { text: "Limite de gasto por dia, em dólares" }), h("div", { class: "msg", style: "margin:2px 0 0", text: "Hoje: " + US(a.gasto_hoje) + ". Neste mês: " + US(a.gasto_mes) + ". A conversa para ao chegar no limite." })), h("div", { class: "lia-r" }, lim)),
  h("div", { class: "tog lia-w" }, h("b", { text: "Inteligência" }), mod), h("div", { style: "margin-top:12px" }, liaBt("Salvar", "", salvar))));
 c.append(liaCard("shield", "Chave da inteligência artificial", h("div", { class: "msg", style: "margin:0 0 10px", text: a.chave ? "Chave guardada. Para trocar, cole a nova e salve." : "Crie a chave em console.anthropic.com, em API Keys, e cole aqui. Ela fica guardada e não aparece mais na tela." }), h("div", { class: "lia-p" }, ch, liaBt("Salvar", "", async () => { const v = ch.value.trim(); if (!/^sk-ant-[\w-]{20,}$/.test(v)) return toast("Cole a chave inteira. Ela começa com sk-ant-."); await q(sb.rpc("salvar_segredo", { p_chave: "lia_api_key", p_valor: v })); ch.value = ""; toast("Chave guardada."); await reabrir(); })),
  h("div", { class: "msg", text: "As perguntas e os dados consultados são processados pela Anthropic e podem ficar guardados lá por até 30 dias. Nomes podem ir junto; telefone, documento e e-mail dos cadastros são escondidos antes." })));
 const porDia = h("input", { class: "inp", type: "number", min: "1", max: "20", value: x.limite, "aria-label": "Mensagens automáticas por dia" });
 c.append(liaCard("send", "O que a LIA envia sozinha", h("div", { class: "tog" }, h("div", null, h("b", { text: "Mensagens por dia" }), h("div", { class: "msg", style: "margin:2px 0 0", text: "O total do número é de " + N(x.total) + " por dia, dividido com o robô." + (x.ligada ? " Hoje: LIA " + N(x.limite) + ", robô " + N(x.total - x.limite) + "." : "") })), h("div", { class: "lia-r" }, porDia, liaBt("Salvar", "", async () => { const n = Number(porDia.value); if (!Number.isInteger(n) || n < 1 || n > 20) return toast("O limite vai de 1 a 20 por dia."); const robo = x.total - n; if (x.ligada && robo < 0) return toast("O total do número é de " + N(x.total) + " por dia."); if (x.ligada && n > x.limite && !confirm("A LIA passa a enviar até " + N(n) + " por dia, e o robô fica com " + N(robo) + "." + (robo ? "" : " Ele para de chamar gente nova.") + " Continuar?")) { porDia.value = x.limite; return; } await liaFaz("lia_auto_ajusta", { p_ligada: x.ligada, p_limite: n }, "Limite salvo.")(); }))),
  x.tipos.map((t) => { const k = h("input", { type: "checkbox", checked: t.auto, "aria-label": "Enviar sozinha: " + t.titulo }); k.onchange = async () => { try { await q(sb.rpc("lia_auto_tipo", { p_tipo: t.tipo, p_auto: k.checked })); toast(k.checked ? "A LIA envia." : "Fica com você."); } catch (e) { k.checked = !k.checked; erro(e); } }; return h("div", { class: "tog" }, h("b", { text: t.titulo }), h("label", { class: "sw" }, k, h("span"))); }),
  h("div", { class: "msg", text: "Nota baixa, cadastro para analisar, perfil para revisar e conversa esperando resposta ficam sempre com você." })));
 c.append(liaCard("clip", "O que a LIA pode sugerir", h("div", { class: "msg", style: "margin:0 0 6px", text: "O limite vale para quantas sugestões de cada tipo podem ser aprovadas por dia." }), d.regras.map(liaRegra)));
 c.append(liaCard("clock", "Decisões sobre sugestões", tabela([["Quando", (x) => DT(x.quando)], ["Sugestão", (x) => x.titulo], ["Decisão", (x) => { const k = LIA_DEC[x.decisao] || [x.decisao, "cinza"]; return pill(k[0], k[1]); }], ["Por", (x) => x.quem]], d.historico, (x) => liaAbrir(x.alvo_tipo, x.alvo_id))));
 c.append(liaCard("clock", "Registro de atividades", tabela([["Quando", (x) => DT(x.quando)], ["Quem", (x) => x.quem === "pessoa" ? x.nome || "Administração" : LIA_QUEM[x.quem]], ["O que", (x) => x.acao], ["Detalhe", (x) => x.detalhe], ["Situação", (x) => pill(x.ok ? "Certo" : "Com erro", x.ok ? "verde" : "vermelho")]], p.atividades)));
}

const liaIr = (aba) => { LIA_ABA = aba; return abrir("lia"); };
TELAS.lia = async (c) => {
 const [d, p, a] = await Promise.all([q(sb.rpc("lia_central")), q(sb.rpc("lia_painel")), q(sb.rpc("lia_auto_painel"))]);
 cab(c, "LIA | Central de Inteligência", "A LIA observa a operação, explica e prepara. " + (a.ligada ? "Ela envia sozinha as mensagens que você liberou." : "Nada é enviado nem muda sem você."), h("button", { class: "btn sm sec", type: "button", onclick: () => reabrir() }, ic("refresh"), "Atualizar"));
 const n = { operacao: p.achados.filter((a) => a.situacao === "aberto").length, tarefas: p.tarefas.filter((t) => t.situacao === "aberta" && liaSua(t)).length, aprovacoes: p.aprovacoes.filter((a) => a.situacao === "pendente").length };
 const abas = h("div", { class: "chips rolar", role: "tablist" }, LIA_ABAS.map(([id, t]) => h("button", { class: "chip" + (id === LIA_ABA ? " on" : ""), type: "button", role: "tab", "aria-selected": String(id === LIA_ABA), onclick: () => liaIr(id) }, t, n[id] ? h("span", { class: "ct", text: N(n[id]) }) : null)), h("span"));
 c.append(abas); const on = abas.querySelector(".on"); abas.scrollLeft = on.offsetLeft - 40;
 await ({ hoje: () => liaHoje(c, d, p, a), conversa: () => liaConversa(c, p), operacao: () => liaOperacao(c, p), tarefas: () => liaTarefas(c, p), aprovacoes: () => liaAprovacoes(c, p), gestao: () => liaGestao(c, p), memoria: () => liaMemoria(c, p), ajustes: () => liaAjustes(c, d, p, a) })[LIA_ABA]();
};
