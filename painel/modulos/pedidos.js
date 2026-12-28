"use strict";
/* ---------- 5. Pedidos ---------- */
TELAS.pedidos = async (c) => {
 const f = FILTRO.pedidos || "abertos"; delete FILTRO.pedidos;
 const ps = await q(sb.from("envios").select("id,criado,dados,etapa,prestador_id,etapa_quando,pela_facilita,avaliacao,resultado").eq("tipo", "pedido").is("apagado_em", null).order("criado", { ascending: false }).limit(500));
 const G = { abertos: ["Em aberto", (p) => !["feito", "avaliado", "cancelado"].includes(p.etapa)], sem: ["Sem profissional", (p) => ["novo", "sem_prestador", null, undefined].includes(p.etapa) && !p.prestador_id],
  andamento: ["Em andamento", (p) => ["avisado", "avisados", "enviado", "orcamento", "aceito"].includes(p.etapa)], concluidos: ["Concluídos", (p) => ["feito", "avaliado"].includes(p.etapa)], cancelado: ["Cancelados", (p) => p.etapa === "cancelado"], semresultado: ["Sem resultado", semResultado], todos: ["Todos", () => true] };
 const ENC = await encaminhamentos(ps.map((p) => p.id));
 /* só conta como avisado quem o WhatsApp não recusou; o mesmo profissional aparece uma vez */
 const chegou = (ms) => [...new Map(ms.filter((m) => !["falhou", "failed"].includes(m.situacao)).map((m) => [m.lead_id || m.telefone, m])).values()], nome1 = (m) => m.nome.split(" ")[0];
 const encTxt = (p) => { const e = ENC[p.id]; if (!e || !e.prest.length) return "—"; return chegou(e.prest).map(nome1).join(", ") + (!chegou(e.prest).length ? "O aviso não chegou" : chegou(e.cli).length ? " · cliente avisado ✓" : ""); };
 cab(c, "Pedidos", "Pedidos de serviço feitos pelos clientes.", h("a", { class: "btn sm", href: "/pedir/", target: "_blank", rel: "noopener" }, ic("plus"), "Novo pedido"));
 const ORD = ["abertos", "sem", "andamento", "concluidos", "cancelado", "semresultado", "todos"];
 const quando = (iso) => { const d = new Date(iso), hj = new Date(), on = new Date(Date.now() - 864e5), hr = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const mesmo = (a, b) => a.toDateString() === b.toDateString();
  return mesmo(d, hj) ? "Hoje, " + hr : mesmo(d, on) ? "Ontem, " + hr : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + ", " + hr; };
 const cartao = (p) => { const d = p.dados || {}, e = ENC[p.id], urg = /urgente|quanto antes/i.test(d["Para quando"] || "");
  const tipo = G.sem[1](p) ? " sem" : G.concluidos[1](p) ? " ok" : p.etapa === "cancelado" ? " cx" : "";
  return h("button", { class: "ped" + tipo, type: "button", onclick: () => detEnvio(p.id) },
   h("div", { class: "ped-1" }, h("b", { text: d["Serviço"] || "Serviço" }), etPill(p.etapa)),
   h("div", { class: "ped-2" }, d.Bairro ? h("span", null, ic("pin"), fmtNome(d.Bairro)) : null, h("span", null, ic("user"), fmtNome(d.Nome) || "Cliente"), h("span", { text: quando(p.criado) }), urg ? h("span", { class: "ped-urg", text: "Urgente" }) : (d["Para quando"] ? h("span", { text: d["Para quando"] }) : null)),
   d["Descrição"] ? h("div", { class: "ped-2", style: "color:var(--tx)", text: String(d["Descrição"]).slice(0, 140) }) : null,
   e && e.prest.length && !chegou(e.prest).length ? h("div", { class: "ped-3 nada", text: "O aviso não chegou a nenhum profissional: o WhatsApp recusou" })
    : e && e.prest.length ? h("div", { class: "ped-3" }, "Enviado para ", h("b", { text: chegou(e.prest).map(nome1).join(", ") }), chegou(e.cli).length ? " · cliente avisado ✓" : " · cliente não avisado")
    : (G.abertos[1](p) ? h("div", { class: "ped-3 nada", text: "Nenhum prestador avisado ainda" }) : null),
   G.concluidos[1](p) ? h("div", { class: "ped-3" }, p.pela_facilita === true ? "Feito pela Facilita ✓" : p.pela_facilita === false ? "Não foi pela Facilita" : "Falta saber se foi pela Facilita", " · ", h("b", { text: p.avaliacao ? NOTA(p.avaliacao) : "sem nota" })) : null); };
 const lista = ps.filter(G[f][1]);
 const reg = ps.filter((p) => p.resultado).length, falta = ps.filter(semResultado).length;
 c.append(h("div", { class: "card" }, h("h3", { text: "Pedidos com resultado registrado" }), h("div", { class: "chips" }, pill(reg + " de " + ps.length + " registrados", falta ? "amarelo" : "verde"), Object.entries(RESULT).map(([k, t]) => { const n = ps.filter((p) => p.resultado === k).length; return n ? pill(t[0] + ": " + n, t[1]) : null; }),
  falta ? h("button", { class: "btn sm", type: "button", onclick: () => { FILTRO.pedidos = "semresultado"; abrir("pedidos"); } }, "Registrar " + falta + (falta > 1 ? " que faltam" : " que falta")) : null)));
 const conc = ps.filter(G.concluidos[1]), notas = conc.filter((p) => p.avaliacao).map((p) => p.avaliacao);
 if (conc.length) c.append(h("div", { class: "card" }, h("h3", { text: "Resultado dos pedidos" }), h("div", { class: "chips" }, pill("Concluídos: " + conc.length, "cinza"), pill("Feitos pela Facilita: " + conc.filter((p) => p.pela_facilita === true).length, "verde"),
  pill(notas.length ? "Nota média: " + (notas.reduce((a, b) => a + b, 0) / notas.length).toFixed(1).replace(".", ",") + " de 5 (" + notas.length + (notas.length > 1 ? " notas)" : " nota)") : "Nenhuma nota ainda", "azul"), pill("Falta nota: " + (conc.length - notas.length), "amarelo"))));
 c.append(h("div", { class: "card" }, h("div", { class: "chips rolar" }, ORD.map((k) => { const [t, fn] = G[k]; return h("button", { class: "chip" + (k === f ? " on" : ""), type: "button", onclick: () => { FILTRO.pedidos = k; abrir("pedidos"); } }, t, h("span", { class: "ct", text: String(ps.filter(fn).length) })); })),
  lista.length ? h("div", { class: "peds" }, lista.map(cartao)) : h("div", { style: "margin-top:12px" }, vazio("Nenhum pedido aqui.", "Quando chegar um pedido nesta etapa, ele aparece aqui."))));
 c.append(await blocoDemanda(ps.filter(G.abertos[1])));
};
/* Demanda sem prestador: serviços com pedido em aberto que nenhum prestador pago faz. Mensagem pronta para recrutar. */
async function blocoDemanda(abertos) {
 const [ls, pfs] = await Promise.all([
  q(sb.from("leads").select("id,status,vinculo,ficha").is("apagado_em", null).or("status.in.(assinou,nosite),vinculo.in.(pagante,fundador)")).catch(() => []),
  q(sb.from("prestador_perfil").select("lead_id,servicos")).catch(() => [])]);
 const PF = Object.fromEntries(pfs.map((p) => [p.lead_id, p]));
 const cobertos = new Set();
 ls.filter(PAGOS).forEach((l) => (window.FJ_LISTA ? window.FJ_LISTA((PF[l.id] || {}).servicos || (l.ficha || {}).servicos || "") : []).forEach((x) => cobertos.add(x)));
 const G = {};
 abertos.forEach((p) => { const d = p.dados || {}; const s = String(d["Serviço"] || "").trim(); if (!s || cobertos.has(s)) return;
  const g = (G[s] = G[s] || { serv: s, n: 0, bairros: new Set(), ids: [] }); g.n++; g.ids.push(p.id); if (d.Bairro) g.bairros.add(fmtNome(d.Bairro)); });
 const lista = Object.values(G).sort((a, b) => b.n - a.n);
 const card = h("div", { class: "card" }, h("h3", { text: "Demanda sem prestador na base" }),
  h("p", { class: "msg", style: "margin:0 0 8px", text: "Serviços com pedido em aberto que nenhum prestador pago faz. Use a mensagem pronta para recrutar (grupos, status, Instagram)." }));
 if (!lista.length) { card.append(h("p", { class: "msg", text: "Tudo coberto: todo pedido em aberto tem pelo menos um prestador pago que faz o serviço. 🎉" })); return card; }
 card.append(h("div", { class: "rows" }, lista.map((g) => h("div", { class: "row" }, h("span", { class: "rt" }, h("b", { text: g.serv }), h("small", { text: g.n + (g.n > 1 ? " pedidos" : " pedido") + (g.bairros.size ? " · " + [...g.bairros].join(", ") : "") })),
  h("button", { class: "btn sm sec", type: "button", onclick: () => detEnvio(g.ids[0]) }, "Ver pedido")))));
 const txt = "📢 Estamos com demanda de:\n\n" + lista.map((g) => "• " + g.serv + (g.bairros.size ? " (" + [...g.bairros].join(", ") + ")" : "")).join("\n")
  + "\n\nSe você trabalha com algum desses serviços em Juiz de Fora, venha fazer parte da Facilita JF e receba pedidos de clientes direto no seu WhatsApp. A quantidade de pedidos não é garantida.\n\nCadastro rápido: https://facilitajf.com.br/seja-prestador/\n\nConhece alguém? Encaminha essa mensagem! 🙌";
 const copiar = () => { navigator.clipboard && navigator.clipboard.writeText(txt).then(() => toast("Mensagem copiada."), () => toast("Não consegui copiar.")); };
 card.append(h("h3", { text: "Mensagem pronta", style: "margin:12px 0 4px" }), h("p", { class: "msg", style: "white-space:pre-wrap;margin:6px 0", text: txt }),
  h("div", { class: "chips" }, h("button", { class: "btn sm sec", type: "button", onclick: copiar }, "Copiar"),
   h("a", { class: "btn sm green", href: "https://wa.me/?text=" + encodeURIComponent(txt), target: "_blank", rel: "noopener" }, ic("wa"), "Abrir no WhatsApp")));
 return card;
}
