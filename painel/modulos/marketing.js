"use strict";
/* ---------- 8. Marketing e site ---------- */
/* ---------- Instagram (@facilitajf) ---------- */
TELAS.instagram = async (c) => {
 cab(c, "Instagram", "Perfil @facilitajf, agendamento de posts e publicações dos prestadores.");
 const { data: { session } } = await sb.auth.getSession();
 let I = null; try { const r = await fetch("https://xykztgmsdsztlljkruqx.supabase.co/functions/v1/instagram-painel", { method: "POST", headers: { Authorization: "Bearer " + session.access_token } }); I = await r.json(); } catch (e) { I = { ok: false, erro: String(e) }; }
 const pf = (I && I.perfil) || {};
 if (I && I.ok && !pf.erro) c.append(h("div", { class: "card", style: "display:flex;gap:14px;align-items:center;flex-wrap:wrap" },
  pf.profile_picture_url ? h("img", { src: pf.profile_picture_url, alt: "", style: "width:64px;height:64px;border-radius:50%;object-fit:cover" }) : null,
  h("div", { style: "flex:1;min-width:180px" }, h("b", { text: "@" + (pf.username || "facilitajf") }), h("div", { class: "chips", style: "margin-top:6px" }, pill(N(pf.followers_count || 0) + " seguidores", "azul"), pill(N(pf.follows_count || 0) + " seguindo", "cinza"), pill(N(pf.media_count || 0) + " posts", "cinza"))),
  h("a", { class: "btn sm sec", href: "https://www.instagram.com/" + (pf.username || "facilitajf") + "/", target: "_blank", rel: "noopener" }, ic("ext"), "Abrir no Instagram")));
 else c.append(h("div", { class: "al alto" }, ic("alert"), "Não consegui ler o Instagram agora: " + ((I && (I.erro || (pf && pf.erro))) || "erro")));
 const pode = (I && I.pode) || {};
 if (!pode.numeros || !pode.comentarios || !pode.direct) c.append(h("div", { class: "al medio", style: "margin:12px 0" }, ic("alert"), h("span", null,
  "Ainda falta liberar na Meta: " + [!pode.numeros && "números de alcance", !pode.comentarios && "comentários", !pode.direct && "Direct e respostas automáticas"].filter(Boolean).join(", ") + ". Isso pede uma chave nova com mais permissões (vamos fazer juntas no navegador).")));
 /* agendar post */
 const arqs = h("input", { type: "file", accept: "image/jpeg,image/png", multiple: true, class: "inp" });
 const leg = h("textarea", { class: "inp", rows: 5, placeholder: "Legenda do post (com hashtags, se quiser)" });
 const agora = new Date(Date.now() + 15 * 6e4 - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
 const quando = h("input", { class: "inp", type: "datetime-local", value: agora });
 const tema = h("input", { class: "inp", placeholder: "Tema (só para você se organizar). Ex.: diaristas, clientes, dica" });
 const msg = h("div", { class: "msg" });
 const prev = h("div", { class: "chips" }); arqs.onchange = () => { prev.innerHTML = ""; [...arqs.files].slice(0, 10).forEach((f) => prev.append(h("img", { src: URL.createObjectURL(f), alt: "", style: "width:64px;height:64px;object-fit:cover;border-radius:8px" }))); };
 const salvar = h("button", { class: "btn green", type: "button" }, ic("send"), "Agendar post");
 salvar.onclick = async () => {
  const fs = [...arqs.files].slice(0, 10);
  if (!fs.length) { msg.className = "msg err"; msg.textContent = "Escolha pelo menos uma imagem (JPG ou PNG)."; return; }
  if (!leg.value.trim()) { msg.className = "msg err"; msg.textContent = "Escreva a legenda."; return; }
  if (!quando.value) { msg.className = "msg err"; msg.textContent = "Escolha dia e hora."; return; }
  salvar.disabled = true; msg.className = "msg"; msg.textContent = "Enviando as imagens…";
  try {
   const urls = [];
   for (const f of fs) { const nome = "painel/" + Date.now() + "-" + Math.random().toString(36).slice(2, 7) + (f.type === "image/png" ? ".png" : ".jpg");
    const { error } = await sb.storage.from("posts").upload(nome, f, { contentType: f.type, upsert: false }); if (error) throw error;
    urls.push(sb.storage.from("posts").getPublicUrl(nome).data.publicUrl); }
   await q(sb.from("posts").insert({ publicar_em: new Date(quando.value).toISOString(), legenda: leg.value.trim(), tema: tema.value.trim() || null, imagem_url: urls[0], imagens: urls.length > 1 ? urls : null, formato: urls.length > 1 ? "carrossel" : "post", status: "aprovado", publico: "geral" }));
   toast("Post agendado. Ele sai sozinho no horário."); abrir("instagram");
  } catch (e) { msg.className = "msg err"; msg.textContent = e.message || String(e); } finally { salvar.disabled = false; } };
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Agendar post" })),
  h("label", { class: "fld" }, h("span", { text: "Imagens (1 a 10; mais de uma vira carrossel). Formato quadrado ou retrato fica melhor." }), arqs), prev,
  h("label", { class: "fld" }, h("span", { text: "Legenda" }), leg), h("label", { class: "fld" }, h("span", { text: "Publicar em" }), quando), h("label", { class: "fld" }, h("span", { text: "Tema" }), tema), salvar, msg));
 /* fila */
 const fila = await q(sb.from("posts").select("id,publicar_em,tema,legenda,status,imagem_url,erro").in("status", ["aprovado", "publicando", "erro"]).order("publicar_em")).catch(() => []);
 const ST = { aprovado: ["Agendado", "azul"], publicando: ["Publicando", "amarelo"], erro: ["Erro", "vermelho"] };
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Próximas publicações (" + fila.length + ")" })),
  fila.length ? h("div", { class: "rows" }, fila.map((p) => h("div", { class: "row" },
   p.imagem_url ? h("img", { src: p.imagem_url, alt: "", style: "width:52px;height:52px;object-fit:cover;border-radius:8px" }) : h("span", { class: "ri" }, ic("mega")),
   h("span", { class: "rt" }, h("b", { text: DT(p.publicar_em) + (p.tema ? " · " + p.tema : "") }), h("small", { text: p.status === "erro" ? "Erro: " + String(p.erro || "").slice(0, 120) : String(p.legenda || "").slice(0, 90) })),
   pill(...(ST[p.status] || [p.status, "cinza"])),
   admin() && p.status !== "publicando" ? h("button", { class: "btn sm sec", type: "button", onclick: async () => { if (!confirm("Cancelar esta publicação? Ela não será postada.")) return; try { await q(sb.from("posts").update({ status: "cancelado" }).eq("id", p.id)); toast("Publicação cancelada."); abrir("instagram"); } catch (e) { erro(e); } } }, "Cancelar") : null)))
   : vazio("Nada agendado.", "Agende um post acima e ele sai sozinho no horário.")));
 /* últimos posts */
 const posts = (I && I.posts) || [];
 if (posts.length) c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Últimos posts" })),
  h("div", { style: "display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px" }, posts.map((m) => h("a", { href: m.permalink, target: "_blank", rel: "noopener", style: "display:block;text-decoration:none;color:inherit" },
   h("img", { src: m.thumbnail_url || m.media_url, alt: "", loading: "lazy", style: "width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px" }),
   h("small", { text: N(m.like_count || 0) + " curtidas · " + N(m.comments_count || 0) + " coment. · " + DIA(m.timestamp) }))))));
 /* posts dos prestadores */
 const pp = await q(sb.from("prestador_perfil").select("lead_id,nome_exibicao,instagram,instagram_posts").not("instagram", "is", null)).catch(() => []);
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Instagram dos prestadores (" + pp.length + ")" })),
  pp.length ? h("div", { class: "rows" }, pp.map((x) => h("button", { class: "row", type: "button", onclick: () => detLead(x.lead_id) }, h("span", { class: "ri" }, ic("user")),
   h("span", { class: "rt" }, h("b", { text: fmtNome(x.nome_exibicao) || x.lead_id }), h("small", { text: "@" + x.instagram + " · " + ((x.instagram_posts || []).length) + " publicação(ões) no perfil do site" })))))
   : vazio("Nenhum prestador com Instagram ainda.", "Abra o cadastro do prestador, toque em Editar e preencha o @ e os links das publicações.")));
 /* respostas automáticas (combinado com a Jessica) */
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Respostas automáticas" })),
  h("p", { class: "msg", style: "margin:0 0 8px", text: pode.direct && pode.comentarios ? "Ligadas." : "Ficam prontas assim que a chave nova for colada. O que vai acontecer:" }),
  kv([["Quem quer serviço", "Recebe o link facilitajf.com.br/pedir"], ["Profissional", "Recebe o link de cadastro facilitajf.com.br/seja-prestador"], ["Todo mundo", "Convite para continuar no WhatsApp oficial (32) 98806-2217"]])));
};
/* ---------- Criador de imagens com IA ---------- */
TELAS.criador = async (c) => {
 cab(c, "Criador de imagens com IA", "Descreva sua ideia e gere uma arte com a identidade visual da Facilita JF.");
 const prompt = h("textarea", { class: "inp", rows: 5, placeholder: "Ex.: Crie uma arte divulgando nossos profissionais de limpeza de piscinas, com chamada para orçamento pelo WhatsApp." });
 prompt.style.resize = "vertical";
 const formato = h("select", { class: "sel" },
  h("option", { value: "1024x1024", text: "Quadrado · Feed" }),
  h("option", { value: "1024x1536", text: "Vertical · Stories e WhatsApp", selected: true }),
  h("option", { value: "1536x1024", text: "Horizontal · Facebook e banners" }));
 const gerar = h("button", { class: "btn", type: "button" }, ic("star"), "Gerar imagem com IA");
 const status = h("div", { class: "msg", role: "status" });
 const preview = h("div", { class: "card", style: "display:grid;gap:12px" });
 const brand = "Identidade visual obrigatória: Facilita JF, azul principal #1652F0, azul-marinho #0B1B3F, branco e detalhes amarelos #FDB022. Visual profissional, moderno, limpo e confiável. Usar o conceito de conectar moradores a profissionais de Juiz de Fora. Não inventar telefone, endereço, preços, promoções ou garantias. Se não forem fornecidos textos exatos, usar pouco texto e português brasileiro correto.";
 const card = h("div", { class: "card", style: "display:grid;gap:14px" },
  h("div", { class: "fld" }, h("label", { text: "O que você quer criar?" }), prompt),
  h("div", { class: "fld" }, h("label", { text: "Formato da imagem" }), formato),
  h("div", { class: "chips" }, gerar),
  status);
 gerar.onclick = async () => {
  const ideia = prompt.value.trim();
  if (ideia.length < 8) { status.className = "msg err"; status.textContent = "Descreva um pouco melhor a imagem que deseja."; return; }
  gerar.disabled = true; gerar.replaceChildren(ic("clock"), "Criando sua imagem…"); status.className = "msg"; status.textContent = "A IA está criando a arte. Isso pode levar alguns instantes."; preview.replaceChildren();
  try {
   const { data, error } = await sb.functions.invoke("criar-imagem-ia", { body: { prompt: ideia + "\\n\\n" + brand, size: formato.value } });
   if (error) throw error;
   if (!data || !data.b64_json) throw new Error((data && data.erro) || "A geração não retornou uma imagem.");
   const mime = data.output_format === "jpeg" ? "image/jpeg" : data.output_format === "webp" ? "image/webp" : "image/png";
   const bin = atob(data.b64_json), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
   const blob = new Blob([bytes], { type: mime }), url = URL.createObjectURL(blob);
   const img = h("img", { src: url, alt: "Imagem criada pela IA para a Facilita JF", style: "display:block;width:100%;max-width:760px;margin:auto;border-radius:12px" });
   const baixar = h("a", { class: "btn green", href: url, download: "facilita-jf-arte." + (data.output_format || "png") }, ic("dl"), "Baixar imagem");
   preview.append(h("div", { class: "card-h" }, h("h3", { text: "Sua imagem está pronta" })), img, h("div", { class: "chips" }, baixar));
   status.className = "msg ok"; status.textContent = "Imagem gerada. Você pode baixar e usar nas suas divulgações.";
  } catch (e) {
   const m = String(e && (e.message || e) || "Erro ao gerar imagem.");
   status.className = "msg err";
   status.textContent = /OPENAI_API_KEY|chave.*não configurada|not configured/i.test(m) ? "A tela está pronta, mas falta configurar OPENAI_API_KEY nos Secrets do Supabase para liberar a geração." : "Não foi possível gerar a imagem: " + m;
  } finally { gerar.disabled = false; gerar.replaceChildren(ic("star"), "Gerar imagem com IA"); }
 };
 c.append(card, preview);
};
TELAS.marketing = async (c) => {
 const [ps, em] = await Promise.all([q(sb.from("posts").select("id,publicar_em,tema,legenda,status,imagem_url,formato").order("publicar_em", { ascending: false }).limit(100)), q(sb.from("emails").select("tipo,situacao").limit(5000))]);
 const E = {}; em.forEach((e) => { const k = e.tipo; E[k] = E[k] || {}; E[k][e.situacao] = (E[k][e.situacao] || 0) + 1; });
 const pr = E.prospeccao || {}, tot = Object.values(pr).reduce((a, b) => a + b, 0);
 cab(c, "Central de Marketing", "Posts do Instagram e e-mails de prospecção.");
 c.append(h("div", { class: "mini" }, [["E-mails de prospecção", tot], ["Entregues", (pr.delivered || 0) + (pr.opened || 0) + (pr.clicked || 0)], ["Abertos", (pr.opened || 0) + (pr.clicked || 0)], ["Clicados", pr.clicked || 0], ["Voltaram", pr.bounced || 0], ["Posts publicados", ps.filter((p) => p.status === "publicado").length], ["Posts na fila", ps.filter((p) => p.status === "aprovado").length]].map(([l, v]) => h("div", { class: "mk" }, h("div", { class: "v", text: N(v) }), h("div", { class: "l", text: l })))));
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Posts do Instagram" })), tabela([["Publicar em", (p) => DT(p.publicar_em)], ["Tema", (p) => p.tema], ["Formato", (p) => p.formato], ["Situação", (p) => pill(p.status, p.status === "publicado" ? "verde" : p.status === "erro" ? "vermelho" : "azul")]], ps,
  (p) => gaveta(p.tema || "Post", p.imagem_url ? h("img", { src: p.imagem_url, alt: "", style: "width:100%;border-radius:12px" }) : null, kv([["Publicar em", DT(p.publicar_em)], ["Situação", p.status], ["Legenda", p.legenda]])))));
};
TELAS.site = async (c) => {
 const pf = await q(sb.from("prestador_perfil").select("lead_id,nome_exibicao,servicos,bairros,revisado,foto_url,fotos,atualizado").order("atualizado", { ascending: false, nullsFirst: false }));
 const ids = pf.map((p) => p.lead_id); const ls = ids.length ? await q(sb.from("leads").select("id,nome,status").in("id", ids)) : [];
 const L = Object.fromEntries(ls.map((l) => [l.id, l]));
 const faltas = {}; await Promise.all(pf.map(async (p) => { faltas[p.lead_id] = await q(sb.rpc("falta_no_cadastro", { lid: p.lead_id })).catch(() => null); }));
 cab(c, "Publicação no site", "Perfis dos prestadores e o que falta para cada um aparecer no site.");
 c.append(h("div", { class: "al medio" }, ic("alert"), "Publicar aqui marca o prestador como “Ativo no site”: ele aparece na vitrine facilitajf.com.br/prestadores e recebe o e-mail de aviso."));
 c.append(h("div", { class: "card" }, tabela([["Prestador", (p) => p.nome_exibicao || (L[p.lead_id] || {}).nome], ["Serviços", (p) => p.servicos], ["Situação", (p) => stPill((L[p.lead_id] || {}).status)], ["Revisado", (p) => p.revisado ? pill("Sim", "verde") : pill("Não", "amarelo")],
  ["Falta", (p) => (faltas[p.lead_id] || []).length ? (faltas[p.lead_id] || []).join(", ") : pill("Completo", "verde")], ["", (p) => {
   const st = (L[p.lead_id] || {}).status; const ok = !(faltas[p.lead_id] || []).length;
   if (st === "nosite") return pill("No site", "verde");
   return h("span", { class: "chips" }, !p.revisado ? h("button", { class: "btn sm sec", type: "button", onclick: async (e) => { e.stopPropagation(); try { await q(sb.from("prestador_perfil").update({ revisado: true }).eq("lead_id", p.lead_id)); toast("Perfil marcado como revisado."); abrir("site"); } catch (er) { erro(er); } } }, "Revisado") : null,
    ATIVOS.includes(st) && ok ? h("button", { class: "btn sm green", type: "button", onclick: async (e) => { e.stopPropagation(); if (!confirm("Publicar " + (p.nome_exibicao || "este prestador") + " no site? Ele recebe um e-mail de aviso.")) return; try { await q(sb.from("leads").update({ status: "nosite" }).eq("id", p.lead_id)); toast("Prestador publicado."); abrir("site"); } catch (er) { erro(er); } } }, "Publicar") : null);
  }]], pf, (p) => detLead(p.lead_id))));
};
