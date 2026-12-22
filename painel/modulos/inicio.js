"use strict";
/* ---------- filtros sempre em ordem alfabética ("Todos/Todas" fica no começo; períodos ficam na ordem de tempo) ---------- */
const AZ = (a, b) => a.localeCompare(b, "pt-BR", { sensitivity: "base", numeric: true });
const PRIMEIRO = /^(todos|todas|todo|toda)\b/i;
function ordenaFiltros(raiz) {
 raiz.querySelectorAll("select.sel").forEach((sel) => {
  const ops = [...sel.options]; if (ops.length < 3 || ops.some((o) => /^últimos /i.test(o.text))) return;
  const fixos = ops.filter((o, i) => i === 0 && (PRIMEIRO.test(o.text) || !o.value)), resto = ops.filter((o) => !fixos.includes(o)).sort((a, b) => AZ(a.text, b.text));
  const nova = [...fixos, ...resto]; if (nova.every((o, i) => o === ops[i])) return;
  const v = sel.value; nova.forEach((o) => sel.append(o)); sel.value = v;
 });
 raiz.querySelectorAll(".chips").forEach((cx) => {
  const bs = [...cx.children]; if (bs.length < 3 || !bs.every((b) => b.classList.contains("chip"))) return;
  const fixos = bs.filter((b) => PRIMEIRO.test(b.textContent)), resto = bs.filter((b) => !fixos.includes(b)).sort((a, b) => AZ(a.textContent, b.textContent));
  const nova = [...fixos, ...resto]; if (nova.every((b, i) => b === bs[i])) return;
  nova.forEach((b) => cx.append(b));
 });
}
let _ordT; new MutationObserver(() => { clearTimeout(_ordT); _ordT = setTimeout(() => ordenaFiltros(document.body), 30); }).observe(document.body, { childList: true, subtree: true });

/* ---------- início ---------- */
let RECUPERANDO = /type=recovery/.test(location.hash);
sb.auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT") tela("telaAuth"); if (ev === "PASSWORD_RECOVERY") { RECUPERANDO = true; tela("telaNova"); } });
async function senhaVazada(s) {
 try { const hx = [...new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  const r = await fetch("https://api.pwnedpasswords.com/range/" + hx.slice(0, 5), { headers: { "Add-Padding": "true" } }); if (!r.ok) return false;
  return (await r.text()).split("\n").some((l) => { const [suf, n] = l.trim().split(":"); return suf === hx.slice(5) && Number(n) > 0; });
 } catch { return false; }
}
const senhaFraca = (s) => s.length < 10 ? "Use pelo menos 10 caracteres." : !(/[a-zA-Z]/.test(s) && /\d/.test(s)) ? "Misture letras e números." : null;
$("#fNova").onsubmit = async (e) => { e.preventDefault(); const a = $("#nSenha").value, b = $("#nSenha2").value, m = $("#nMsg");
 if (senhaFraca(a)) { m.className = "msg err"; m.textContent = senhaFraca(a); return; }
 if (a !== b) { m.className = "msg err"; m.textContent = "As duas senhas não são iguais."; return; }
 if (await senhaVazada(a)) { m.className = "msg err"; m.textContent = "Essa senha já apareceu em vazamentos na internet. Escolha outra."; return; }
 const { error } = await sb.auth.updateUser({ password: a });
 if (error) { m.className = "msg err"; m.textContent = error.message; return; }
 RECUPERANDO = false; history.replaceState(null, "", location.pathname); toast("Senha trocada."); iniciar(); };
$("#aCriar").onclick = async () => { const em = $("#aEmail").value.trim(), se = $("#aSenha").value, m = $("#aMsg");
 if (!em || senhaFraca(se)) { m.className = "msg err"; m.textContent = "Digite o seu e-mail e uma senha de pelo menos 10 caracteres, com letras e números, e toque aqui de novo."; return; }
 if (await senhaVazada(se)) { m.className = "msg err"; m.textContent = "Essa senha já apareceu em vazamentos na internet. Escolha outra."; return; }
 const { data, error } = await sb.auth.signUp({ email: em, password: se, options: { emailRedirectTo: location.origin + "/painel/" } });
 if (error) { m.className = "msg err"; m.textContent = /registered|exists/i.test(error.message) ? "Este e-mail já tem conta. Use Entrar." : error.message; return; }
 m.className = "msg"; m.textContent = data.session ? "Acesso pedido. A administração precisa liberar." : "Pedido feito. Abra o seu e-mail, confirme o link e depois entre aqui. A administração libera o acesso."; };
iniciar().catch((e) => { tela("telaAuth"); $("#aMsg").className = "msg err"; $("#aMsg").textContent = "Não consegui conectar: " + (e.message || e); });
