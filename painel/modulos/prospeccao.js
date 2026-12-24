"use strict";
/* ---------- 9. Prospecção e CRM ---------- */
/* andamento de hoje: quantas já saíram, quantas faltam e, se nada estiver saindo, por quê */
const MOTIVO_ENVIO = {
 pausado: () => "Pausado. Toque em Salvar para ligar.",
 limite: () => "Terminou por hoje: chegou à quantidade do dia.",
 horario: (d) => "Fora do horário. Envia das " + d.das + "h às " + d.ate + "h.",
 sem_noticia: () => "O robô não deu sinal nos últimos 30 minutos.",
 sem_confirmado: () => "Nenhum contato novo tem o WhatsApp confirmado, e o robô só manda para número confirmado.",
 limite_zero: (d) => d.seguro ? "O modo seguro está com limite 0 por dia. A quantidade salva abaixo não vale enquanto ele estiver ligado." : "A quantidade por dia está em 0.",
 devolucoes: (d) => d.voltaram + " dos últimos " + d.dos + " e-mails voltaram. O envio espera até ficar em 10% ou menos.",
 fila_vazia: () => "Não há mais contatos para receber.",
 rodadas: () => "Envia em três rodadas: " + DIV_CLIENTES.horas.join(", ") + ".",
 fim_do_dia: () => "As rodadas de hoje terminaram. Volta amanhã às " + DIV_CLIENTES.horas[0] + "."
};
function painelEnvio(fem) {
 const num = h("b"), pct = h("b"), ok = h("span", { class: "ok" }), ruim = h("span", { class: "ruim" }), st = h("span", { class: "pill p-cinza", text: "Consultando…" }), txt = h("div", { class: "msg" }), det = h("div", { class: "msg" });
 const barra = h("div", { class: "env-b", role: "progressbar", "aria-label": "Envios de hoje", "aria-valuemin": "0", "aria-valuemax": "100" }, ok, ruim);
 const el = h("div", { class: "env" }, h("div", { class: "env-t" }, num, pct), barra, st, txt, det);
 el.pinta = (d) => { const L = d.limite, p = (n) => L > 0 ? Math.min(100, n / L * 100) : 0, v = Math.round(p(d.enviadas));
  num.textContent = N(d.enviadas) + " de " + N(L) + (fem ? " enviadas hoje" : " enviados hoje"); pct.textContent = v + "%";
  ok.style.width = p(d.enviadas) + "%"; ruim.style.width = Math.max(0, p(d.usadas) - p(d.enviadas)) + "%"; barra.setAttribute("aria-valuenow", v);
  const m = d.motivo, fim = m === "limite", espera = ["horario", "rodadas", "fim_do_dia"].includes(m);
  st.className = "pill p-" + (!m || fim ? "verde" : espera ? "cinza" : "vermelho"); st.textContent = !m ? "Enviando" : fim ? "Concluído hoje" : espera ? "Aguardando horário" : m === "pausado" ? "Pausado" : "Parado";
  txt.textContent = m ? (Object.hasOwn(MOTIVO_ENVIO, m) ? MOTIVO_ENVIO[m](d) : "Motivo: " + m + ".") : (fem ? "Faltam " + N(Math.max(0, L - d.usadas)) + " mensagens." : "Faltam " + N(Math.max(0, L - d.usadas)) + " e-mails.");
  det.textContent = [d.ultimo ? "Último envio " + ha(d.ultimo).toLowerCase() : "Nenhum envio hoje", d.falhas ? N(d.falhas) + (fem ? " não entregues" : " voltaram ou falharam") : ""].filter(Boolean).join(" · "); };
 el.falha = () => { st.className = "pill p-cinza"; st.textContent = "Sem atualização"; txt.textContent = "Não consegui consultar agora. Tento de novo em alguns segundos."; };
 return el;
}
/* atualiza sozinho a cada 10 segundos enquanto o cartão está na tela */
function acompanhaEnvio(card, atualiza) {
 atualiza(); const timer = setInterval(() => { if (!card.isConnected) return clearInterval(timer); if (document.visibilityState === "visible") atualiza(); }, 10000);
 return card;
}
async function cardSegmento() {
 const prog = { WhatsApp: painelEnvio(true), "E-mail": painelEnvio(false) };
 const atualiza = async () => { try { const r = await q(sb.rpc("progresso_envios")); prog.WhatsApp.pinta(r.whatsapp); prog["E-mail"].pinta(r.email); return r; } catch (_) { prog.WhatsApp.falha(); prog["E-mail"].falha(); } };
 const [segs, cf] = await Promise.all([q(sb.rpc("segmentos_prospeccao")).catch(() => []), q(sb.from("config").select("chave,valor").in("chave", ["robo_prioridade_sub", "robo_limite_dia", "robo_ligado", "email_segmento", "email_prosp_limite", "email_prosp_ligado"]))]);
 const C = Object.fromEntries(cf.map((x) => [x.chave, x.valor]));
 const bloco = (canal, chSeg, chQtd, chLig, campo, rot) => {
  const lista = segs.filter((x) => x[campo] > 0).sort((a, b) => b[campo] - a[campo]);
  let atual = (C[chSeg] || "").trim();
  const casa = atual && lista.find((x) => x.sub.toLowerCase().startsWith(atual.toLowerCase())); if (casa) atual = casa.sub;
  const sel = h("select", { class: "sel" }, h("option", { value: "", text: "Todos os segmentos (automático)" }),
   atual && !lista.some((x) => x.sub === atual) ? h("option", { value: atual, text: atual + " (0 disponíveis)", selected: true }) : null,
   lista.map((x) => h("option", { value: x.sub, text: x.sub + " (" + N(x[campo]) + ")", selected: x.sub === atual })));
  const qtd = h("input", { class: "inp", type: "number", min: "0", max: "1000", inputmode: "numeric", value: C[chQtd] || "" });
  const bt = h("button", { class: "btn sm", type: "button" }, ic("check"), "Salvar");
  const st = h("div", { class: "msg", text: C[chLig] === "sim" ? canal + " ligado." : canal + " pausado. Ao salvar, ele liga de novo." });
  bt.onclick = async () => { const n = Number(qtd.value);
   if (!(n >= 0 && n <= 1000)) return toast("Quantidade por dia entre 0 e 1000.");
   if (!confirm(canal + ": " + (sel.value ? "segmento “" + sel.value + "”" : "todos os segmentos") + ", " + n + " por dia. Confirmar?")) return;
   try { const r = await q(sb.rpc("salvar_segmento", { p_canal: canal === "WhatsApp" ? "whatsapp" : "email", p_sub: sel.value, p_qtd: n }));
    if (r && r !== "ok") { toast(canal + ": " + r); st.textContent = r; return; }
    st.textContent = canal + " salvo para " + (sel.value ? "“" + sel.value + "”" : "todos os segmentos") + ", até " + n + " por dia.";
    const a = await atualiza(), m = a && a[canal === "WhatsApp" ? "whatsapp" : "email"].motivo;
    toast(canal + ": salvo." + (!a ? "" : !m ? " Os envios estão saindo." : m === "horario" ? " Começa no próximo horário." : m === "limite" ? " A quantidade de hoje já foi atingida." : " Mas nada está saindo: veja o motivo na barra.")); } catch (e) { erro(e); } };
  return h("div", { class: "fld", style: "margin:0" }, h("h4", { text: rot, style: "margin:0 0 8px" }), prog[canal],
   h("label", { text: "Segmento (contatos disponíveis)" }), sel,
   h("label", { text: "Quantidade por dia", style: "margin-top:8px;display:block" }), h("div", { style: "display:flex;gap:8px;align-items:center" }, qtd, bt), st);
 };
 const card = h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("target"), "O que trabalhar agora")),
  h("p", { class: "msg", style: "margin:0 0 12px", text: "Escolha o segmento e quantos contatos por dia. Os envios seguem ao longo do dia, dentro do horário, até a quantidade. A barra se atualiza sozinha a cada 10 segundos. Com um segmento escolhido, o robô manda só para ele; quando o segmento acabar, ele pausa e te avisa por e-mail." }),
  h("div", { class: "grid2 ed-g seg-g", style: "display:grid;grid-template-columns:1fr 1fr;gap:18px" },
   bloco("WhatsApp", "robo_prioridade_sub", "robo_limite_dia", "robo_ligado", "whatsapp", "WhatsApp (robô)"),
   bloco("E-mail", "email_segmento", "email_prosp_limite", "email_prosp_ligado", "email", "E-mail de prospecção")));
 return acompanhaEnvio(card, atualiza);
}
TELAS.prospeccao = async (c) => {
 const st = await q(sb.rpc("resumo_status")); const cont = {}; st.filter((r) => r.categoria !== "Cliente (pedido de serviço)").forEach((r) => cont[r.status] = (cont[r.status] || 0) + Number(r.n));
 const ordem = ["novo", "enviada", "follow-up", "respondeu", "interessado", "negociando", "quase-fechado", "cadastro", "ficha", "aprovado", "assinou", "nosite", "sem-interesse", "sem-retorno", "numero-errado", "sem-whatsapp", "nao-contatar", "fora-do-perfil"].filter((k) => cont[k] || ![...ST_ANTIGOS, "nao-contatar", "sem-whatsapp"].includes(k)); /* esses dois vão direto para a Lixeira */
 const max = Math.max(1, ...ordem.filter((k) => k !== "novo").map((k) => cont[k] || 0));
 const vl = lugar("prospeccao"); let filtro = vl ? vl.f : FILTRO.prospeccao || ""; delete FILTRO.prospeccao; let txt = vl ? vl.t : "", pg = vl ? vl.p : 0; const POR = 50;
 cab(c, "Funil de prestadores", admin() ? "Acompanhe os prestadores desde a primeira abordagem até a ativação. Cada mensagem enviada com sucesso movimenta o contato automaticamente." : "Os contatos que estão com você.");
 if (admin()) c.append(await cardSegmento());
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("target"), "Funil"), h("span", { class: "msg", text: N(cont.novo || 0) + " contatos ainda sem abordagem" })),
  h("div", { class: "funil" }, ordem.filter((k) => k !== "novo" && cont[k]).map((k) => h("button", { class: "fb", type: "button", style: "border:0;background:transparent;text-align:left;padding:0", onclick: () => { filtro = k; pg = 0; carregar(); } },
   h("span", { text: STATUS[k] || k }), h("span", { class: "bar" }, h("span", { style: "width:" + Math.max(2, (cont[k] || 0) / max * 100) + "%" })), h("b", { text: N(cont[k]) }))))));
 const sel = h("select", { class: "sel" }, h("option", { value: "", text: "Todas as situações (menos novos)" }), ordem.map((k) => h("option", { value: k, text: (STATUS[k] || k) + " (" + N(cont[k] || 0) + ")", selected: k === filtro })));
 const busca = h("input", { class: "inp", type: "search", placeholder: "Nome, telefone ou serviço" });
 busca.value = txt; const lista = h("div"), pag = h("div", { class: "pag" });
 c.append(h("div", { class: "card" }, h("div", { class: "filtros" }, busca, sel), h("div", { style: "height:12px" }), lista, pag));
 sel.onchange = () => { filtro = sel.value; pg = 0; carregar(); };
 let t; busca.oninput = () => { clearTimeout(t); t = setTimeout(() => { txt = busca.value.trim(); pg = 0; carregar(); }, 300); };
 async function carregar() {
  LUGAR.prospeccao = { f: filtro, t: txt, p: pg }; sel.value = filtro; lista.replaceChildren(h("div", { class: "load", text: "Carregando…" }));
  let qq = sb.from("leads").select("id,nome,categoria,sub,status,tel,bairro,atualizado,temperatura", { count: "exact" }).is("apagado_em", null).not("id", "like", "cli-%");
  if (filtro) qq = qq.eq("status", filtro); else qq = qq.neq("status", "novo").neq("status", "lixeira");
  if (txt) { const d = soDig(txt); qq = d.length >= 6 ? qq.like("tel", "%" + d + "%") : qq.or(`nome.ilike.%${txt.replace(/[%,()]/g, "")}%,sub.ilike.%${txt.replace(/[%,()]/g, "")}%`); }
  const { data, error, count } = await qq.order("atualizado", { ascending: false, nullsFirst: false }).range(pg * POR, pg * POR + POR - 1);
  if (pg > 0 && (error ? error.code === "PGRST103" : !data.length)) { pg--; return carregar(); }
  if (error) { lista.replaceChildren(vazio("Erro ao carregar.", error.message)); return; }
  lista.replaceChildren(tabela([["Nome", (l) => l.nome], ["Serviço", (l) => l.sub || l.categoria], ["Bairro", (l) => l.bairro], ["Situação", (l) => stPill(l.status)], ["Temperatura", (l) => l.temperatura == null ? "" : l.temperatura + "°"], ["Última mudança", (l) => DIA(l.atualizado)]], data, (l) => detLead(l.id)));
  const tot = count || 0; pag.replaceChildren(h("span", { text: N(Math.min(tot, pg * POR + 1)) + "–" + N(Math.min(tot, (pg + 1) * POR)) + " de " + N(tot) }),
   h("button", { class: "btn sm sec", type: "button", disabled: pg === 0, onclick: () => { pg--; carregar(); } }, "Anterior"), h("button", { class: "btn sm sec", type: "button", disabled: (pg + 1) * POR >= tot, onclick: () => { pg++; carregar(); } }, "Próxima"));
 }
 await carregar();
};


/* ---------- Funil de clientes (mesmo formato do Funil de prestadores) ---------- */
/* A apresentação aos contatos da agenda roda no agendador (função disparar_divulga_clientes): se mudar lá, mude aqui. */
const DIV_CLIENTES = { teto: 75, horas: ["10h", "14h", "18h"] };
const DIA_SP = (s) => new Date(s).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
async function cardClientesDia() {
 const conta = (f) => q(f(sb.from("contatos_divulgacao").select("tel", { count: "exact", head: true })));
 const [cf, fila, fora, env] = await Promise.all([
  q(sb.from("config").select("chave,valor").in("chave", ["divulgacao_contatos_ligada", "divulgacao_limite_dia"])),
  conta((x) => x.is("enviado_em", null).is("pulado", null)), conta((x) => x.is("enviado_em", null).not("pulado", "is", null)),
  /* pela mensagem, não pela agenda: a Meta avisa a falha depois do envio */
  q(sb.from("mensagens").select("criado,situacao").eq("modelo", "fj_apresentacao_contatos").eq("direcao", "enviada").gte("criado", new Date(Date.now() - 7 * 864e5).toISOString()).order("criado", { ascending: false }).limit(1000))]);
 const C = Object.fromEntries(cf.map((x) => [x.chave, x.valor])), lim = C.divulgacao_limite_dia;
 let ligada = (C.divulgacao_contatos_ligada || "sim") === "sim", max = lim == null || lim === "" ? DIV_CLIENTES.teto : Math.min(DIV_CLIENTES.teto, Number(lim) || 0);
 const dias = Array.from({ length: 7 }, (_, i) => DIA_SP(Date.now() - i * 864e5)); const D = Object.fromEntries(dias.map((d) => [d, { ok: 0, falhou: 0 }]));
 env.forEach((x) => { const d = D[DIA_SP(x.criado)]; if (d) d[/fail|falhou/.test(x.situacao || "") ? "falhou" : "ok"]++; });
 const st = h("div", { class: "msg" }), pausa = h("button", { class: "btn sm sec", type: "button" }), bt = h("button", { class: "btn sm", type: "button" }, ic("check"), "Salvar");
 const qtd = h("input", { class: "inp", type: "number", min: "0", max: String(DIV_CLIENTES.teto), inputmode: "numeric", value: String(max), id: "qtdClientes" });
 const prog = painelEnvio(true), atualiza = async () => { try { prog.pinta(await q(sb.rpc("progresso_clientes"))); } catch (_) { prog.falha(); } };
 const pinta = () => { st.textContent = ligada ? "WhatsApp ligado: até " + max + " por dia, divididas entre " + DIV_CLIENTES.horas.join(", ") + "." : "WhatsApp pausado. Ao salvar, ele liga de novo."; pausa.hidden = !ligada; pausa.textContent = "Pausar"; };
 const grava = async (linhas) => { bt.disabled = pausa.disabled = true; try { await q(sb.from("config").upsert(linhas, { onConflict: "chave" })); return true; } catch (e) { erro(e); return false; } finally { bt.disabled = pausa.disabled = false; } };
 bt.onclick = async () => { const n = Number(qtd.value);
  if (qtd.value.trim() === "" || !Number.isInteger(n) || n < 0 || n > DIV_CLIENTES.teto) return toast("Quantidade por dia entre 0 e " + DIV_CLIENTES.teto + ".");
  if (!confirm(n ? "WhatsApp: até " + n + " clientes novos por dia. Confirmar?" : "Com 0, o envio para clientes fica pausado. Confirmar?")) return;
  if (await grava([...(n ? [{ chave: "divulgacao_limite_dia", valor: String(n) }] : []), { chave: "divulgacao_contatos_ligada", valor: n ? "sim" : "nao" }])) { ligada = n > 0; if (n) max = n; pinta(); atualiza(); toast(n ? "Salvo: até " + n + " por dia." : "Envio pausado."); } };
 pausa.onclick = async () => { if (!confirm("Pausar o envio para novos clientes?")) return; if (await grava([{ chave: "divulgacao_contatos_ligada", valor: "nao" }])) { ligada = false; pinta(); atualiza(); toast("Envio pausado."); } };
 pinta();
 const card = h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("target"), "O que trabalhar agora")),
  h("p", { class: "msg", style: "margin:0 0 12px", text: "Escolha quantos contatos novos recebem a apresentação da Facilita JF por dia. A lista são os contatos da agenda. Os envios saem às " + DIV_CLIENTES.horas.join(", ") + ". A barra se atualiza sozinha a cada 10 segundos." }),
  h("div", { class: "seg-g" }, h("div", { class: "fld", style: "margin:0 0 14px" }, h("h4", { text: "WhatsApp (robô)", style: "margin:0 0 8px" }), prog, h("label", { for: "qtdClientes", text: "Quantidade por dia (até " + DIV_CLIENTES.teto + ")" }),
   h("div", { style: "display:flex;gap:8px;align-items:center;max-width:460px" }, qtd, bt, pausa), st)),
  h("div", { class: "msg", style: "margin:0 0 14px", text: N(fila) + " contatos na fila · " + N(fora) + " fora da fila" }),
  h("h4", { text: "Enviadas nos últimos 7 dias", style: "margin:0 0 8px" }),
  h("div", { class: "funil" }, dias.map((d) => h("div", { class: "fb" }, h("span", { text: d.slice(8) + "/" + d.slice(5, 7) + (d === dias[0] ? " (hoje)" : "") }), h("span", { class: "bar" }, h("span", { style: "width:" + Math.min(100, D[d].ok / DIV_CLIENTES.teto * 100) + "%" })), h("b", { text: N(D[d].ok) })))));
 return acompanhaEnvio(card, atualiza);
}
TELAS.funil_clientes = async (c) => {
 const etapas = [["apresentacao", "Apresentação enviada", "azul"], ["novo", "Novos contatos", "cinza"], ["primeira_mensagem", "1ª mensagem enviada", "azul"], ["coleta_pedido", "Coletando o pedido", "amarelo"], ["pedido_estruturado", "Pedido estruturado", "roxo"], ["em_atendimento", "Em atendimento", "verde"], ["concluido", "Concluídos", "verde"], ["cancelado", "Cancelados", "vermelho"], ["nao_contatar", "Não contatar", "vermelho"]];
 const E = Object.fromEntries(etapas.map((e) => [e[0], e]));
 /* agenda que ainda não recebeu nada: fica no banco e é buscada por página */
 const AG = admin() ? { fila: ["fila", "Ainda não contatado", "cinza"], fora: ["fora", "Fora da fila", "amarelo"] } : {}; Object.assign(E, AG);
 const agendaQ = (k, cols, o) => { const z = sb.from("contatos_divulgacao").select(cols, o).is("enviado_em", null); return k === "fila" ? z.is("pulado", null) : z.not("pulado", "is", null); };
 cab(c, "Funil de clientes", "Acompanhe os clientes desde a primeira mensagem até o serviço concluído. Cada mensagem enviada com sucesso movimenta o contato automaticamente.");
 const [conv, apr, card] = await Promise.all([
  q(sb.from("conversa_cliente").select("tel,etapa,dados,nao_contatar,criado,atualizado,funil_etapa,mensagens_enviadas,ultima_mensagem_enviada_em").order("atualizado", { ascending: false }).limit(1000)),
  admin() ? q(sb.from("contatos_divulgacao").select("tel,nome,enviado_em").eq("situacao", "enviada").order("enviado_em", { ascending: false }).limit(1000)) : [],
  admin() ? cardClientesDia() : null]);
 const nAg = {}; await Promise.all(Object.keys(AG).map(async (k) => { nAg[k] = await q(agendaQ(k, "tel", { count: "exact", head: true })); }));
 const etapaDe = (x) => x.nao_contatar ? "nao_contatar" : E[x.funil_etapa] ? x.funil_etapa : x.etapa === "cancelado" ? "cancelado" : x.etapa === "feito" ? "concluido" : "novo";
 const chave = (t) => soDig(t).slice(-11), tem = new Set(conv.map((x) => chave(x.tel)));
 /* cadastro de cada telefone: excluído sai da lista, e quem foi marcado como prestador fica só no outro funil */
 const LD = {}, tels = [...new Set(conv.concat(apr).map((x) => chave(x.tel)))];
 for (let i = 0; i < tels.length; i += 150) (await q(sb.from("leads").select("id,nome,tel,status,anotacao,apagado_em").in("tel", tels.slice(i, i + 150)))).forEach((l) => { const a = LD[l.tel]; if (!a || (a.status === "lixeira" && l.status !== "lixeira")) LD[l.tel] = l; });
 const lixo = (t) => { const l = LD[chave(t)]; return !!l && (l.status === "lixeira" || !!l.apagado_em); },
  nomeBom = (n) => { const v = String(n || "").trim(); return /\p{L}{2}/u.test(v) && !/^(cliente|contato \d+)$/i.test(v) ? v : ""; }, agNome = Object.fromEntries(apr.map((a) => [chave(a.tel), a.nome])),
  nomeDe = (t, n) => nomeBom(n) || nomeBom((LD[chave(t)] || {}).nome) || nomeBom(agNome[chave(t)]) || fmtTel(t), prest = (t) => LD[chave(t)] && !LD[chave(t)].id.startsWith("cli-");
 const todos = conv.filter((x) => !lixo(x.tel) && !(x.dados || {}).virou_prestador).map((x) => { const d = x.dados || {}; return { x, tel: x.tel, nome: nomeDe(x.tel, d.nome), serv: d.servico || d.tipo || "", bairro: d.bairro || "", et: etapaDe(x), msgs: Number(x.mensagens_enviadas || 0), quando: x.atualizado }; })
  .concat(apr.filter((a) => !tem.has(chave(a.tel)) && !lixo(a.tel) && !prest(a.tel)).map((a) => ({ tel: a.tel, nome: nomeDe(a.tel, a.nome), serv: "", bairro: "", et: "apresentacao", msgs: 1, quando: a.enviado_em })))
  .sort((a, b) => new Date(b.quando || 0) - new Date(a.quando || 0));
 const cont = {}; todos.forEach((t) => cont[t.et] = (cont[t.et] || 0) + 1); const max = Math.max(1, ...Object.values(cont));
 const vl = lugar("funil_clientes"); let filtro = vl ? vl.f : "", txt = vl ? vl.t : "", pg = vl ? vl.p : 0; const POR = 50;
 if (card) c.append(card);
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("target"), "Funil"), h("span", { class: "msg", text: N(todos.length) + " contatos no funil" + (admin() ? " · " + N(nAg.fila) + " ainda não contatados" : "") }), admin() ? h("button", { class: "btn sm sec", type: "button", style: "margin-left:auto", onclick: () => { filtro = "fila"; pg = 0; carregar(); lista.scrollIntoView({ block: "center" }); } }, "Ver não contatados") : null),
  h("div", { class: "funil" }, etapas.filter(([k]) => cont[k]).map(([k, l]) => h("button", { class: "fb", type: "button", style: "border:0;background:transparent;text-align:left;padding:0", onclick: () => { filtro = k; pg = 0; carregar(); } },
   h("span", { text: l }), h("span", { class: "bar" }, h("span", { style: "width:" + Math.max(2, cont[k] / max * 100) + "%" })), h("b", { text: N(cont[k]) }))))));
 const sel = h("select", { class: "sel" }, h("option", { value: "", text: "Todas as situações (já contatados)" }), admin() ? [h("option", { value: "fila", text: "Ainda não contatados (" + N(nAg.fila) + ")" }), h("option", { value: "fora", text: "Fora da fila de envio (" + N(nAg.fora) + ")" })] : null, etapas.filter(([k]) => cont[k] || k !== "nao_contatar").map(([k, l]) => h("option", { value: k, text: l + " (" + N(cont[k] || 0) + ")" })));
 const busca = h("input", { class: "inp", type: "search", placeholder: "Nome, telefone ou serviço" });
 busca.value = txt; const lista = h("div"), pag = h("div", { class: "pag" });
 c.append(h("div", { class: "card" }, h("div", { class: "filtros" }, busca, sel), h("div", { style: "height:12px" }), lista, pag));
 sel.onchange = () => { filtro = sel.value; pg = 0; carregar(); };
 let tb; busca.oninput = () => { clearTimeout(tb); tb = setTimeout(() => { txt = busca.value.trim().toLowerCase(); pg = 0; carregar(); }, 250); };
 async function detalhe(t) {
  const x = t.x || {}, d = x.dados || {}, tel = chave(t.tel);
  const L = LD[tel] || (await q(sb.from("leads").select("id,nome,tel,status,anotacao").eq("tel", tel).is("apagado_em", null).limit(1)).catch(() => []))[0];
  const hist = await q(sb.from("mensagens").select("direcao,texto,situacao,criado,enviado,texto_enviado").eq("telefone", t.tel).order("criado", { ascending: false }).limit(12)).catch(() => []);
  gaveta(t.nome, kv([["Telefone", t.tel], ["Situação", E[t.et][1]], ["Serviço", t.serv || "—"], ["Descrição", d.descricao || "—"], ["Bairro", t.bairro || "—"], ["Etapa do atendimento", x.etapa], ["Mensagens enviadas", N(t.msgs)], ["Última mensagem", x.ultima_mensagem_enviada_em ? DT(x.ultima_mensagem_enviada_em) : null], ["Criado em", x.criado ? DT(x.criado) : null]]),
   h("div", { class: "chips", style: "margin:12px 0" }, admin() ? h("button", { class: "btn sm green", type: "button", onclick: () => conversa({ tel, lead_id: L ? L.id : null }, t.nome) }, ic("wa"), "Conversa do robô") : null,
    h("a", { class: "btn sm sec", href: "https://wa.me/55" + tel, target: "_blank", rel: "noopener" }, ic("ext"), "Abrir no meu WhatsApp"),
    admin() && !(L && L.status === "lixeira") ? h("button", { class: "btn sm red", type: "button", onclick: () => paraLixeira(L || { tel, nome: t.nome }) }, ic("trash"), "Excluir") : null),
   h("h3", { text: "Histórico recente" }),
   hist.length ? h("div", { class: "thread" }, hist.reverse().map((m) => h("div", { class: "bub " + (m.direcao === "enviada" ? "out" : "in") }, m.texto_enviado || m.texto || "Mensagem sem texto", h("small", { text: (m.direcao === "enviada" ? "Enviada" : "Recebida") + " · " + DT(m.enviado || m.criado) })))) : vazio("Nenhuma mensagem registrada."));
 }
 let vez = 0;
 async function carregar() {
  LUGAR.funil_clientes = { f: filtro, t: txt, p: pg }; sel.value = filtro; const dg = soDig(txt), eu = ++vez;
  if (AG[filtro]) {
   lista.replaceChildren(h("div", { class: "load", text: "Carregando…" }));
   let z = agendaQ(filtro, "tel,nome,criado,pulado", { count: "exact" });
   if (txt) z = dg.length >= 6 ? z.like("tel", "%" + dg + "%") : z.ilike("nome", "%" + txt.replace(/[%_,()]/g, "") + "%");
   const { data, error, count } = await z.order("tel").range(pg * POR, pg * POR + POR - 1);
   if (eu !== vez) return;
   if (pg > 0 && (error ? error.code === "PGRST103" : !data.length)) { pg--; return carregar(); }
   if (error) { lista.replaceChildren(vazio("Erro ao carregar.", error.message)); return; }
   mostra([["Nome", (t) => t.nome], ["Telefone", (t) => fmtTel(t.tel)], ["Situação", (t) => pill(E[t.et][1], E[t.et][2])], filtro === "fora" ? ["Motivo", (t) => t.motivo] : ["Entrou na lista", (t) => DIA(t.quando)]],
    data.map((a) => ({ tel: a.tel, nome: nomeBom(a.nome) || "Sem nome", serv: "", bairro: "", et: filtro, msgs: 0, quando: a.criado, motivo: String(a.pulado || "").replace(/^espera: /, "") })), count || 0);
   return;
  }
  const l = todos.filter((t) => (!filtro || t.et === filtro) && (!txt || (dg.length >= 6 ? soDig(t.tel).includes(dg) : (t.nome + " " + t.serv).toLowerCase().includes(txt)))), tot = l.length;
  if (pg > 0 && pg * POR >= tot) { pg--; return carregar(); }
  mostra([["Nome", (t) => t.nome], ["Serviço", (t) => t.serv || "—"], ["Bairro", (t) => t.bairro || "—"], ["Situação", (t) => pill(E[t.et][1], E[t.et][2])], ["Mensagens", (t) => N(t.msgs)], ["Última mudança", (t) => DIA(t.quando)]], l.slice(pg * POR, pg * POR + POR), tot);
 }
 function mostra(cols, linhas, tot) {
  lista.replaceChildren(tabela(cols, linhas, detalhe));
  pag.replaceChildren(h("span", { text: N(Math.min(tot, pg * POR + 1)) + "–" + N(Math.min(tot, (pg + 1) * POR)) + " de " + N(tot) }),
   h("button", { class: "btn sm sec", type: "button", disabled: pg === 0, onclick: () => { pg--; carregar(); } }, "Anterior"), h("button", { class: "btn sm sec", type: "button", disabled: (pg + 1) * POR >= tot, onclick: () => { pg++; carregar(); } }, "Próxima"));
 }
 await carregar();
};
