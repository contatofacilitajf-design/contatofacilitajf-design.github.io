"use strict";
/* ---------- 10. Relatórios ---------- */
TELAS.analise = async (c) => {
 let periodo = FILTRO.analisePeriodo || 30;
 const carregar = async () => {
  c.replaceChildren(h("div", { class: "load", text: "Analisando os dados reais da prospecção…" }));
  try {
   const d = await q(sb.rpc("analise_prospeccao", { dias: periodo }));
   const m = d.mensagens || {}, f = d.funil || {}, t = d.taxas || {}, p = d.projecao || {}, serie = d.serie || [];
   const sel = h("select", { class: "sel", "aria-label": "Período da análise" },
    [[7,"Últimos 7 dias"],[30,"Últimos 30 dias"],[90,"Últimos 90 dias"],[365,"Últimos 12 meses"]].map(([v,l]) => h("option",{value:v,text:l,selected:Number(v)===Number(periodo)})));
   sel.onchange = () => { periodo = Number(sel.value); FILTRO.analisePeriodo=periodo; carregar(); };
   cab(c, "Análise de prospecção", "Funil, desempenho das abordagens e projeção com base nos resultados registrados.", sel,
    h("button",{class:"btn sm sec",type:"button",onclick:carregar},ic("refresh"),"Atualizar"));
   const card = (valor, rotulo, detalhe) => h("div",{class:"mk"},h("div",{class:"v",text:valor}),h("div",{class:"l",text:rotulo}),detalhe?h("div",{class:"msg",text:detalhe}):null);
   c.append(h("div",{class:"mini"},
    card(N(m.contatos_alcancados),"Contatos alcançados","Números únicos com envio aceito/entregue"),
    card(N(m.contatos_responderam),"Contatos que responderam","Números únicos com mensagem recebida"),
    card((t.resposta ?? 0).toLocaleString("pt-BR")+"%","Taxa de resposta","Respostas únicas ÷ contatos alcançados"),
    card((t.falha ?? 0).toLocaleString("pt-BR")+"%","Taxa de falha","Mensagens recusadas ou com erro")));
   c.append(h("div",{class:"grid2"},
    h("div",{class:"card"},h("div",{class:"card-h"},h("h3",{text:"Atividade no WhatsApp"})),
     kv([["Tentativas de envio",N(m.tentativas)],["Envios aceitos pela Meta",N(m.aceitas)],["Entregues ou lidos",N(m.entregues)],["Lidos",N(m.lidas)],["Falhas",N(m.falhas)],["Respostas recebidas",N(m.respostas)]])),
    h("div",{class:"card"},h("div",{class:"card-h"},h("h3",{text:"Funil atual de prestadores"})),
     kv([["Ainda novos",N(f.novos)],["Abordagem enviada",N(f.enviados_status)],["Responderam",N(f.responderam_status)],["Interessados",N(f.interessados)],["Cadastro/ficha",N(f.cadastros)],["Quase fechados",N(f.quase_fechados)],["Aprovados",N(f.aprovados)],["Assinantes",N(f.assinantes)],["Publicados no site",N(f.publicados)]]))));
   const temSerie = serie.some(x=>x.enviadas||x.entregues||x.falhas||x.respostas);
   c.append(h("div",{class:"card"},h("div",{class:"card-h"},h("h3",{text:"Evolução diária"})),
    temSerie?grafLinha([{n:"Entregues",cor:"#12B76A",v:serie.map(x=>Number(x.entregues||0))},{n:"Respostas",cor:"#1652F0",v:serie.map(x=>Number(x.respostas||0))},{n:"Falhas",cor:"#F04438",v:serie.map(x=>Number(x.falhas||0))}],serie.map(x=>x.dia.slice(8,10)+"/"+x.dia.slice(5,7))):vazio("Sem movimentação no período.")));
   const proj = p.por_100 == null ? "Ainda não há dados suficientes para estimar." : "Mantendo a taxa histórica atual, a cada 100 contatos alcançados, a estimativa é de "+N(p.por_100)+" respostas. Em 500 contatos alcançados, cerca de "+N(p.por_500)+" respostas.";
   c.append(h("div",{class:"grid2"},
    h("div",{class:"card"},h("div",{class:"card-h"},h("h3",{text:"O que esperar"})),
     h("p",{text:proj}),h("p",{class:"msg",text:"É uma projeção matemática baseada no período selecionado, não uma garantia. O resultado depende da qualidade dos contatos, entrega das mensagens e continuidade do atendimento."})),
    h("div",{class:"card"},h("div",{class:"card-h"},h("h3",{text:"Leitura da operação"})),
     h("p",{text:"A prioridade é aumentar a quantidade de contatos realmente alcançados, reduzir falhas e acompanhar quem respondeu até cadastro, aprovação e ativação."}),
     h("p",{class:"msg",text:"Os status do funil são a situação atual dos contatos; os indicadores de mensagens usam eventos registrados no período. Um mesmo contato pode ter mais de uma mensagem."}))));
  } catch(e) {
   c.replaceChildren(h("div",{class:"card empty"},h("b",{text:"Não foi possível carregar a análise."}),String(e.message||e)));
  }
 };
 await carregar();
};

TELAS.relatorios = async (c) => {
 const r = await q(sb.rpc("painel_resumo", { dias: DIAS })); const S = r.series || [];
 const sel = h("select", { class: "sel" }, [[7, "Últimos 7 dias"], [30, "Últimos 30 dias"], [90, "Últimos 90 dias"], [365, "Últimos 12 meses"]].map(([v, t]) => h("option", { value: v, text: t, selected: v === DIAS })));
 sel.onchange = () => { DIAS = Number(sel.value); abrir("relatorios"); };
 const COLS = [["Dia", (d) => d.dia.split("-").reverse().join("/")], ["Pedidos", (d) => d.pedidos, "n"], ["Cadastros", (d) => d.cadastros, "n"], ["Mensagens recebidas", (d) => d.msg_recebidas, "n"], ["Mensagens enviadas", (d) => d.msg_enviadas, "n"], ["Receita", (d) => BRL(d.receita), "n"]];
 cab(c, "Relatórios", "Movimento diário da operação. Os dados vêm direto do banco.", sel, h("button", { class: "btn sm sec", type: "button", onclick: () => csv("relatorio-facilita-" + DIAS + "-dias", COLS, S) }, ic("dl"), "Baixar CSV"));
 const tot = (k) => S.reduce((a, d) => a + Number(d[k] || 0), 0);
 c.append(h("div", { class: "mini" }, [["Pedidos", tot("pedidos")], ["Cadastros de prestador", tot("cadastros")], ["Mensagens recebidas", tot("msg_recebidas")], ["Mensagens enviadas", tot("msg_enviadas")]].map(([l, v]) => h("div", { class: "mk" }, h("div", { class: "v", text: N(v) }), h("div", { class: "l", text: l }))),
  h("div", { class: "mk" }, h("div", { class: "v", text: BRL(tot("receita")) }), h("div", { class: "l", text: "Receita" }))));
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("chart"), "WhatsApp: enviadas e recebidas")), S.some((d) => d.msg_enviadas || d.msg_recebidas) ? grafLinha([{ n: "Enviadas", cor: "#1652F0", v: S.map((d) => d.msg_enviadas) }, { n: "Recebidas", cor: "#12B76A", v: S.map((d) => d.msg_recebidas) }], S.map((d) => d.dia.slice(8, 10) + "/" + d.dia.slice(5, 7))) : vazio("Sem mensagens no período.")));
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Dia a dia" })), tabela(COLS, S.slice().reverse())));
};
