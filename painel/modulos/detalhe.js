"use strict";
/* ---------- detalhe (painel lateral) ---------- */
function gaveta(titulo, ...corpo) {
 const anterior = document.activeElement;
 const fechar = () => { o.remove(); document.removeEventListener("keydown", esc); if (anterior && anterior.isConnected) anterior.focus(); };
 const esc = (e) => { if (e.key === "Escape") fechar(); };
 const o = h("div", { class: "ovl", onclick: (e) => { if (e.target === o) fechar(); } },
  h("div", { class: "drw", role: "dialog", "aria-modal": "true", "aria-label": titulo }, h("div", { class: "drw-h" }, h("h2", { text: titulo }), h("button", { class: "ico-btn", type: "button", "aria-label": "Fechar", onclick: fechar }, ic("x"))), corpo));
 document.body.append(o); document.addEventListener("keydown", esc);
 const botaoFechar = o.querySelector(".drw-h button"); if (botaoFechar) botaoFechar.focus();
 return o;
}
const kv = (pares) => h("dl", { class: "kv" }, pares.filter((p) => p[1] != null && p[1] !== "").map(([k, v]) => [h("dt", { text: k }), h("dd", null, v instanceof Node ? v : String(fmtPorRotulo(k, String(v))))]));
/* escolher serviços da lista única (servicos.js); valor = "A, B, C" */
function seletorServicos(inicial) {
 let lista = (window.FJ_LISTA ? window.FJ_LISTA(inicial) : String(inicial || "").split(/\s*,\s*/).filter(Boolean));
 const chips = h("div", { class: "chips", style: "margin:0 0 8px" }), sel = h("select", { class: "inp sel" }), outro = h("input", { class: "inp", placeholder: "Outro serviço (escreva)" });
 const desenha = () => { chips.innerHTML = ""; if (!lista.length) chips.append(h("small", { text: "Nenhum serviço escolhido." }));
  lista.forEach((nm) => chips.append(h("button", { class: "chip on", type: "button", title: "Tirar", onclick: () => { lista = lista.filter((x) => x !== nm); desenha(); } }, nm + " ×")));
  sel.innerHTML = ""; sel.append(h("option", { value: "", text: lista.length ? "Adicionar outro serviço…" : "Escolher serviço…" }));
  (window.FJ_SERVICOS || []).filter((g) => g.cat !== "outro").forEach((g) => sel.append(h("optgroup", { label: g.seg }, g.itens.filter((nm) => !lista.includes(nm)).map((nm) => h("option", { value: nm, text: nm }))))); };
 sel.onchange = () => { if (sel.value && !lista.includes(sel.value)) lista.push(sel.value); desenha(); };
 const add = h("button", { class: "btn sm sec", type: "button", onclick: () => { const t = outro.value.trim(); if (t && !lista.includes(t)) lista.push(t); outro.value = ""; desenha(); } }, "Adicionar");
 desenha();
 const el = h("div", { class: "fld" }, h("label", { text: "Serviços que faz (lista da Facilita)" }), chips, sel, h("div", { style: "display:flex;gap:8px;margin-top:8px" }, outro, add),
  h("small", { text: "O pedido do cliente só é encaminhado para quem tem o serviço marcado aqui." }));
 return { el, get value() { return lista.join(", "); } };
}
async function detLead(id) {
 const L = await q(sb.from("leads").select("*").eq("id", id).maybeSingle()).catch(erro); if (!L) return toast("Contato não encontrado.");
 const pf = admin() ? await q(sb.from("prestador_perfil").select("*").eq("lead_id", id).maybeSingle()).catch(() => null) : null;
 const falta = admin() && CADASTRADOS.includes(L.status) ? await q(sb.rpc("falta_no_cadastro", { lid: id })).catch(() => null) : null;
 const tel = soDig(L.tel);
 const indicados = admin() ? await q(sb.from("mensagens").select("situacao,criado,envio:bruto->>envio_id").eq("lead_id", id).eq("modelo", "fj_pedido_prestador").eq("direcao", "enviada").order("criado", { ascending: false }).limit(50)).catch(() => []) : [];
 const pedInd = indicados.length ? await q(sb.from("envios").select("id,dados,etapa").in("id", [...new Set(indicados.map((m) => Number(m.envio)).filter(Boolean))])).catch(() => []) : [];
 const PI = Object.fromEntries(pedInd.map((e) => [String(e.id), e]));
 // Uma linha por pedido: vale a última tentativa que saiu; se todas falharam, a última falha.
 const naoSaiu = (m) => ["failed", "falhou"].includes(m.situacao), porPedido = new Map();
 indicados.forEach((m, i) => { const k = m.envio || "sem-" + i, a = porPedido.get(k); if (!a) porPedido.set(k, { ...m, tent: 1 }); else porPedido.set(k, { ...(naoSaiu(a) && !naoSaiu(m) ? m : a), tent: a.tent + 1 }); });
 const pedidosInd = [...porPedido.values()];
 const cardIndicados = pedidosInd.length ? h("div", { class: "card" }, h("h3", { text: "Pedidos indicados (" + pedidosInd.length + ")" }),
  h("div", { class: "rows" }, pedidosInd.map((m) => { const e = PI[m.envio] || { dados: {} }; const d = e.dados || {};
   return h("button", { class: "row", type: "button", onclick: () => { document.querySelectorAll(".ovl").forEach((o) => o.remove()); detEnvio(Number(m.envio)); } },
    h("span", { class: "rt" }, h("b", { text: (d["Serviço"] || "Pedido") + " · " + fmtNome(d.Bairro || "") }), h("small", { text: "Cliente " + fmtNome(d.Nome || "") + " · " + (naoSaiu(m) ? "última tentativa " : "enviado ") + DT(m.criado) + (m.tent > 1 ? " · " + m.tent + " tentativas" : "") })),
    sitMsg(m.situacao), e.etapa ? etPill(e.etapa) : null); }))) : null;
 gaveta(fmtNome(L.nome) || id,
  h("div", { class: "chips" }, stPill(L.status), L.categoria ? pill(L.categoria, "cinza") : null),
  L.status === "lixeira" ? h("div", { class: "al alto", style: "margin:8px 0" }, ic("trash"), "Na lixeira: " + motivoLixeira(L) + (L.apagado_em ? " (desde " + DT(L.apagado_em) + ")" : "")) : null,
  L.situacao_cadastral || L.vinculo ? (() => { const [ok, pq] = elegivel(L); return h("div", { class: "card", style: "padding:12px 14px" },
   kv([["Vínculo", L.vinculo ? VINC[L.vinculo] + (L.vinculo === "cortesia" && L.cortesia_ate ? " até " + DIA(L.cortesia_ate) : "") : "Não definido"], ["Cadastro", CAD[L.situacao_cadastral] || "—"], ["Operação", OPER[L.situacao_operacional] || "—"], ["Site", PUB[L.publicacao] || "—"]]),
   h("div", { class: "al " + (ok ? "ok" : "medio"), style: "margin-top:8px" }, ic(ok ? "check" : "alert"), (ok ? "Pode receber pedidos" : "Não recebe pedidos") + " (" + pq + ")")); })() : null,
  kv([["WhatsApp", L.tel], ["E-mail", L.email], ["Serviço", L.sub], ["Bairro", L.bairro], ["Tipo", L.tipo], ["Anotação", L.anotacao], ["Última mudança", DT(L.atualizado)], ["Cadastrado em", DT(L.criado)]]),
  cardIndicados,
  pf ? h("div", { class: "card" }, h("h3", { text: "Perfil no site" }), kv([["Nome de exibição", pf.nome_exibicao], ["Serviços", pf.servicos], ["Bairros", pf.bairros], ["Dias", pf.dias], ["Horários", pf.horarios], ["Faixa de preço", pf.faixa_preco], ["Sobre", pf.sobre], ["Revisado", pf.revisado ? "Sim" : "Não"]]),
   pf.foto_url ? h("p", { class: "msg", text: "Foto de perfil e " + ((pf.fotos || []).length) + " fotos de serviço enviadas." }) : null) : null,
  falta && falta.length ? h("div", { class: "al medio" }, ic("alert"), "Falta para publicar: " + falta.join(", ")) : null,
  h("div", { class: "chips" }, admin() && tel ? h("button", { class: "btn sm green", type: "button", onclick: () => conversa({ tel: tel.replace(/^55(?=\d{10,11}$)/, "").slice(-11), lead_id: L.id }, L.nome) }, ic("wa"), "Conversa do robô") : null,
   tel ? h("a", { class: "btn sm sec", href: "https://wa.me/55" + tel, target: "_blank", rel: "noopener" }, ic("ext"), "Abrir no meu WhatsApp") : null,
   admin() && !ATIVOS.includes(L.status) ? h("button", { class: "btn sm", type: "button", onclick: () => confirmarPix(L) }, ic("dollar"), "Confirmar pagamento por Pix") : null,
   admin() ? h("button", { class: "btn sm sec", type: "button", onclick: () => editLead(L, pf) }, ic("edit"), "Editar cadastro") : null,
   admin() && L.status !== "lixeira" ? h("button", { class: "btn sm red", type: "button", onclick: () => paraLixeira(L) }, ic("trash"), "Excluir") : null,
   admin() && L.status === "lixeira" ? h("button", { class: "btn sm green", type: "button", onclick: () => restaurar(L) }, ic("refresh"), "Restaurar") : null));
}
async function paraLixeira(L) {
 const mot = prompt("Mandar " + (L.nome || "este contato") + " para a lixeira? Ele sai das listas e dos envios (dá para restaurar em Lixeira).\n\nMotivo:", "");
 if (mot === null) return;
 const anot = (L.anotacao ? L.anotacao + " | " : "") + "Excluído no painel em " + new Date().toLocaleDateString("pt-BR") + (mot.trim() ? ": " + mot.trim() : "");
 try { if (!L.id) { L.id = await q(sb.rpc("marcar_tipo_contato", { p_tel: soDig(L.tel).slice(-11), p_tipo: "cliente", p_nome: L.nome || null })); L.status = "respondeu"; }
  await q(sb.from("leads").update({ status_antes: L.status, status: "lixeira", apagado_em: new Date().toISOString(), anotacao: anot.slice(-2000) }).eq("id", L.id));
  toast("Foi para a lixeira."); document.querySelectorAll(".ovl").forEach((x) => x.remove()); reabrir(); } catch (e) { erro(e); }
}
async function restaurar(L) {
 const volta = L.status_antes && L.status_antes !== "lixeira" && L.status_antes !== "sem-whatsapp" ? L.status_antes : "novo";
 if (!confirm("Restaurar " + (L.nome || "este contato") + "? Ele volta como “" + (STATUS[volta] || volta) + "”.")) return;
 try { await q(sb.from("leads").update({ status: volta, apagado_em: null }).eq("id", L.id));
  toast("Restaurado."); document.querySelectorAll(".ovl").forEach((x) => x.remove()); reabrir(); } catch (e) { erro(e); }
}
/* Editar o cadastro no próprio painel */
function editLead(L, pf) {
 const campo = (rot, val, tipo) => { const i = tipo === "area" ? h("textarea", { class: "inp", rows: 3 }) : h("input", { class: "inp", type: tipo || "text" }); i.value = val == null ? "" : String(val); return [i, h("div", { class: "fld" }, h("label", { text: rot }), i)]; };
 const [nome, fNome] = campo("Nome", L.nome), [tel, fTel] = campo("WhatsApp", L.tel, "tel"), [email, fEmail] = campo("E-mail", L.email, "email");
 const [sub, fSub] = campo("Serviço", L.sub), [cat, fCat] = campo("Categoria", L.categoria), [bairro, fBairro] = campo("Bairro", L.bairro);
 const [anot, fAnot] = campo("Anotação", L.anotacao, "area");
 const sit = h("select", { class: "sel" }, Object.entries(STATUS).filter(([k]) => k === L.status || !ST_ANTIGOS.includes(k)).map(([k, t]) => h("option", { value: k, text: t, selected: k === L.status })));
 if (!STATUS[L.status]) sit.prepend(h("option", { value: L.status || "", text: L.status || "—", selected: true }));
 const selDe = (mapa, val, vazio) => h("select", { class: "sel" }, h("option", { value: "", text: vazio, selected: !val }), Object.entries(mapa).map(([k, t]) => h("option", { value: k, text: t, selected: k === val })));
 const vinc = selDe(VINC, L.vinculo, "Não definido"), cad = selDe(CAD, L.situacao_cadastral, "—"), oper = selDe(OPER, L.situacao_operacional, "—"), pub = selDe(PUB, L.publicacao, "—");
 const cort = h("input", { class: "inp", type: "date", value: L.cortesia_ate || "" });
 const fl = (t, el) => h("div", { class: "fld" }, h("label", { text: t }), el);
 const fVinc = fl("Vínculo comercial", vinc), fCort = fl("Cortesia válida até", cort), fCad = fl("Situação cadastral", cad), fOper = fl("Situação operacional", oper), fPub = fl("Publicação no site", pub);
 const mostraCort = () => { fCort.style.display = vinc.value === "cortesia" ? "" : "none"; }; vinc.onchange = mostraCort; mostraCort();
 const P = pf || {};
 const [pNome, fpNome] = campo("Nome de exibição no site", P.nome_exibicao), [pBai, fpBai] = campo("Bairros que atende", P.bairros);
 const pServ = seletorServicos(P.servicos || (L.ficha && L.ficha.servicos) || ""), fpServ = pServ.el;
 const [pDias, fpDias] = campo("Dias", P.dias), [pHor, fpHor] = campo("Horários", P.horarios), [pPreco, fpPreco] = campo("Faixa de preço", P.faixa_preco), [pSobre, fpSobre] = campo("Sobre o trabalho", P.sobre, "area");
 /* fotos: sobem na hora para o armazenamento; só entram no perfil ao salvar */
 const URLF = (k) => k ? (/^https?:/.test(k) ? k : sb.storage.from("fotos-prestadores").getPublicUrl(k).data.publicUrl) : "";
 let fotoPerfil = P.foto_url || "", fotos = Array.isArray(P.fotos) ? [...P.fotos] : [];
 const fMsg = h("div", { class: "msg" });
 async function sobe(arq, tipo) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(arq); });
  const m = 1600, esc = Math.min(1, m / Math.max(img.width, img.height)), cv = document.createElement("canvas");
  cv.width = Math.round(img.width * esc); cv.height = Math.round(img.height * esc); cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
  const blob = await new Promise((ok) => cv.toBlob(ok, "image/jpeg", 0.85));
  const k = L.id + "/" + tipo + "-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7) + ".jpg";
  const { error } = await sb.storage.from("fotos-prestadores").upload(k, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw error; return k;
 }
 const caixaPerfil = h("div"), caixaServ = h("div", { style: "display:grid;grid-template-columns:repeat(3,1fr);gap:8px" });
 const mini = (k, onTira) => h("div", { style: "position:relative" }, h("img", { src: URLF(k), alt: "", style: "width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;border:1px solid var(--line)" }),
  h("button", { type: "button", class: "btn sm red", style: "position:absolute;top:4px;right:4px;padding:3px 8px;font-size:12px", onclick: onTira, text: "Tirar" }));
 const desenha = () => {
  caixaPerfil.replaceChildren(fotoPerfil ? h("div", { style: "width:120px" }, mini(fotoPerfil, () => { fotoPerfil = ""; desenha(); })) : h("p", { class: "msg", text: "Sem foto de perfil." }));
  caixaServ.replaceChildren(...(fotos.length ? fotos.map((k, i) => mini(k, () => { fotos.splice(i, 1); desenha(); })) : [h("p", { class: "msg", style: "grid-column:1/-1", text: "Nenhuma foto de serviço." })]));
 };
 const escolhe = (multi, tipo) => { const inp = h("input", { type: "file", accept: "image/*", style: "display:none" }); if (multi) inp.multiple = true;
  inp.onchange = async () => { const arqs = [...inp.files]; if (!arqs.length) return; fMsg.className = "msg"; fMsg.textContent = "Enviando " + arqs.length + " foto(s)…";
   try { for (const a of arqs) { const k = await sobe(a, tipo); if (tipo === "perfil") fotoPerfil = k; else fotos.push(k); desenha(); } fMsg.textContent = "Foto(s) enviada(s). Toque em Salvar alterações para guardar no perfil."; }
   catch (er) { fMsg.className = "msg err"; fMsg.textContent = "Não consegui enviar: " + (er.message || er); } inp.value = ""; };
  return inp; };
 const inPerfil = escolhe(false, "perfil"), inServ = escolhe(true, "servico");
 desenha();
 /* fotos que o prestador mandou pelo WhatsApp (salvas sozinhas a cada 5 min) */
 const caixaWa = h("div", { class: "fld" });
 q(sb.from("fotos_whatsapp").select("caminho,criado").eq("lead_id", L.id).not("caminho", "is", null).order("criado", { ascending: false }).limit(40)).then((ws) => {
  if (!ws.length) return;
  caixaWa.append(h("label", { text: "Recebidas pelo WhatsApp (" + ws.length + ")" }),
   h("p", { class: "msg", style: "margin:0 0 6px", text: "Toque em Perfil ou Serviço para usar a foto. Depois, Salvar alterações." }),
   h("div", { style: "display:grid;grid-template-columns:repeat(3,1fr);gap:8px" }, ws.map((w) => h("div", null,
    h("a", { href: URLF(w.caminho), target: "_blank", rel: "noopener" }, h("img", { src: URLF(w.caminho), alt: "", loading: "lazy", style: "width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;border:1px solid var(--line)" })),
    h("div", { style: "display:flex;gap:4px;margin-top:4px" },
     h("button", { type: "button", class: "btn sm sec", style: "flex:1;padding:3px 4px;font-size:12px", text: "Perfil", onclick: () => { fotoPerfil = w.caminho; desenha(); fMsg.className = "msg"; fMsg.textContent = "Foto de perfil escolhida. Toque em Salvar alterações."; } }),
     h("button", { type: "button", class: "btn sm sec", style: "flex:1;padding:3px 4px;font-size:12px", text: "+ Serviço", onclick: () => { if (fotos.includes(w.caminho)) return; fotos.push(w.caminho); desenha(); fMsg.className = "msg"; fMsg.textContent = "Foto adicionada. Toque em Salvar alterações."; } }))))));
 }).catch(() => {});
 const igUser = h("input", { class: "inp", placeholder: "@perfil", value: P.instagram ? "@" + P.instagram : "" });
 const igp = Array.isArray(P.instagram_posts) ? P.instagram_posts : [];
 const [ig1, ig2, ig3] = [0, 1, 2].map((i) => h("input", { class: "inp", type: "url", inputmode: "url", placeholder: "https://www.instagram.com/p/…", value: igp[i] || "" }));
 const blocoIg = h("div", null, h("h3", { text: "Instagram", style: "margin:16px 0 8px" }),
  h("p", { class: "msg", style: "margin:0 0 8px", text: "Cole o @ e o link de até 3 publicações (no Instagram: ••• na publicação > Copiar link). Elas aparecem na ficha do prestador no site." }),
  h("div", { class: "fld" }, h("label", { text: "Perfil" }), igUser), h("div", { class: "fld" }, h("label", { text: "Publicações" }), ig1, ig2, ig3));
 const blocoFotos = h("div", null, h("h3", { text: "Fotos", style: "margin:16px 0 8px" }),
  h("div", { class: "fld" }, h("label", { text: "Foto de perfil" }), caixaPerfil, h("div", null, h("button", { class: "btn sm sec", type: "button", style: "margin-top:8px", onclick: () => inPerfil.click() }, ic("dl"), "Escolher foto de perfil")), inPerfil),
  h("div", { class: "fld" }, h("label", { text: "Fotos de serviço (opcional)" }), caixaServ, h("div", null, h("button", { class: "btn sm sec", type: "button", style: "margin-top:8px", onclick: () => inServ.click() }, ic("dl"), "Adicionar fotos de serviço")), inServ), caixaWa, fMsg);
 const msg = h("div", { class: "msg" }), ok = h("button", { class: "btn full", type: "submit" }, ic("check"), "Salvar alterações");
 const grade = (...x) => h("div", { class: "grid2 ed-g", style: "display:grid;grid-template-columns:1fr 1fr;gap:0 14px" }, ...x);
 const form = h("form", null,
  h("h3", { text: "Dados do contato", style: "margin:0 0 8px" }), grade(fNome, fTel, fEmail, fBairro, fSub, fCat),
  h("div", { class: "fld" }, h("label", { text: "Situação" }), sit), fAnot,
  h("h3", { text: "Classificação", style: "margin:16px 0 8px" }), grade(fVinc, fCort, fCad, fOper), fPub,
  h("h3", { text: "Perfil no site", style: "margin:16px 0 8px" }), grade(fpNome, fpBai, fpDias, fpHor, fpPreco), fpServ, fpSobre, blocoFotos, blocoIg,
  h("div", { style: "height:14px" }), ok, msg);
 const o = gaveta("Editar: " + (L.nome || ""), form);
 form.onsubmit = async (e) => { e.preventDefault();
  const up = { nome: nome.value.trim(), tel: soDig(tel.value) || null, email: email.value.trim().toLowerCase() || null, sub: sub.value.trim(), categoria: cat.value.trim(), bairro: bairro.value.trim(), anotacao: anot.value.trim() };
  if (sit.value && sit.value !== L.status) up.status = sit.value;
  if ("situacao_cadastral" in L || "vinculo" in L) {
   Object.assign(up, { vinculo: vinc.value || null, situacao_cadastral: cad.value || null, situacao_operacional: oper.value || null, publicacao: pub.value || null, cortesia_ate: vinc.value === "cortesia" ? (cort.value || null) : null });
   if (vinc.value === "cortesia" && !cort.value) { msg.className = "msg err"; msg.textContent = "Informe até quando vale a cortesia."; return; }
  }
  if (!up.nome) { msg.className = "msg err"; msg.textContent = "O nome não pode ficar vazio."; return; }
  const posts = [ig1, ig2, ig3].map((i) => i.value.trim().split("?")[0]).filter(Boolean);
  if (posts.some((u) => !/^https:\/\/(www\.)?instagram\.com\/(p|reel)\/[A-Za-z0-9_-]+\/?$/.test(u))) { msg.className = "msg err"; msg.textContent = "Os links do Instagram precisam ser de publicação, assim: https://www.instagram.com/p/XXXX/"; return; }
  const per = { instagram: igUser.value.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/[/?].*$/, ""), instagram_posts: posts, nome_exibicao: pNome.value.trim(), servicos: pServ.value.trim(), bairros: pBai.value.trim(), dias: pDias.value.trim(), horarios: pHor.value.trim(), faixa_preco: pPreco.value.trim(), sobre: pSobre.value.trim() };
  per.foto_url = fotoPerfil; per.fotos = fotos;
  const temPerfil = pf || Object.values(per).some((v) => Array.isArray(v) ? v.length : Boolean(v));
  ok.disabled = true; msg.className = "msg"; msg.textContent = "Salvando…";
  try {
   await q(sb.from("leads").update(up).eq("id", L.id));
   if (temPerfil) await q(sb.from("prestador_perfil").upsert({ lead_id: L.id, ...per, atualizado: new Date().toISOString() }, { onConflict: "lead_id" }));
   toast("Cadastro salvo."); o.remove(); document.querySelectorAll(".ovl").forEach((x) => x.remove()); detLead(L.id);
  } catch (er) { ok.disabled = false; msg.className = "msg err"; msg.textContent = er.message || String(er); }
 };
}
/* Pagamento recebido por Pix na chave CNPJ (enquanto o gateway não está liberado) */
function confirmarPix(L) {
 const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
 const valor = h("input", { class: "inp", inputmode: "decimal", value: "9,90" }), data = h("input", { class: "inp", type: "date", value: hoje, max: hoje });
 const msg = h("div", { class: "msg" }), ok = h("button", { class: "btn full green", type: "submit" }, ic("check"), "Confirmar pagamento");
 const form = h("form", null, h("p", { class: "msg", text: "Confira o Pix no extrato do banco antes de confirmar. Ao confirmar, " + (L.nome || "o prestador") + " vira pagante: recebe o e-mail de boas-vindas, o perfil é criado e o acesso ao portal é liberado." }),
  h("div", { class: "fld" }, h("label", { text: "Valor recebido (R$)" }), valor), h("div", { class: "fld" }, h("label", { text: "Data do Pix" }), data), ok, msg);
 const o = gaveta("Pagamento por Pix: " + (L.nome || ""), form);
 form.onsubmit = async (e) => { e.preventDefault();
  const v = Number(String(valor.value).replace(/\./g, "").replace(",", "."));
  if (!(v > 0 && v < 10000)) { msg.className = "msg err"; msg.textContent = "Confira o valor."; return; }
  if (!confirm("Confirmar Pix de " + BRL(v) + " de " + (L.nome || "") + "?")) return;
  ok.disabled = true; msg.className = "msg"; msg.textContent = "Salvando…";
  try {
   await q(sb.from("pagamentos").insert({ id: "pix:" + L.id + ":" + data.value + ":" + Math.round(v * 100), lead_id: L.id, nome: L.nome, email: L.email || null, valor: v, status: "pix_confirmado", metodo: "pix", pago_em: new Date(data.value + "T12:00:00-03:00").toISOString(), dados: { confirmado_por: EU.email, origem: "painel v2" } }));
   await q(sb.from("leads").update({ status: "assinou" }).eq("id", L.id));
   toast("Pagamento registrado. " + (L.nome || "") + " agora é pagante."); o.remove(); document.querySelectorAll(".ovl").forEach((x) => x.remove()); reabrir();
  } catch (er) { ok.disabled = false; msg.className = "msg err"; msg.textContent = /duplicate|23505/.test(er.message || "") ? "Esse pagamento já foi registrado." : er.message; }
 };
}
