"use strict";
/* ---------- 6. WhatsApp ---------- */
/* motivo da falha de envio, pelo código que a Meta devolve */
const FALHA = {
 131042: ["Problema de cobrança na Meta", "A Meta recusou o envio por uma restrição de pagamento da conta WhatsApp Business. Depois de regularizar, é possível testar novamente."],
 131026: ["Número sem WhatsApp", "O número não tem WhatsApp (ou a pessoa não pode receber). Vai para a lixeira."],
 131049: ["Meta segurou a propaganda", "A Meta limita quantas mensagens de propaganda a mesma pessoa recebe. Dá para tentar de novo depois de 1 ou 2 dias."],
 130472: ["Número em teste da Meta", "A Meta separou esse número para um teste e não entrega propaganda para ele agora."],
 131047: ["Passou das 24 horas", "Mensagem livre só vale até 24h depois da última mensagem da pessoa. Fora disso, só com modelo aprovado."],
 132001: ["Modelo não encontrado", "O nome do modelo de mensagem não existe na Meta."],
 132000: ["Modelo com dados errados", "A quantidade de campos do modelo não bate."],
 131048: ["Limite de envio", "A Meta reduziu o envio por qualidade. Esperar e mandar menos por dia."],
 131056: ["Muitas mensagens seguidas", "Muitas mensagens para o mesmo número em pouco tempo."],
 131050: ["Pessoa bloqueou propaganda", "A pessoa pediu para não receber propaganda da empresa."],
 131000: ["Erro na Meta", "Falha temporária na Meta. Pode tentar de novo."]
};
const codFalha = (e) => { const m = String(e || "").match(/"code"\s*:\s*(\d+)/) || String(e || "").match(/\b(13\d{4})\b/); return m ? Number(m[1]) : null; };
const motivoFalha = (e) => { const k = codFalha(e); return FALHA[k] || [k ? "Falha " + k : "Falha no envio", String(e || "").slice(0, 160)]; };
async function tentarReenvio131042() {
 const { data: robo } = await sb.from("config").select("valor").eq("chave", "robo_ligado").maybeSingle();
 if (!robo || robo.valor !== "sim") return toast("A prospecção está pausada, então nada foi reenviado. Este botão só repete o primeiro contato com profissionais novos.");
 if (!confirm("A Meta já liberou os envios após a regularização da cobrança?\n\nVou repetir o primeiro contato com até 10 profissionais novos que falhou com o erro 131042. Cada mensagem é cobrada pela Meta. Se algum envio falhar, a fila será interrompida automaticamente para evitar novas falhas em sequência.")) return;
 const b = document.querySelector("#btnReenvio131042");
 if (b) { b.disabled = true; b.textContent = "Reenviando até 10…"; }
 try {
  const { data: { session } } = await sb.auth.getSession();
  if (!session?.access_token) throw new Error("Sua sessão expirou. Entre novamente no painel.");
  const r = await fetch("https://xykztgmsdsztlljkruqx.supabase.co/functions/v1/robo-whatsapp?acao=reenviar_falhas", {
   method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
   body: JSON.stringify({ confirmar: true, codigo: "131042", limite: 10 })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.erro || "Não foi possível iniciar o reenvio.");
  toast("Reenvio concluído: " + (j.enviadas || 0) + " enviada(s), " + (j.falharam || 0) + " falha(s), " + (j.ignoradas || 0) + " ignorada(s).");
  abrir("whatsapp");
 } catch (e) { erro(e); }
 finally { if (b) { b.disabled = false; b.textContent = "Reenviar até 10 contatos"; } }
}
let BUSCA_WA = "";
const WA_QUANDO = (s) => { const d = WA_DIA(s); return d === WA_DIA(Date.now()) ? WA_HORA(s) : d === WA_DIA(Date.now() - 864e5) ? "Ontem" : d.slice(0, 6) + d.slice(8); };
/* texto que a pessoa recebeu (sem a linha dos botões), no lugar do código interno do modelo */
const WA_MIDIA = { "[audio]": "🎤 Áudio", "[image]": "📷 Foto", "[video]": "🎬 Vídeo", "[document]": "📎 Documento" };
const waCheio = (m) => WA_MIDIA[m.texto] || String(m.texto_enviado || m.texto || "").replace(/\n(\[[^\]]+\]\s*)+$/, "");
const WA_CORES = ["#F79009", "#7A5AF8", "#EE46BC", "#2E90FA", "#12B76A", "#F04438", "#0BA5EC", "#875BF7"];
const WA_AUTO = /(agrade(c|ç)(e|o|emos) (o |seu |pelo |pela )?(seu )?contato|agrade(c|ç)emos (a |sua |pela )?mensagem|retorn(o|arei|aremos|ando) (sua mensagem|seu contato|o contato|assim que|o mais breve|em breve)|responde(rei|remos) (o mais breve|assim que|em breve)|n[aã]o (estou|estamos) dispon[ií]ve(l|is)|no momento n[aã]o (estamos|estou|podemos|posso) (atender|responder)|(estou|estamos) ausente|hor[aá]rio de (funcionamento|atendimento)|mensagem autom[aá]tica|assistente virtual|nosso atendimento (e|é) de|bem[- ]vind[oa])/i;
/* Dados da lista de conversas. As consultas vão juntas, e trocar de etiqueta usa o que acabou de chegar (até 1 minuto). */
let WA_GUARDA = null, WA_REUSA = false;
async function dadosConversas() {
 const lista = q(sb.rpc("conversas_whatsapp")).catch(() => q(sb.from("mensagens").select("id,lead_id,telefone,direcao,tipo,texto,situacao,erro,criado,texto_enviado").order("criado", { ascending: false }).limit(800)));
 const pessoas = lista.then(async (ms) => { const dono = {}; for (const m of ms) { const k = m.telefone || "?"; if (!dono[k] && m.lead_id) dono[k] = m.lead_id; }
  const ids = [...new Set(Object.values(dono))], partes = []; for (let i = 0; i < ids.length; i += 150) partes.push(q(sb.from("leads").select("id,nome,status,sub,categoria,vinculo,assumir,assumir_motivo").in("id", ids.slice(i, i + 150))));
  return (await Promise.all(partes)).flat(); });
 const [ms, leads, clientes, lixeira, ocultas, agenda, zap] = await Promise.all([lista, pessoas,
  q(sb.from("conversa_cliente").select("tel,etapa,funil_etapa,dados,nao_contatar,criado,atualizado").limit(2000)).catch(() => []),
  q(sb.from("leads").select("tel").eq("status", "lixeira").limit(2000)).catch(() => []),
  q(sb.from("config").select("valor").eq("chave", "conversas_ocultas").maybeSingle()).catch(() => null),
  admin() ? q(sb.from("contatos_divulgacao").select("tel,nome").neq("nome", "").limit(1000)).catch(() => []) : [],
  admin() ? q(sb.from("nomes_whatsapp").select("tel,nome").order("atualizado", { ascending: false }).limit(1000)).catch(() => []) : []]);
 return { ms, leads, clientes, lixeira, ocultas, agenda, zap };
}
TELAS.whatsapp = async (c) => {
 const f = FILTRO.whatsapp || "todas"; delete FILTRO.whatsapp; LUGAR.whatsapp = { f };
 /* todas as conversas em que a pessoa respondeu + as mais recentes sem resposta; se a consulta falhar, usa as últimas mensagens */
 const reusa = WA_REUSA && WA_GUARDA && Date.now() - WA_GUARDA.t < 60000; WA_REUSA = false;
 if (!reusa) { WA_GUARDA = null; const d = await dadosConversas(); if (!c.isConnected) return; WA_GUARDA = { t: Date.now(), d }; }
 const D = WA_GUARDA.d, ms = D.ms;
 const conv = {}; for (const m of ms) { const k = m.telefone || "?"; if (!conv[k]) conv[k] = { tel: k, lead_id: m.lead_id, ultima: m, n: 0, rec: 0, novas: 0, fechou: false }; const x = conv[k]; x.n++;
  if (m.direcao === "recebida") { x.rec++; if (!x.fechou && !WA_AUTO.test(m.texto || "")) x.novas++; if (!x.ultRec && !WA_AUTO.test(m.texto || "")) x.ultRec = m; } else x.fechou = true; if (!x.lead_id && m.lead_id) x.lead_id = m.lead_id; }
 const nomes = {}, stl = {}, srv = {}, vin = {}, ass = {}; D.leads.forEach((l) => { nomes[l.id] = l.nome; stl[l.id] = l.status; srv[l.id] = l.sub || l.categoria || ""; vin[l.id] = l.vinculo || ""; ass[l.id] = l.assumir ? String(l.assumir_motivo || "") || "sim" : ""; });
 const cli = {}; D.clientes.forEach((x) => { cli[soDig(x.tel).slice(-11)] = x; });
 const chave = (x) => soDig(x.tel).slice(-11);
 const falhou = (x) => /fail|falhou/.test(x.ultima.situacao || "");
 const lixo = new Set(D.lixeira.map((l) => soDig(l.tel || "").slice(-11)));
 const oc = {}; String(D.ocultas?.valor || "").split(",").forEach((p) => { const [t, d] = p.split(":"); if (t) oc[t] = Number(d) || 0; });
 let lista = Object.values(conv).filter((x) => chave(x) !== "32988062217" && stl[x.lead_id] !== "lixeira" && !lixo.has(chave(x)) && !(!x.lead_id && falhou(x) && /"code\\?":(131026|130472)/.test(x.ultima.erro || "")) && !(oc[chave(x)] && new Date(x.ultima.criado).getTime() <= oc[chave(x)]));
 const ehCliente = (x) => String(x.lead_id || "").startsWith("cli-") || (!!cli[chave(x)] && !x.lead_id);
 const ehPrestador = (x) => !!x.lead_id && !String(x.lead_id).startsWith("cli-");
 // Prestador que paga (ou é da casa: no site, fundador, cortesia) x prestador em conversa (interessado) x prospecção
 const ehPagante = (x) => ehPrestador(x) && (["assinou", "nosite", "liberado"].includes(stl[x.lead_id]) || ["pagante", "fundador", "cortesia"].includes(vin[x.lead_id]));
 const ehInteressado = (x) => ehPrestador(x) && !ehPagante(x) && ["respondeu", "interessado", "cadastro", "ficha", "aprovado"].includes(stl[x.lead_id]);
 const precisa = (x) => { const k = cli[chave(x)]; if (!k || ehPrestador(x) || k.nao_contatar || /cancel/.test(k.etapa || "") || /cancel/.test(k.funil_etapa || "")) return false;
  return !!k.dados?.envio_id && Date.now() - new Date(k.atualizado || k.criado || 0).getTime() < 15 * 864e5; };
 /* nome salvo na agenda da Jessica, para quem ainda não tem cadastro */
 const agenda = {}; D.agenda.forEach((a) => { if (String(a.nome || "").trim()) agenda[soDig(a.tel).slice(-11)] = String(a.nome).trim(); });
 /* quem ainda não tem cadastro: o nome que a pessoa disse à LIA ou, sem ele, o do perfil do WhatsApp */
 const zap = {}; (D.zap || []).forEach((z) => { zap[soDig(z.tel).slice(-11)] = z.nome; });
 const nomeOk = (n) => { const t = String(n || "").trim(); return /\p{L}{2}/u.test(t) && t !== "Cliente" ? t : ""; };
 const nomeSalvo = (x) => nomeOk(nomes[x.lead_id]) || nomeOk(cli[chave(x)]?.dados?.nome) || agenda[chave(x)] || nomeOk(zap[chave(x)]) || nomes[x.lead_id] || cli[chave(x)]?.dados?.nome || "";
 const nomeDe = (x) => fmtNome(nomeSalvo(x)) || fmtTel(x.tel);
 /* Prioridades: quem precisa de VOCÊ, mesmo que o robô já tenha respondido. Só dentro das 24h (depois disso a Meta só aceita modelo). */
 const SAIR_WA = /n[aã]o quero (mais )?receber|sair da lista|para de mandar|pare de mandar|n[aã]o tenho interesse|agora n[aã]o|obrigad[oa]\W*$/i;
 const QUENTE = /quero|ativ|cadastr|pedido|pag(ar|amento|uei|o)|link|pix|cart[aã]o|n[aã]o (consigo|consegui|chegou|recebi)|ajud|d[uú]vida|como (fa[cç]o|faz|funciona)|quanto|valor|pre[cç]o|or[cç]amento|preciso|urgente|\?/i;
 const horasRest = (x) => x.ultRec ? 24 - (Date.now() - new Date(x.ultRec.criado).getTime()) / 36e5 : -1;
 const motivoPri = (x) => { if (!x.ultRec || horasRest(x) <= 0) return ""; const t = String(x.ultRec.texto || "");
  if (x.novas > 0 && !SAIR_WA.test(t)) return "Sem resposta";
  if (ass[x.lead_id] && ass[x.lead_id] !== "Você está conversando" && !SAIR_WA.test(t)) return "Robô passou para você";
  if (QUENTE.test(t) && !SAIR_WA.test(t) && (ehPagante(x) || ehInteressado(x) || ehCliente(x))) return "Pediu algo · robô respondeu";
  return ""; };
 const G = { todas: ["Todas", () => true], prioridades: ["🔥 Prioridades", (x) => !!motivoPri(x)], aguardando: ["Não respondidas", (x) => x.novas > 0], pagantes: ["⭐ Pagantes", ehPagante], clientes: ["Clientes", ehCliente], precisando: ["Precisando de serviço", precisa], interessados: ["Interessados", ehInteressado], prestadores: ["Prospecção", (x) => ehPrestador(x) && !ehPagante(x) && !ehInteressado(x)], falhas: ["Com falha", falhou] };
 // sempre por horário, da mais recente para a mais antiga, em todas as etiquetas (ninguém fica preso no topo)
 lista.sort((a, b) => new Date(b.ultima.criado) - new Date(a.ultima.criado));
 const busca = h("input", { class: "wal-q", type: "search", placeholder: "Pesquisar nome, telefone ou mensagem" }); busca.value = BUSCA_WA;
 const caixa = h("div", { class: "wal-list" });
 const menu = h("div", { class: "wa-menu", hidden: true }, h("button", { type: "button", onclick: () => { menu.hidden = true; novaConversa(); } }, ic("send"), "Nova conversa"),
  h("button", { id: "btnReenvio131042", type: "button", onclick: () => { menu.hidden = true; tentarReenvio131042(); } }, ic("refresh"), "Repetir primeiro contato que falhou (até 10)"),
  h("button", { type: "button", onclick: () => { menu.hidden = true; abrir("whatsapp"); } }, ic("refresh"), "Atualizar lista"));
 c.replaceChildren(h("div", { class: "wal", onclick: (e) => { if (!menu.contains(e.target) && !e.target.closest(".wal-mbt")) menu.hidden = true; } },
  h("div", { class: "wal-top" }, h("div", { class: "wal-t" }, h("b", { text: "WhatsApp" }), h("small", { text: "Facilita JF · número oficial" })),
   admin() ? h("button", { class: "wa-ib", type: "button", "aria-label": "Nova conversa", title: "Nova conversa", onclick: novaConversa }, ic("plus")) : null,
   admin() ? h("button", { class: "wa-ib wal-mbt", type: "button", "aria-label": "Mais opções", onclick: () => { menu.hidden = !menu.hidden; } }, ic("more")) : null, menu),
  h("div", { class: "wal-busca" }, ic("search"), busca),
  h("div", { class: "wal-et" }, Object.entries(G).map(([k, [t, fn]]) => { const n = lista.filter(fn).length; return h("button", { class: "wal-chip" + (k === f ? " on" : ""), type: "button", onclick: () => { FILTRO.whatsapp = k; WA_REUSA = true; abrir("whatsapp"); } }, t, k !== "todas" && n ? h("span", { text: String(n) }) : null); })),
  f === "falhas" ? (() => { const cont = {}; lista.filter(falhou).forEach((x) => { const t = motivoFalha(x.ultima.erro)[0]; cont[t] = (cont[t] || 0) + 1; });
   return h("div", { class: "wa-sis", style: "margin:8px 12px;align-self:auto;text-align:left" }, h("b", { text: "Por que falharam: " }), Object.entries(cont).sort((a, b) => b[1] - a[1]).map(([t, n]) => t + " (" + n + ")").join(" · "), ". Quem não tem WhatsApp vai para a lixeira sozinho."); })() : null,
  caixa));
 const semAc = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
 /* busca dentro das mensagens (todas, não só as mais recentes da lista) */
 let achTxt = "", achados = {}, procurando = false, relogio = null;
 const normB = (t) => semAc(String(t || "").replace(/\*/g, "")).replace(/’/g, "'").replace(/\s+/g, " ");
 const trecho = (txt, t) => { const o = String(txt || "").replace(/\*/g, "").replace(/\s+/g, " ").normalize("NFC"), i = normB(o).indexOf(t); if (i < 0) return o.slice(0, 120);
  const a = Math.max(0, i - 25); return [(a ? "…" : "") + o.slice(a, i), h("mark", { style: "background:#FFE58A;color:inherit;border-radius:3px", text: o.slice(i, i + t.length) }), o.slice(i + t.length, i + t.length + 90)]; };
 const procura = async (txt) => { const t = normB(txt.trim());
  try { const rs = await q(sb.rpc("buscar_mensagens", { p_texto: txt.trim() }));
   const falta = [...new Set(rs.map((m) => m.lead_id).filter((i) => i && !(i in nomes)))];
   if (falta.length) (await q(sb.from("leads").select("id,nome,status,sub,categoria,vinculo").in("id", falta))).forEach((l) => { nomes[l.id] = l.nome; stl[l.id] = l.status; srv[l.id] = l.sub || l.categoria || ""; vin[l.id] = l.vinculo || ""; });
   if (normB(busca.value.trim()) !== t) return; // já digitou outra coisa
   achados = {}; rs.forEach((m) => { achados[m.telefone] = m; }); achTxt = t;
  } catch (e) { if (normB(busca.value.trim()) !== t) return; achados = {}; achTxt = t; erro(e); }
  procurando = false; pinta(); };
 const digitou = () => { clearTimeout(relogio); const t = normB(busca.value.trim()); procurando = t.length >= 3 && t !== achTxt; if (procurando) relogio = setTimeout(() => procura(busca.value), 350); pinta(); };
 const pinta = () => { const t = normB(busca.value.trim()), d = soDig(busca.value); BUSCA_WA = busca.value;
  const ach = t.length >= 3 && t === achTxt ? achados : {};
  const porNome = (x) => normB(nomeDe(x)).includes(t) || (d.length >= 3 && soDig(x.tel).includes(d) && !/[a-z]/.test(t));
  const naLista = new Set(lista.map((x) => x.tel));
  const extras = Object.values(ach).filter((m) => !naLista.has(m.telefone)).map((m) => ({ tel: m.telefone, lead_id: m.lead_id, ultima: m, n: 1, rec: 0, novas: 0 })).filter((x) => chave(x) !== "32988062217" && stl[x.lead_id] !== "lixeira" && !lixo.has(chave(x)));
  const l = lista.concat(extras).filter(G[f][1]).filter((x) => !t || porNome(x) || ach[x.tel]);
  const quando = (x) => new Date(((t && !porNome(x) && ach[x.tel]) || x.ultima).criado); // o mesmo horário que aparece na linha
  l.sort((a, b) => quando(b) - quando(a));
  caixa.replaceChildren(...(l.length ? l.map((x) => {
   const nome = nomeDe(x), k = cli[chave(x)], hit = t && !porNome(x) ? ach[x.tel] : null, u = hit || x.ultima, sai = u.direcao !== "recebida", aguard = !sai && x.novas > 0, auto = !sai && WA_AUTO.test(u.texto || "");
   const ini = String(nome).replace(/[()\d\s-]/g, "") ? String(nome).trim().split(/\s+/).slice(0, 2).map((p) => p[0].toUpperCase()).join("") : "";
   const cor = WA_CORES[[...chave(x)].reduce((a, ch) => a + Number(ch), 0) % WA_CORES.length];
   const tags = [];
   const sv = srv[x.lead_id] && !/não informado/i.test(srv[x.lead_id]) ? " · " + srv[x.lead_id] : "";
   if (ehPagante(x)) tags.push(h("span", { class: "wal-tag pg" }, "⭐ Prestador pagante", sv));
   else if (ehInteressado(x)) tags.push(h("span", { class: "wal-tag it" }, "Interessado", sv));
   else if (ehPrestador(x)) tags.push(h("span", { class: "wal-tag pp" }, "Prospecção", sv));
   if (ehCliente(x)) tags.push(h("span", { class: "wal-tag cl" }, "Cliente", (k?.dados?.servico || srv[x.lead_id]) ? " · " + (k?.dados?.servico || srv[x.lead_id]) : ""));
   if (auto) tags.push(h("span", { class: "wal-tag auto", text: "Resposta automática" }));
   if (motivoPri(x)) tags.unshift(h("span", { class: "wal-tag pri", text: "🔥 " + motivoPri(x) + " · " + (horasRest(x) < 1 ? "menos de 1h" : "faltam " + Math.floor(horasRest(x)) + "h") }));
   if (precisa(x)) tags.push(h("span", { class: "wal-tag ps" }, "Precisando de serviço", k?.dados?.bairro ? " · " + k.dados.bairro : ""));
   const prev = hit ? trecho(waCheio(u), t) : falhou(x) ? "Falhou: " + motivoFalha(u.erro)[0] : String(waCheio(u) || "[" + (u.tipo || "mensagem") + "]").replace(/\*/g, "").replace(/\s+/g, " ").slice(0, 120);
   return h("button", { class: "wal-row" + (ehPagante(x) ? " pg" : ehCliente(x) ? " cl" : ""), type: "button", onclick: () => conversa(x, nomeSalvo(x)) },
    h("span", { class: "wal-av", style: ini ? "background:" + cor : "" }, ini || ic("user")),
    h("span", { class: "wal-mid" },
     h("span", { class: "wal-l1" }, h("b", { text: nome }), h("small", { class: aguard ? "verde" : "", text: WA_QUANDO(u.criado) })),
     h("span", { class: "wal-l2" }, h("span", { class: "wal-pv" + (falhou(x) && !hit ? " err" : "") }, sai && !falhou(x) ? waTicks(u.situacao) : null, h("span", { class: "wal-pvt" }, prev)), aguard ? h("span", { class: "wal-badge", text: String(x.novas) }) : null),
     tags.length ? h("span", { class: "wal-tags" }, tags) : null));
  }) : [h("div", { class: "wa-sis", style: "margin:30px auto", text: procurando ? "Procurando nas mensagens…" : t ? "Nenhuma conversa encontrada com essa busca." : "Nenhuma conversa nesta etiqueta." })])); };
 busca.oninput = digitou; digitou();
};
const MODELOS_WA = {
 fj_indicacao: { t: "Indicação", campos: ["Nome da pessoa", "Quem indicou", "Serviço com demanda"], texto: "Oi, {1}! O {2} te indicou para a Facilita JF. Somos uma plataforma que indica profissionais para clientes de Juiz de Fora. Quer fazer parte da nossa equipe? Temos pedidos de {3} e passamos a demanda para você." },
 fj_abordagem_3: { t: "Convite para profissional", campos: ["Nome da pessoa", "Serviço", "Bairro"], texto: "Convite padrão do robô para o profissional entrar na Facilita JF ({2}, {3})." },
 fj_chamada_demanda: { t: "Chamada de demanda", campos: [], texto: "Você ainda tem interesse em receber pedidos de clientes? Estamos com demanda de montagem de móveis, faxina e conserto de porta de vidro em Juiz de Fora. Se conhecer algum profissional desses serviços, pode indicar também. É só responder por aqui." },
 fj_vaga_fundador: { t: "Vaga de Fundador", campos: ["Nome da pessoa"], texto: "Oi, {1}! Aqui é a LIA, assistente virtual da Facilita JF. Estão chegando pedidos de clientes em Juiz de Fora e o selo de Profissional Fundador é só para a primeira turma: R$ 9,90 no 1º mês, sem fidelidade e sem comissão no seu serviço. Quer garantir a sua vaga?" },
 fj_recado_pedido: { t: "Recado ao cliente", campos: ["Nome do cliente", "Serviço", "Bairro"], texto: "Recado ao cliente sobre o pedido de {2} no {3}." }
};
function novaConversa(telInicial) {
 const tel = h("input", { class: "inp", inputmode: "tel", placeholder: "(32) 99999-9999" }); if (typeof telInicial === "string") tel.value = fmtTel(telInicial);
 const sel = h("select", { class: "inp sel" }, Object.entries(MODELOS_WA).map(([k, m]) => h("option", { value: k, text: m.t })));
 const box = h("div"), prev = h("p", { class: "msg", style: "white-space:pre-wrap" }), msg = h("div", { class: "msg" });
 let ins = [];
 const ver = () => { const m = MODELOS_WA[sel.value]; prev.textContent = m.texto.replace(/\{(\d)\}/g, (_, i) => (ins[i - 1] && ins[i - 1].value.trim()) || "…"); };
 const monta = () => { const m = MODELOS_WA[sel.value]; box.innerHTML = ""; ins = m.campos.map((cp) => { const i = h("input", { class: "inp", placeholder: cp }); i.oninput = ver; box.append(h("label", { class: "fld" }, h("span", { text: cp }), i)); return i; }); ver(); };
 sel.onchange = monta;
 const env = h("button", { class: "btn green", type: "button" }, ic("send"), "Enviar");
 env.onclick = async () => {
  const t = soDig(tel.value); if (t.length < 10) { msg.className = "msg err"; msg.textContent = "Coloque o telefone com DDD."; return; }
  if (ins.some((i) => !i.value.trim())) { msg.className = "msg err"; msg.textContent = "Preencha todos os campos."; return; }
  env.disabled = true; msg.className = "msg"; msg.textContent = "Enviando…";
  try {
   const { data: id, error } = await sb.rpc("nova_conversa", { p_tel: t, p_modelo: sel.value, p_params: ins.map((i) => i.value.trim()) }); if (error) throw error;
   let r = null; for (let k = 0; k < 15 && !(r && r.pronto); k++) { await new Promise((ok) => setTimeout(ok, 1500)); const x = await sb.rpc("nova_conversa_resultado", { p_id: id, p_tel: t, p_modelo: sel.value }); if (x.error) throw x.error; r = x.data; }
   if (!r || !r.pronto) throw new Error("A Meta demorou a responder. Confira daqui a pouco na lista de conversas.");
   if (!r.ok) { const s = String(r.resposta || ""); throw new Error(/132001|132015/.test(s) ? "Esse modelo ainda não foi aprovado pela Meta. Tente de novo mais tarde." : /131026/.test(s) ? "Esse número não tem WhatsApp." : "A Meta não aceitou: " + s.slice(0, 160)); }
   msg.className = "msg ok"; msg.textContent = "Enviada. Quando a pessoa responder, a conversa aparece aqui e você pode responder livremente por 24 horas.";
   setTimeout(() => { o.remove(); abrir("whatsapp"); }, 1800);
  } catch (e) { msg.className = "msg err"; msg.textContent = e.message || String(e); } finally { env.disabled = false; }
 };
 const o = gaveta("Nova conversa", h("p", { class: "msg", text: "Para quem ainda não falou com a Facilita JF, a Meta só deixa começar com um modelo aprovado." }),
  h("label", { class: "fld" }, h("span", { text: "Telefone (com DDD)" }), tel), h("label", { class: "fld" }, h("span", { text: "Modelo" }), sel), box,
  h("div", { class: "card", style: "padding:10px 12px;margin:8px 0" }, h("small", { text: "Como vai chegar:" }), prev), env, msg);
 monta();
}
async function excluirConversa(x, nome) {
 if (x.lead_id) { const L = await q(sb.from("leads").select("id,nome,status,anotacao").eq("id", x.lead_id).maybeSingle()).catch(() => null); if (L) return paraLixeira(L); }
 if (!confirm("Excluir a conversa com " + (nome || x.tel) + "? Ela sai da lista. Se a pessoa escrever de novo, a conversa volta.")) return;
 try { const atualOc = String((await q(sb.from("config").select("valor").eq("chave", "conversas_ocultas").maybeSingle()).catch(() => null))?.valor || "");
  const t = soDig(x.tel).slice(-11); const novo = atualOc.split(",").filter((p) => p && p.split(":")[0] !== t).concat(t + ":" + Date.now()).join(",");
  await q(sb.from("config").upsert({ chave: "conversas_ocultas", valor: novo }, { onConflict: "chave" }));
  toast("Conversa excluída."); document.querySelectorAll(".ovl").forEach((o) => o.remove()); reabrir(); } catch (e) { erro(e); }
}
/* ---------- conversa no estilo WhatsApp ---------- */
const WA_HORA = (s) => new Date(s).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
const WA_DIA = (s) => new Date(s).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
function waRotuloDia(s) {
 const d = WA_DIA(s), hoje = WA_DIA(Date.now()), ontem = WA_DIA(Date.now() - 864e5);
 return d === hoje ? "Hoje" : d === ontem ? "Ontem" : d;
}
function waFormata(t) {
 const esc = String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
 return esc
  .replace(/(https?:\/\/[^\s<]+|(?:www\.|instagram\.com\/|facilitajf\.com\.br)[^\s<]*)/g, (u) => '<a href="' + (/^https?:/.test(u) ? u : "https://" + u) + '" target="_blank" rel="noopener">' + u + "</a>")
  .replace(/(^|[\s(])\*([^*\n]+)\*/g, "$1<b>$2</b>")
  .replace(/(^|[\s(])_([^_\n]+)_/g, "$1<i>$2</i>")
  .replace(/(^|[\s(])~([^~\n]+)~/g, "$1<s>$2</s>");
}
function waTicks(sit) {
 const s = sit || "";
 if (/fail|falhou/.test(s)) return h("span", { class: "wa-tk err", title: "Falhou", text: "!" });
 const svg = (duplo) => { const e = document.createElementNS("http://www.w3.org/2000/svg", "svg"); e.setAttribute("viewBox", duplo ? "0 0 17 11" : "0 0 12 11"); e.setAttribute("aria-hidden", "true");
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", duplo ? "M1 5.8l3 3L10.5 1.5 M7 8.8L15.5 1.5" : "M1.5 5.8l3 3L10.5 1.5"); e.append(p); return e; };
 const duplo = s === "delivered" || s === "read";
 return h("span", { class: "wa-tk" + (s === "read" ? " lida" : ""), title: { sent: "Enviada", delivered: "Entregue", read: "Lida", enviada: "Enviada" }[s] || s }, svg(duplo));
}
/* ---------- salvar e enviar as fotos que chegam pelo WhatsApp ---------- */
const FOTO_URL = (k) => sb.storage.from("fotos-prestadores").getPublicUrl(k).data.publicUrl;
const fotoGuardada = new Map();
function pegarFoto(url) {
 if (!fotoGuardada.has(url)) {
  const p = fetch(url).then(async (r) => { if (!r.ok) throw new Error("não consegui baixar a foto"); const b = await r.blob(); const tipo = b.type || "image/jpeg";
   return new File([b], "foto-servico-" + url.split("/").pop().replace(/\.[a-z0-9]+$/i, "").slice(-12) + (/png/.test(tipo) ? ".png" : /webp/.test(tipo) ? ".webp" : ".jpg"), { type: tipo }); });
  p.catch(() => fotoGuardada.delete(url)); fotoGuardada.set(url, p);
  if (fotoGuardada.size > 12) fotoGuardada.delete(fotoGuardada.keys().next().value);
 }
 return fotoGuardada.get(url);
}
const podeCompartilhar = (f) => { try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [f] })); } catch (e) { return false; } };
const ehIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
function baixarFoto(f) {
 const u = URL.createObjectURL(f), a = h("a", { href: u, download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
function acoesFoto(url) {
 const faz = (bt, acao) => async () => { bt.disabled = true;
  try { await acao(await pegarFoto(url)); }
  catch (e) { if (e && e.name === "AbortError") return; if (e && e.name === "NotAllowedError") toast("A foto já está pronta. Toque no botão de novo."); else erro(e); }
  finally { bt.disabled = false; } };
 const salvar = h("button", { type: "button" }, ic("dl"), "Salvar"), enviar = h("button", { type: "button" }, ic("send"), "Enviar");
 const adianta = () => { pegarFoto(url).catch(() => {}); };
 salvar.addEventListener("pointerdown", adianta); enviar.addEventListener("pointerdown", adianta);
 /* no iPhone o jeito de ir para o app Fotos é a janela de compartilhar (Salvar Imagem) */
 salvar.addEventListener("click", faz(salvar, async (f) => { if (ehIphone() && podeCompartilhar(f)) return navigator.share({ files: [f] }); baixarFoto(f); toast("Foto salva. Veja na galeria ou em Downloads."); }));
 enviar.addEventListener("click", faz(enviar, async (f) => { if (podeCompartilhar(f)) return navigator.share({ files: [f] }); baixarFoto(f); toast("Este navegador não envia direto. Baixei a foto para você anexar."); }));
 return h("div", { class: "ft-acoes" }, salvar, enviar);
}
/* ---------- anexos: mandar documento ou foto e abrir o que chegou ---------- */
const ANEXO_TIPOS = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.jpg,.jpeg,.png";
const ANEXO_FN = "https://xykztgmsdsztlljkruqx.supabase.co/functions/v1/anexos-whatsapp?acao=";
async function anexoPede(acao, corpo, cab) {
 const { data: { session } } = await sb.auth.getSession();
 return fetch(ANEXO_FN + acao, { method: "POST", headers: { Authorization: "Bearer " + session.access_token, ...(cab || {}) }, body: corpo });
}
function btAbrirAnexo(m, nome) {
 const bt = h("button", { type: "button" }, ic("dl"), "Abrir arquivo");
 bt.onclick = async () => { bt.disabled = true;
  try { const r = await anexoPede("abrir", JSON.stringify({ mensagem_id: m.id }), { "Content-Type": "application/json" });
   if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro || "não consegui abrir o arquivo");
   const b = await r.blob(), ext = { "application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png", "video/mp4": ".mp4" }[b.type] || "";
   const f = new File([b], nome || "arquivo-" + m.id + ext, { type: b.type });
   if (ehIphone() && podeCompartilhar(f)) { try { await navigator.share({ files: [f] }); } catch (e) { if (!e || e.name !== "AbortError") baixarFoto(f); } } else baixarFoto(f);
  } catch (e) { erro(e); } finally { bt.disabled = false; } };
 return h("div", { class: "ft-acoes" }, bt);
}
function waBolha(m, primeiro, foto, midias) {
 const sai = m.direcao !== "recebida";
 let texto = m.texto_enviado || m.texto || "[" + (m.tipo || "mensagem") + "]";
 let botoes = [];
 const linhas = texto.split("\n"); const ult = (linhas[linhas.length - 1] || "").trim();
 if (/^(\[[^\]]+\]\s*)+$/.test(ult)) { botoes = [...ult.matchAll(/\[([^\]]+)\]/g)].map((x) => x[1]); linhas.pop(); texto = linhas.join("\n").replace(/\s+$/, ""); }
 const docChegou = !sai && String(m.texto || "").trim() === "[document]", docSaiu = sai && /^(documento|imagem)$/.test(m.tipo || "");
 const falhou = /fail|falhou/.test(m.situacao || ""), veio = sai ? "" : String(m.texto || "").trim();
 const temAudio = midias && m.id && (veio === "[audio]" || (m.tipo === "audio" && sai && !falhou)), videoChegou = veio === "[video]";
 if (docChegou) { texto = "📎 Documento recebido"; botoes = []; }
 if (videoChegou) { texto = "🎬 Vídeo recebido" + (m.legenda_video ? "\n" + m.legenda_video : ""); botoes = []; }
 if (temAudio) { texto = ""; botoes = []; }
 const midia = temAudio ? midias.de(m, false) : midias && m.id && sai && m.tipo === "imagem" && !falhou ? midias.de(m, true) : null;
 const corpo = h("div", { class: "wa-tx" }); corpo.innerHTML = waFormata(texto);
 const abre = m.id && (docChegou || videoChegou || (docSaiu && !/fail|falhou/.test(m.situacao || ""))) ? btAbrirAnexo(m, docSaiu ? texto.split("\n")[0].replace(/^📎\s*/, "") : "") : null;
 const meta = h("span", { class: "wa-meta" }, WA_HORA(m.criado), sai ? waTicks(m.situacao) : null);
 const falha = /fail|falhou/.test(m.situacao || "") ? h("div", { class: "wa-falha", text: "Não entregue: " + motivoFalha(m.erro).join(": ") }) : null;
 const et = m.texto_enviado ? (String(m.texto || "").match(/^\[([^\]]*)\]/) || [])[1] || "" : "", rot = /^(fj_|modelo|reenvio|teste)/.test(et) ? "" : et;
 const auto = m.texto_enviado ? h("div", { style: "font-size:11.5px;color:#667781;margin-bottom:3px", text: "Mensagem automática" + (rot ? " · " + rot : "") }) : null;
 if (!sai && (/^\[image\]$/.test(String(m.texto || "").trim()) || (foto && foto.caminho))) {
  const url = foto && foto.caminho ? FOTO_URL(foto.caminho) : "";
  return h("div", { class: "wa-l in" }, h("div", { class: "wa-b" + (primeiro ? " cauda" : "") },
   url ? h("a", { class: "wa-foto", href: url, target: "_blank", rel: "noopener" }, h("img", { src: url, alt: "Foto recebida", loading: "lazy", width: 240, height: 240 })) : midias && m.id ? midias.de(m, true) : h("div", { class: "wa-tx", text: "Foto recebida." }),
   url ? acoesFoto(url) : null, m.legenda ? h("div", { class: "wa-tx", text: m.legenda }) : null, meta));
 }
 return h("div", { class: "wa-l " + (sai ? "out" : "in") },
  h("div", { class: "wa-b" + (primeiro ? " cauda" : "") }, auto, midia, corpo, abre, meta, falha,
   botoes.length ? h("div", { class: "wa-bts" }, botoes.map((b) => h("div", { class: "wa-bt", text: b }))) : null));
}
async function conversa(x, nome) {
 WA_GUARDA = null; // o que mudar aqui precisa aparecer na lista depois
 if (!x.lead_id) { const ach = await q(sb.from("leads").select("id").eq("tel", soDig(x.tel).slice(-11)).limit(1)).catch(() => []); if (ach && ach[0]) x.lead_id = ach[0].id; }
 let LL = null, ms = [], assinatura = "";
 const anterior = document.activeElement;
 const titulo = nome || x.tel;
 const iniciais = String(nome || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "#";
 const sub = h("div", { class: "wa-sub" });
 const corpo = h("div", { class: "wa-body" });
 const pe = h("div", { class: "wa-foot" });
 const tipo = h("div", { class: "wa-tipo", hidden: true });
 const menu = h("div", { class: "wa-menu", hidden: true });
 let timer = null;
 let mudouTipo = false;
 const midias = midiasDaConversa(); let voz = null;
 const fechar = () => { clearInterval(timer); if (voz) voz.cancelar(); midias.fim(); o.remove(); document.removeEventListener("keydown", tecla); if (mudouTipo) { document.querySelectorAll(".ovl").forEach((e) => e.remove()); reabrir(); return; } if (anterior && anterior.isConnected) anterior.focus(); };
 const tecla = (e) => { if (e.key === "Escape") { if (!menu.hidden) menu.hidden = true; else fechar(); } };
 const btMenu = h("button", { class: "wa-ib", type: "button", "aria-label": "Mais opções", onclick: (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; } }, ic("more"));
 const o = h("div", { class: "ovl wa-ovl", onclick: (e) => { if (e.target === o) fechar(); if (!menu.contains(e.target)) menu.hidden = true; } },
  h("div", { class: "wa", role: "dialog", "aria-modal": "true", "aria-label": "Conversa com " + titulo },
   h("div", { class: "wa-top" },
    h("button", { class: "wa-ib", type: "button", "aria-label": "Voltar", onclick: fechar }, h("span", { class: "wa-voltar" }, ic("right"))),
    h("div", { class: "wa-av", text: iniciais }),
    h("div", { class: "wa-nome" }, h("div", { class: "wa-n", text: titulo }), sub),
    h("a", { class: "wa-ib", href: "https://wa.me/55" + soDig(x.tel), target: "_blank", rel: "noopener", "aria-label": "Abrir no meu WhatsApp", title: "Abrir no meu WhatsApp" }, ic("ext")),
    admin() ? btMenu : null, menu),
   tipo, corpo, pe));
 document.body.append(o); document.addEventListener("keydown", tecla);

 const txt = h("textarea", { class: "wa-in", rows: 1, placeholder: "Mensagem", title: "Enter envia, Shift+Enter pula linha" });
 const enviar = h("button", { class: "wa-send", type: "button", "aria-label": "Enviar" }, ic("send"));
 const aviso = h("div", { class: "wa-aviso", hidden: true });
 /* sugestão da LIA: aparece em cima da caixa de texto; nada é enviado sem você tocar em Enviar */
 const sug = h("div", { class: "wa-lia", hidden: true }); let sugId = null, sugUsou = false, sugDe = 0;
 const sugFim = (uso, final) => { sug.hidden = true; if (sugId) sb.rpc("lia_rascunho_uso", { p_id: sugId, p_uso: uso, p_final: final || null }).then(() => {}, () => {}); sugId = null; sugUsou = false; };
 async function sugerir(nova) {
  const de = sugDe, bt = (t, fn, k) => h("button", { type: "button", class: "btn sm " + (k || "sec"), onclick: fn }, t);
  const mostra = (tit, ...k) => { sug.replaceChildren(h("b", null, ic("star"), tit), ...k); sug.hidden = false; };
  mostra("A LIA está escrevendo uma sugestão…");
  const { data, error } = await sb.functions.invoke("lia", { body: { rascunho: { tel: soDig(x.tel), nova: !!nova } } });
  let r = data; if (error) { let m = ""; try { m = (await error.context.json()).erro; } catch (e) { /* sem resposta do servidor */ } r = { situacao: "erro", motivo: m || "A LIA não respondeu agora." }; }
  if (!sug.isConnected || de !== sugDe) return; // chegou mensagem nova ou a conversa fechou
  sugId = r.id || null; sugUsou = false; const outra = bt("Outra", () => sugerir(true)), fecha = bt("Dispensar", () => sugFim("dispensado"));
  if (r.situacao === "pronto") mostra("Sugestão da LIA", h("p", { text: r.texto }), h("div", { class: "chips" }, bt("Usar", () => { txt.value = r.texto; txt.dispatchEvent(new Event("input")); sugUsou = true; sug.hidden = true; txt.focus(); }, "green"), outra, fecha));
  else if (r.situacao === "humano") mostra("A LIA prefere que você responda", h("p", { text: r.motivo }), h("div", { class: "chips" }, fecha));
  else if (r.situacao === "erro") mostra("Sem sugestão", h("p", { text: String(r.motivo || "Tente de novo.").replace(/^./, (l) => l.toUpperCase()) }), h("div", { class: "chips" }, bt("Tentar de novo", () => sugerir(true)), fecha));
  else sug.hidden = true; // pausada, sem chave ou conversa já respondida
 }
 txt.addEventListener("input", () => { txt.style.height = "auto"; txt.style.height = Math.min(txt.scrollHeight, 140) + "px"; });
 // No computador: Enter envia e Shift+Enter pula linha. No celular o Enter continua pulando linha.
 const comTeclado = () => matchMedia("(hover:hover) and (pointer:fine)").matches;
 txt.addEventListener("keydown", (e) => { if (e.key !== "Enter" || e.shiftKey || e.isComposing || !comTeclado()) return; e.preventDefault(); if (!e.repeat && !enviar.disabled) enviar.click(); });
 enviar.onclick = async () => { const t = txt.value.trim(); if (!t || !x.lead_id || enviar.disabled) return; enviar.disabled = true; aviso.hidden = true;
  txt.value = ""; txt.style.height = "auto";
  const prov = waBolha({ direcao: "enviada", texto: t, criado: new Date().toISOString(), situacao: "" }, false); prov.classList.add("pend"); corpo.append(prov); corpo.scrollTop = corpo.scrollHeight; let enviado = false;
  try { const { data: { session } } = await sb.auth.getSession();
   const r = await fetch("https://xykztgmsdsztlljkruqx.supabase.co/functions/v1/robo-whatsapp?acao=responder", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ lead_id: x.lead_id, texto: t }) });
   const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.erro || "não enviou");
   enviado = true; sugFim(sugUsou ? "enviado" : "ignorado", t); await carregar(true);
  } catch (e) { if (!enviado) { prov.remove(); txt.value = txt.value ? t + "\n" + txt.value : t; txt.dispatchEvent(new Event("input")); aviso.hidden = false; aviso.textContent = "Não enviou: " + e.message; } } finally { enviar.disabled = false; if (comTeclado() && txt.isConnected) txt.focus(); } };

 /* anexo: escolhe o arquivo, confere e envia; o que estiver escrito na caixa vai junto como legenda */
 const arq = h("input", { type: "file", accept: ANEXO_TIPOS, hidden: true });
 const clipe = h("button", { class: "wa-ib", type: "button", "aria-label": "Anexar documento ou foto", title: "Anexar documento ou foto", onclick: () => arq.click() }, ic("anexo"));
 const mic = h("button", { class: "wa-ib", type: "button", "aria-label": "Gravar áudio", title: "Gravar áudio", onclick: () => voz.gravar() }, ic("mic"));
 const pre = h("div", { class: "wa-lia", hidden: true });
 arq.onchange = () => { const f = arq.files[0]; arq.value = ""; if (!f) return; aviso.hidden = true;
  const manda = h("button", { type: "button", class: "btn sm green" }, ic("send"), "Enviar arquivo"), tira = h("button", { type: "button", class: "btn sm sec", onclick: () => { pre.hidden = true; } }, "Cancelar");
  pre.replaceChildren(h("b", null, ic("anexo"), "Enviar para " + titulo + "?"), h("p", { text: f.name + " · " + (f.size < 1048576 ? Math.max(1, Math.round(f.size / 1024)) + " KB" : (f.size / 1048576).toFixed(1).replace(".", ",") + " MB") + (txt.value.trim() ? ". A mensagem escrita abaixo vai junto." : "") }), h("div", { class: "chips" }, manda, tira));
  pre.hidden = false;
  manda.onclick = async () => { manda.disabled = tira.disabled = enviar.disabled = clipe.disabled = mic.disabled = true; aviso.hidden = true; const t = txt.value.trim();
   try { const fd = new FormData(); fd.append("lead_id", x.lead_id); fd.append("legenda", t); fd.append("arquivo", f, f.name);
    const r = await anexoPede("enviar", fd), j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.erro || "tente de novo");
    pre.hidden = true; if (txt.value.trim() === t) { txt.value = ""; txt.style.height = "auto"; } sugFim(sugUsou && t ? "enviado" : "ignorado", t); toast("Arquivo enviado."); await carregar(true);
   } catch (e) { aviso.hidden = false; aviso.textContent = "Não enviou o arquivo: " + e.message; } finally { manda.disabled = tira.disabled = enviar.disabled = clipe.disabled = mic.disabled = false; } }; };

 /* áudio: grava, ouve antes e só sai quando tocar em Enviar áudio */
 voz = gravadorDeVoz({ caixa: pre, para: titulo, aviso: (t) => { aviso.textContent = t; aviso.hidden = !t; }, ocupado: (s) => { clipe.disabled = mic.disabled = s; },
  mandar: async (f, seg) => { const fd = new FormData(); fd.append("lead_id", x.lead_id); fd.append("duracao", seg); fd.append("arquivo", f, f.name);
   const r = await anexoPede("enviar", fd), j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.erro || "tente de novo");
   sugFim("ignorado"); toast("Áudio enviado."); carregar(true).catch(() => {}); } });

 /* Prestador ou cliente: muda o lado no painel e quem o robô acha que é */
 function montaTipo() {
  if (!admin()) return; tipo.hidden = false;
  const ehCli = String(x.lead_id || "").startsWith("cli-"), agora = x.lead_id ? (ehCli ? "cliente" : "prestador") : "";
  const bt = (v, rot) => h("button", { type: "button", class: agora === v ? "on" : "", "aria-pressed": agora === v ? "true" : "false", onclick: async () => {
   if (agora === v) return;
   if (!confirm("Marcar " + titulo + " como " + v.toUpperCase() + "?\n\n" + (v === "cliente" ? "Vai para o Funil de clientes, e o robô passa a atender como pedido de serviço." : "Vai para o Funil de prestadores, e o robô passa a atender como profissional.") + " Nenhuma mensagem é enviada agora.")) return;
   tipo.querySelectorAll("button").forEach((b) => b.disabled = true);
   try { x.lead_id = await q(sb.rpc("marcar_tipo_contato", { p_tel: soDig(x.tel).slice(-11), p_tipo: v, p_nome: nome || null })); mudouTipo = true;
    toast("Pronto: agora é " + v + "."); pe.replaceChildren(); await carregar(true); } catch (e) { erro(e); }
   montaTipo(); } }, rot);
  tipo.replaceChildren(h("span", { text: "Este contato é:" }), bt("prestador", "Prestador"), bt("cliente", "Cliente"));
 }
 function montaMenu() {
  menu.replaceChildren();
  if (LL) menu.append(h("button", { type: "button", onclick: async () => { menu.hidden = true;
   try { if (LL.assumir) { const { data: { session } } = await sb.auth.getSession();
     const r = await fetch("https://xykztgmsdsztlljkruqx.supabase.co/functions/v1/robo-whatsapp?acao=reativar_robo", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ lead_id: LL.id }) });
     if (!r.ok) throw new Error("não consegui devolver ao robô"); toast("Devolvido ao robô."); }
    else { await q(sb.from("leads").update({ assumir: true, assumir_motivo: "Você pegou a conversa", assumir_quando: new Date().toISOString() }).eq("id", LL.id)); toast("Conversa com você. O robô parou de responder esta pessoa."); }
    await carregar(true); } catch (e) { erro(e); } } }, ic(LL.assumir ? "refresh" : "user"), LL.assumir ? "Devolver para o robô" : "Pegar para mim"));
  menu.append(h("button", { type: "button", class: "red", onclick: () => { menu.hidden = true; excluirConversa(x, nome); } }, ic("trash"), "Excluir conversa"));
 }
 function montaPe(foraJanela) {
  pe.replaceChildren();
  if (!admin()) { pe.append(h("div", { class: "wa-nota", text: "Só a administração pode responder por aqui." })); return; }
  if (!x.lead_id) { pe.append(h("div", { class: "wa-nota", text: "Este número ainda não tem cadastro. Para responder por aqui, toque em Cliente ou Prestador no alto da conversa. Nenhuma mensagem é enviada ao tocar." })); return; }
  if (foraJanela) { pe.append(h("div", { class: "wa-nota" }, "Passaram mais de 24 horas desde a última mensagem desta pessoa. A Meta só deixa mandar um modelo aprovado agora. ",
   h("button", { class: "btn sm green", type: "button", onclick: () => { fechar(); novaConversa(soDig(x.tel)); } }, ic("send"), "Mandar modelo"))); return; }
  pe.append(sug, pre, aviso, h("div", { class: "wa-bar" }, clipe, txt, mic, enviar), arq); carregaGravador().catch(() => {});
 }
 async function carregar(forcar) {
  const [L, M] = await Promise.all([
   x.lead_id ? q(sb.from("leads").select("id,assumir,assumir_motivo").eq("id", x.lead_id).maybeSingle()).catch(() => null) : null,
   q(sb.from("mensagens").select("id,direcao,texto,situacao,erro,criado,tipo,texto_enviado,legenda:bruto->entry->0->changes->0->value->messages->0->image->>caption,legenda_video:bruto->entry->0->changes->0->value->messages->0->video->>caption").eq("telefone", x.tel).order("criado").limit(300)).catch((e) => { if (forcar) erro(e); return null; })]);
  if (!M) return;
  const idsFoto = M.filter((m) => m.direcao === "recebida" && /^\[(image|document)\]$/.test(String(m.texto || "").trim())).map((m) => m.id);
  const fotos = new Map((idsFoto.length ? await q(sb.from("fotos_whatsapp").select("mensagem_id,caminho,erro").in("mensagem_id", idsFoto)).catch(() => []) : []).map((f) => [f.mensagem_id, f]));
  const nova = JSON.stringify([fotos.size, L && L.assumir, M.length, M.map((m) => m.situacao).join(","), M.length && M[M.length - 1].criado]);
  if (!forcar && nova === assinatura) return;
  const noFim = corpo.scrollHeight - corpo.scrollTop - corpo.clientHeight < 80 || !assinatura;
  assinatura = nova; LL = L; ms = M;
  sub.textContent = LL ? (LL.assumir ? "Você está atendendo" : "Robô respondendo") : x.tel;
  corpo.replaceChildren(h("div", { class: "wa-sis" }, LL ? (LL.assumir ? "Você pegou esta conversa. O robô não responde esta pessoa." : "O robô está respondendo esta pessoa. Use ⋮ para pegar a conversa.") : "Telefone: " + x.tel));
  if (!ms.length) corpo.append(h("div", { class: "wa-sis", text: "Nenhuma mensagem ainda." }));
  let dia = "", ant = null;
  for (const m of ms) {
   const d = WA_DIA(m.criado); if (d !== dia) { dia = d; ant = null; corpo.append(h("div", { class: "wa-dia" }, h("span", { text: waRotuloDia(m.criado) }))); }
   const lado = m.direcao === "recebida" ? "in" : "out"; corpo.append(waBolha(m, ant !== lado, fotos.get(m.id), midias)); ant = lado;
  }
  const ultRec = ms.filter((m) => m.direcao === "recebida").map((m) => new Date(m.criado).getTime()).sort((a, b) => b - a)[0] || 0;
  montaMenu(); if (forcar || !pe.childNodes.length || pe.dataset.fj !== String(Date.now() - ultRec > 24 * 3600e3)) { pe.dataset.fj = String(Date.now() - ultRec > 24 * 3600e3); montaPe(Date.now() - ultRec > 24 * 3600e3); }
  const ultima = ms.filter((m) => m.direcao === "recebida" || m.direcao === "enviada").pop();
  if (sug.isConnected && ultima && ultima.id !== sugDe) { sugDe = ultima.id; if (ultima.direcao === "recebida" && Date.now() - new Date(ultima.criado).getTime() < 24 * 3600e3) sugerir(); else sug.hidden = true; }
  if (noFim) corpo.scrollTop = corpo.scrollHeight;
 }
 montaTipo(); await carregar(true);
 timer = setInterval(() => { if (!o.isConnected) return clearInterval(timer); if (document.visibilityState === "visible") carregar(false); }, 8000);
 if (pe.querySelector("textarea") && matchMedia("(min-width:700px)").matches) txt.focus();
}
