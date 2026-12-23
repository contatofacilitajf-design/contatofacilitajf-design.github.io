"use strict";
const sb = supabase.createClient("https://xykztgmsdsztlljkruqx.supabase.co", "sb_publishable_2LPpK6PqKvF9KZ4qhrBuoQ_un2wOKmm");
const $ = (s, r = document) => r.querySelector(s);

/* ---------- ícones (traço simples, sem emoji) ---------- */
const IC = {
 trash: "M3 6h18 M8 6V4h8v2 M6 6l1 14h10l1-14 M10 11v6 M14 11v6",
 edit: "M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
 home:"M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z",
 clip:"M9 3h6v3H9z M7 4.5H5V21h14V4.5h-2 M8 11h8 M8 15h6",
 ucheck:"M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M8.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M16 11l2 2 4-4",
 pin:"M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
 user:"M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
 cart:"M3 3h2l2.4 12.2a2 2 0 0 0 2 1.8h8.2a2 2 0 0 0 2-1.6L21 8H6 M10 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2z M18 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
 msg:"M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l2.1-5.4A8.5 8.5 0 1 1 21 11.5z",
 wa:"M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l2.1-5.4A8.5 8.5 0 1 1 21 11.5z M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8a4.5 4.5 0 0 1-2.2-2.2l.8-1-1-2z",
 wallet:"M3 7h15a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H3z M3 7V5.5A2.5 2.5 0 0 1 5.5 3H16 M17 14h.01",
 card:"M2 6h20v12H2z M2 10h20 M6 15h4",
 target:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
 mega:"M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1z M17 8.5a5 5 0 0 1 0 7 M20 5.5a9 9 0 0 1 0 13",
 globe:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M2 12h20 M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20",
 chart:"M3 3v18h18 M8 17v-6 M13 17V7 M18 17v-4",
 users:"M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M23 21v-2a4 4 0 0 0-3-3.9 M16 3.1a4 4 0 0 1 0 7.8",
 clock:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2",
 gear:"M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6",
 search:"M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.3-4.3",
 bell:"M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9 M10.3 21a1.9 1.9 0 0 0 3.4 0",
 headset:"M3 18v-6a9 9 0 0 1 18 0v6 M21 19a2 2 0 0 1-2 2h-1v-6h3z M3 19a2 2 0 0 0 2 2h1v-6H3z",
 menu:"M3 6h18 M3 12h18 M3 18h18",
 out:"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9",
 shield:"M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z M9 12l2 2 4-4",
 down:"M6 9l6 6 6-6", right:"M9 18l6-6-6-6", arrow:"M5 12h14 M12 5l7 7-7 7", up:"M12 19V5 M5 12l7-7 7 7",
 check:"M20 6 9 17l-5-5", plus:"M12 5v14 M5 12h14", x:"M18 6 6 18 M6 6l12 12",
 dl:"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3",
 dollar:"M12 1v22 M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
 star:"M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z",
 anexo:"M21 11.5l-8.8 8.8a5.5 5.5 0 0 1-7.8-7.8l9-9a3.7 3.7 0 0 1 5.2 5.2l-9 9a1.8 1.8 0 0 1-2.6-2.6l8.3-8.3", send:"M22 2 11 13 M22 2l-7 20-4-9-9-4z", ext:"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6 M15 3h6v6 M10 14 21 3",
 alert:"M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z M12 9v4 M12 17h.01",
 refresh:"M21 12a9 9 0 1 1-3-6.7L21 8 M21 3v5h-5", wrench:"M14.7 6.3a4 4 0 0 0 5 5L22 13.6 13.6 22l-2.3-2.3a4 4 0 0 0-5-5L2 10.4 10.4 2z",
 mic:"M12 15a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v7a3 3 0 0 0 3 3z M19 11v1a7 7 0 0 1-14 0v-1 M12 19v3",
 more:"M5 12h.01 M12 12h.01 M19 12h.01"
};
function ic(n, extra) {
 const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
 s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "i" + (extra ? " " + extra : "")); s.setAttribute("aria-hidden", "true");
 for (const d of (IC[n] || "").split(" M")) { const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d.startsWith("M") ? d : "M" + d); s.append(p); }
 return s;
}
function h(t, a, ...c) {
 const e = document.createElement(t);
 if (a) for (const [k, v] of Object.entries(a)) {
  if (v == null || v === false) continue;
  if (k === "class") e.className = v; else if (k === "text") e.textContent = v;
  else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
  else e.setAttribute(k, v === true ? "" : v);
 }
 for (const x of c.flat(Infinity)) { if (x == null || x === false) continue; e.append(x instanceof Node ? x : document.createTextNode(String(x))); }
 return e;
}

/* ---------- formatos ---------- */
const N = (n) => n == null ? "—" : Number(n).toLocaleString("pt-BR");
const BRL = (n) => n == null ? "—" : Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const DT = (s) => s ? new Date(s).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
const DIA = (s) => s ? new Date(s).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" }) : "—";
function ha(s) {
 if (!s) return ""; const m = Math.round((Date.now() - new Date(s)) / 60000);
 if (m < 1) return "Agora"; if (m < 60) return "Há " + m + " min"; const hh = Math.round(m / 60);
 if (hh < 24) return "Há " + hh + " h"; const d = Math.round(hh / 24); return d === 1 ? "Ontem" : "Há " + d + " dias";
}
const soDig = (x) => String(x || "").replace(/\D/g, "");
/* padrão de escrita: nomes e bairros com iniciais maiúsculas, telefone (32) 99999-9999 */
const MINUS = new Set(["de", "da", "do", "das", "dos", "e", "di", "du", "del", "van", "von"]);
const fmtNome = (x) => { const t = String(x ?? "").replace(/\s+/g, " ").trim(); if (!t || /\d{3}/.test(t) || /@|https?:/.test(t)) return t;
 return t.toLowerCase().split(" ").map((w, i) => (i > 0 && MINUS.has(w)) ? w : w.split("-").map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join("-")).join(" "); };
const fmtTel = (x) => { let d = soDig(x); if (d.length >= 12 && d.startsWith("55")) d = d.slice(2); if (d.length === 11) return "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7); if (d.length === 10) return "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6); return String(x ?? ""); };
const fmtPorRotulo = (k, v) => { if (v == null || v instanceof Node || typeof v !== "string") return v; const r = String(k || "");
 if (/whatsapp|telefone|celular/i.test(r)) return fmtTel(v); if (/^(nome|cliente|prestador|contato|profissional)\b|nome de exibição/i.test(r)) return fmtNome(v); if (/bairro|cidade/i.test(r) && !/bairros/i.test(r)) return fmtNome(v); return v; };
function toast(t) { const e = $("#toast"); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 4200); }
function erro(e) { const m = (e && (e.message || e.error_description)) || String(e || "erro"); toast(/Failed to fetch|NetworkError/i.test(m) ? "Sem conexão com a internet. Nada foi salvo." : "Erro: " + m); }
async function q(p) { const { data, error, count } = await p; if (error) throw error; return count != null && data == null ? count : data; }

const STATUS = {
 novo: "Novo", enviada: "Abordagem enviada", "follow-up": "Abordagem enviada (reforço)", respondeu: "Respondeu", interessado: "Interessado", negociando: "Negociando",
 "quase-fechado": "Quase fechado", cadastro: "Cadastro iniciado (falta a ficha)", liberado: "Liberado sem pagamento", ficha: "Em análise", aprovado: "Aprovado, aguardando pagamento",
 assinou: "Pago, a publicar", nosite: "Ativo no site", "sem-interesse": "Sem interesse", "sem-retorno": "Sem retorno", recusado: "Recusado", "numero-errado": "Falha de contato: número errado",
 "nao-contatar": "Não contatar", "sem-whatsapp": "Falha de contato: sem WhatsApp", "fora-do-perfil": "Fora do perfil", lixeira: "Lixeira"
};
/* fora de uso no funil: só aparecem se alguém ainda estiver neles */
const ST_ANTIGOS = ["negociando", "quase-fechado", "liberado"];
const COR_ST = { nosite: "verde", assinou: "verde", liberado: "verde", aprovado: "azul", ficha: "amarelo", cadastro: "amarelo", interessado: "roxo", respondeu: "roxo", "quase-fechado": "roxo", negociando: "roxo", lixeira: "vermelho", "nao-contatar": "vermelho", recusado: "vermelho" };
const ETAPA = { novo: ["Aguardando prestador", "amarelo"], sem_prestador: ["Sem prestador", "vermelho"], avisado: ["Prestadores avisados", "azul"], avisados: ["Prestadores avisados", "azul"],
 enviado: ["Indicado", "azul"], orcamento: ["Orçamento", "roxo"], aceito: ["Aceito", "verde"], feito: ["Concluído", "verde"], avaliado: ["Avaliado", "verde"], cancelado: ["Cancelado", "cinza"] };
const pill = (txt, cor) => h("span", { class: "pill p-" + (cor || "cinza"), text: txt });
const stPill = (s) => pill(STATUS[s] || s || "—", COR_ST[s]);
const etPill = (e) => { const x = ETAPA[e || "novo"] || [e, "cinza"]; return pill(x[0], x[1]); };
const ATIVOS = ["assinou", "nosite", "liberado"], CADASTRADOS = ["cadastro", "ficha", "aprovado", "assinou", "nosite", "liberado"];
/* classificação do prestador: três dimensões independentes + publicação */
const VINC = { gratuito: "Gratuito permanente", cortesia: "Cortesia com validade", fundador: "Profissional fundador", pagante: "Pagante", suspenso: "Suspenso comercialmente" };
const CAD = { novo: "Novo", em_analise: "Em análise", incompleto: "Incompleto", aguardando_info: "Aguardando informações", aprovado: "Aprovado", recusado: "Recusado", arquivado: "Arquivado" };
const OPER = { pendente: "Pendente", ativo: "Ativo", indisponivel: "Indisponível", suspenso: "Suspenso", cancelado: "Cancelado", arquivado: "Arquivado" };
const PUB = { oculto: "Fora do site", publicado: "Publicado no site", retirado: "Retirado do site" };
const hojeSP = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
function elegivel(L) {
 if (L.situacao_cadastral !== "aprovado") return [false, "cadastro " + (CAD[L.situacao_cadastral] || "sem análise").toLowerCase()];
 if (L.situacao_operacional !== "ativo") return [false, "operação " + (OPER[L.situacao_operacional] || "pendente").toLowerCase()];
 if (L.vinculo === "cortesia") return L.cortesia_ate && L.cortesia_ate >= hojeSP() ? [true, "cortesia até " + DIA(L.cortesia_ate)] : [false, "cortesia vencida"];
 if (["gratuito", "fundador", "pagante"].includes(L.vinculo)) return [true, VINC[L.vinculo].toLowerCase()];
 return [false, L.vinculo ? "vínculo suspenso" : "sem vínculo comercial"];
}
