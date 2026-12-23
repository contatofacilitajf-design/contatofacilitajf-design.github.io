"use strict";
/* ---------- 11. Equipe ---------- */
TELAS.equipe = async (c) => {
 const todos = await q(sb.from("perfis").select("id,nome,email,papel,criado").order("criado"));
 const acs = await q(sb.from("prestador_acesso").select("user_id,lead_id")).catch(() => []);
 const leadDe = Object.fromEntries(acs.map((a) => [a.user_id, a.lead_id]));
 const lids = [...new Set(acs.map((a) => a.lead_id))];
 const LD = lids.length ? Object.fromEntries((await q(sb.from("leads").select("id,nome,sub,status").in("id", lids))).map((l) => [l.id, l])) : {};
 const ehPrest = (p) => p.papel === "prestador" || !!leadDe[p.id];
 const ps = todos.filter((p) => !ehPrest(p)), prs = todos.filter(ehPrest);
 const PAP = { admin: "Administração", equipe: "Equipe (prospecção)", pendente: "Aguardando liberação", bloqueado: "Bloqueado" };
 cab(c, "Equipe e permissões", "Quem acessa o painel e o que cada um pode ver.");
 c.append(h("div", { class: "card" }, kv([["Administração", "Vê e altera todos os módulos."], ["Equipe (prospecção)", "Vê só Prospecção e WhatsApp, e só os contatos que estão com ela."], ["Aguardando liberação", "Criou conta, mas não vê nada até ser liberada."], ["Bloqueado", "Não entra mais no painel."]])));
 c.append(h("div", { class: "card" }, tabela([["Nome", (p) => p.nome || p.email || "—"], ["E-mail", (p) => p.email], ["Desde", (p) => DIA(p.criado)], ["Permissão", (p) => {
  if (p.id === EU.id) return pill(PAP[p.papel], "azul");
  const s = h("select", { class: "sel", "aria-label": "Permissão de " + (p.email || "") }, Object.entries(PAP).map(([k, t]) => h("option", { value: k, text: t, selected: k === p.papel })));
  s.onclick = (e) => e.stopPropagation();
  s.onchange = async () => { if (!confirm("Mudar a permissão de " + (p.email || p.nome) + " para “" + PAP[s.value] + "”?")) { s.value = p.papel; return; }
   try { await q(sb.from("perfis").update({ papel: s.value }).eq("id", p.id)); toast("Permissão atualizada."); p.papel = s.value; } catch (e) { s.value = p.papel; erro(e); } };
  return s; }], ["", (p) => p.id === EU.id ? null : h("button", { class: "btn sm red", type: "button", onclick: async (e) => { e.stopPropagation();
   if (!confirm("Excluir o acesso de " + (p.nome || p.email) + "? A pessoa não entra mais no painel. Dá para liberar de novo depois.")) return;
   try { await q(sb.from("perfis").update({ papel: "bloqueado" }).eq("id", p.id)); toast("Acesso excluído."); abrir("equipe"); } catch (er) { erro(er); } } }, ic("trash"), "Excluir")]], ps.filter((p) => p.papel !== "bloqueado"))));
 const bl = ps.filter((p) => p.papel === "bloqueado");
 if (bl.length) c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Acessos excluídos (" + bl.length + ")" })),
  tabela([["Nome", (p) => p.nome || p.email], ["E-mail", (p) => p.email], ["", (p) => h("button", { class: "btn sm sec", type: "button", onclick: async (e) => { e.stopPropagation();
   if (!confirm("Liberar de novo o acesso de " + (p.nome || p.email) + " como equipe?")) return;
   try { await q(sb.from("perfis").update({ papel: "equipe" }).eq("id", p.id)); toast("Acesso liberado."); abrir("equipe"); } catch (er) { erro(er); } } }, ic("refresh"), "Liberar")]], bl)));
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Prestadores com acesso (" + prs.length + ")" }), h("span", { class: "msg", text: "Entram na área do prestador (/portal), não no painel." })),
  prs.length ? tabela([["Nome", (p) => (LD[leadDe[p.id]] || {}).nome || p.nome || p.email], ["E-mail", (p) => p.email], ["Serviço", (p) => (LD[leadDe[p.id]] || {}).sub || "—"], ["Situação", (p) => leadDe[p.id] ? stPill((LD[leadDe[p.id]] || {}).status) : pill("Sem cadastro ligado", "amarelo")], ["Desde", (p) => DIA(p.criado)]], prs, (p) => leadDe[p.id] ? detLead(leadDe[p.id]) : null)
  : vazio("Nenhum prestador com acesso ainda.", "Quando um prestador criar a conta dele na área do prestador, ele aparece aqui.")));
};

/* ---------- Lixeira ---------- */
function motivoLixeira(l) {
 const a = String(l.anotacao || "");
 if (l.status_antes === "sem-whatsapp" || /sem WhatsApp|131026/i.test(a)) return "Número sem WhatsApp";
 if (/duplicado \(mesmo nome\)|mesmo whatsapp de/i.test(a)) return "Cadastro repetido";
 const m = a.match(/(?:Excluído no painel|Motivo da exclusão)[^|]*/i); if (m) return m[0].trim();
 if (l.status_antes === "numero-errado") return "Número errado";
 if (l.status_antes === "nao-contatar" || /SAIR|não quer receber/i.test(a)) return "Pediu para não receber mensagens";
 if (l.status_antes === "sem-interesse") return "Sem interesse";
 if (l.status_antes === "fora-do-perfil") return "Fora do perfil";
 return l.status_antes ? "Era: " + (STATUS[l.status_antes] || l.status_antes) : "Excluído (motivo não anotado)";
}
/* Grupos do filtro da Lixeira. A ordem importa: o primeiro que servir é o grupo do contato. */
const GRUPOS_LIXEIRA = [
 ["repetido", "Cadastro repetido", (l, a) => /duplicado \(mesmo nome\)|mesmo whatsapp de/i.test(a)],
 ["saiu", "Não quer mais contato", (l, a) => l.status_antes === "nao-contatar" || /pediu para (não receber|sair)|não quer receber/i.test(a)],
 ["semwhats", "Número sem WhatsApp", (l, a) => l.status_antes === "sem-whatsapp" || /sem WhatsApp|131026/i.test(a)],
 ["errado", "Número errado", (l) => l.status_antes === "numero-errado"],
 ["interesse", "Sem interesse", (l) => l.status_antes === "sem-interesse"],
 ["perfil", "Fora do perfil", (l) => l.status_antes === "fora-do-perfil"],
 ["outros", "Outros motivos", () => true]
];
const grupoLixeira = (l) => GRUPOS_LIXEIRA.find((g) => g[2](l, String(l.anotacao || "")))[0];
TELAS.lixeira = async (c) => {
 cab(c, "Lixeira", "Contatos excluídos. Nada é apagado de vez: toque em um contato para ver e restaurar. Quem não quer mais contato vem para cá sozinho.");
 const todos = [];
 for (let i = 0; ; i += 1000) { const p = await q(sb.from("leads").select("id,nome,tel,sub,status_antes,apagado_em,anotacao").eq("status", "lixeira").order("apagado_em", { ascending: false, nullsFirst: false }).order("id").range(i, i + 999)); todos.push(...p); if (p.length < 1000) break; }
 const cont = {}; todos.forEach((l) => { l.grupo = grupoLixeira(l); cont[l.grupo] = (cont[l.grupo] || 0) + 1; });
 const vl = lugar("lixeira") || {}, busca = h("input", { class: "inp", type: "search", placeholder: "Nome, telefone ou serviço", value: vl.t || "" }), lista = h("div");
 const sel = h("select", { class: "sel", "aria-label": "Filtrar por motivo" }, h("option", { value: "", text: "Todos os motivos (" + N(todos.length) + ")" }),
  GRUPOS_LIXEIRA.filter(([k]) => cont[k]).map(([k, t]) => h("option", { value: k, text: t + " (" + N(cont[k]) + ")", selected: k === vl.f })));
 c.append(h("div", { class: "card" }, h("div", { class: "filtros" }, busca, sel), h("div", { style: "height:12px" }), lista));
 const carregar = () => {
  const t = busca.value.trim(), f = sel.value, tx = t.toLowerCase(), d = soDig(t); LUGAR.lixeira = { t, f };
  const ls = todos.filter((l) => (!f || l.grupo === f) && (!t || (l.nome || "").toLowerCase().includes(tx) || (l.sub || "").toLowerCase().includes(tx) || (d && (l.tel || "").includes(d))));
  lista.replaceChildren(h("p", { class: "msg", text: N(ls.length) + (f || t ? " encontrados" : " na lixeira") + (ls.length > 200 ? " (mostrando 200)" : "") }),
   tabela([["Nome", (l) => l.nome], ["Motivo", (l) => pill(motivoLixeira(l), "vermelho")], ["Serviço", (l) => l.sub], ["Telefone", (l) => l.tel], ["Era", (l) => l.status_antes ? stPill(l.status_antes) : "—"], ["Excluído em", (l) => DT(l.apagado_em)]], ls.slice(0, 200), (l) => detLead(l.id)));
 };
 let tt; busca.oninput = () => { clearTimeout(tt); tt = setTimeout(carregar, 300); }; sel.onchange = carregar;
 carregar();
};

/* ---------- 12. Histórico ---------- */
TELAS.historico = async (c) => {
 const hs = await q(sb.from("historico").select("id,lead_id,status,por,quando").order("quando", { ascending: false }).limit(300));
 const ids = [...new Set(hs.map((x) => x.lead_id))]; const nomes = {};
 for (let i = 0; i < ids.length; i += 150) (await q(sb.from("leads").select("id,nome").in("id", ids.slice(i, i + 150)))).forEach((l) => nomes[l.id] = l.nome);
 const pf = Object.fromEntries((await q(sb.from("perfis").select("id,nome,email"))).map((p) => [p.id, p.nome || p.email]));
 const COLS = [["Quando", (x) => DT(x.quando)], ["Contato", (x) => nomes[x.lead_id] || "(cadastro de teste apagado)"], ["Mudou para", (x) => stPill(x.status)], ["Por", (x) => x.por ? (pf[x.por] || "usuário") : "sistema automático"]];
 cab(c, "Histórico e auditoria", "As últimas 300 mudanças de situação. Nada é apagado de vez: o que sai vai para a lixeira.", h("button", { class: "btn sm sec", type: "button", onclick: () => csv("historico", COLS, hs) }, ic("dl"), "Baixar CSV"));
 c.append(h("div", { class: "card" }, tabela(COLS, hs, (x) => nomes[x.lead_id] ? detLead(x.lead_id) : null)));
};

/* ---------- 13. Configurações ---------- */
TELAS.config = async (c) => {
 const cf = await q(sb.from("config").select("chave,valor").order("chave")); const C = Object.fromEntries(cf.map((x) => [x.chave, x.valor]));
 const TOG = [["robo_ligado", "Robô do WhatsApp", "Manda as primeiras mensagens de prospecção, dentro do horário e do limite do dia."], ["email_prosp_ligado", "E-mail de prospecção", "Manda e-mails para contatos que ainda não foram abordados."], ["email_seq_ligado", "Sequência de e-mails", "Acompanha cada prestador até o fim do cadastro."], ["aprovacao_auto", "Aprovação automática", "Fichas do site são aprovadas na hora e recebem o link de pagamento."], ["pedido_sem_prestador_avisa_cliente", "Avisar cliente sem prestador", "Manda aviso ao cliente quando nenhum prestador aceita o pedido."]];
 cab(c, "Configurações", "Liga e desliga as automações e guarda as integrações.");
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Automações" })), TOG.map(([k, t, d]) => {
  const inp = h("input", { type: "checkbox", checked: C[k] === "sim" });
  inp.onchange = async () => { const v = inp.checked ? "sim" : "nao"; if (!confirm((inp.checked ? "Ligar" : "Desligar") + " “" + t + "”?")) { inp.checked = !inp.checked; return; }
   try { await q(sb.from("config").upsert({ chave: k, valor: v }, { onConflict: "chave" })); toast(t + (inp.checked ? " ligado." : " desligado.")); } catch (e) { inp.checked = !inp.checked; erro(e); } };
  return h("div", { class: "tog" }, h("div", null, h("b", { text: t }), h("div", { class: "msg", style: "margin:2px 0 0", text: d })), h("label", { class: "sw" }, inp, h("span")));
 })));
 const mpIn = h("input", { type: "password", placeholder: "APP_USR-...", autocomplete: "off", style: "flex:1;min-width:0;padding:10px 12px;border:1px solid #d6dbe6;border-radius:10px;font:inherit" });
 const mpSt = h("div", { class: "msg", style: "margin:6px 0 0", text: "Conferindo…" });
 q(sb.rpc("segredo_definido", { p_chave: "mp_access_token" })).then((ok) => { mpSt.textContent = ok ? "Token salvo. Para trocar, cole o novo e salve." : "Nenhum token salvo ainda."; }).catch(() => { mpSt.textContent = ""; });
 const mpBt = h("button", { class: "btn", text: "Salvar" });
 mpBt.onclick = async () => { const v = (mpIn.value || "").trim();
  if (!/^APP_USR-[\w-]{20,}$/.test(v)) return toast("Cole o Access Token de produção inteiro (começa com APP_USR-).");
  try { await q(sb.rpc("salvar_segredo", { p_chave: "mp_access_token", p_valor: v })); mpIn.value = ""; mpSt.textContent = "Token salvo. Para trocar, cole o novo e salve."; toast("Token do Mercado Pago salvo."); } catch (e) { erro(e); } };
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Mercado Pago" })),
  h("div", { class: "msg", style: "margin:0 0 10px", text: "Cole aqui o Access Token de produção (Suas integrações → sua aplicação → Credenciais de produção). Ele fica guardado e não aparece mais na tela." }),
  h("div", { style: "display:flex;gap:8px" }, mpIn, mpBt), mpSt));
};
