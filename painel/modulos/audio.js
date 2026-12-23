"use strict";
/* ---------- áudio e fotos dentro da conversa do WhatsApp ----------
   Ouvir: o arquivo vem da Meta pela função anexos-whatsapp (só administração). A Meta guarda 7 dias o que chega e 30 dias o que sai.
   Gravar: sai em ogg/opus, um canal, o único formato que o WhatsApp mostra como mensagem de voz.
   Pasta opus/: biblioteca opus-recorder 8.0.5 (licença MIT, em opus/LICENSE.md). */
const OPUS = "/painel/modulos/opus/";
const GRAVA_MAX = 300; // segundos
const mmss = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

/* iPhone mais antigo não toca ogg/opus: decodifica aqui e devolve um WAV */
function opusParaWav(buf) {
 return new Promise((ok, falha) => {
  const w = new Worker(OPUS + "decoderWorker.min.js"), partes = [], TX = 24000;
  const limite = setTimeout(() => { w.terminate(); falha(new Error("não consegui abrir o áudio")); }, 30000);
  w.onerror = () => { clearTimeout(limite); w.terminate(); falha(new Error("não consegui abrir o áudio")); };
  w.onmessage = (e) => {
   if (e.data) { partes.push(e.data[0]); return; }
   clearTimeout(limite); w.terminate();
   const n = partes.reduce((a, p) => a + p.length, 0), v = new DataView(new ArrayBuffer(44 + n * 2));
   const tx = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
   tx(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); tx(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
   v.setUint32(24, TX, true); v.setUint32(28, TX * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); tx(36, "data"); v.setUint32(40, n * 2, true);
   let o = 44; for (const p of partes) for (const a of p) { v.setInt16(o, Math.max(-1, Math.min(1, a)) * 32767, true); o += 2; }
   ok(new Blob([v], { type: "audio/wav" }));
  };
  w.postMessage({ command: "init", decoderSampleRate: 48000, outputBufferSampleRate: TX });
  w.postMessage({ command: "decode", pages: new Uint8Array(buf) });
  w.postMessage({ command: "done" });
 });
}
function tocador(blob, guarda) {
 const url = (b) => { const u = URL.createObjectURL(b); guarda.push(u); return u; };
 const a = h("audio", { controls: true, preload: "metadata" }); let tentou = false;
 a.addEventListener("error", async () => { if (tentou) return; tentou = true;
  try { a.src = url(await opusParaWav(await blob.arrayBuffer())); } catch (e) { a.replaceWith(h("div", { class: "wa-tx", text: "Este aparelho não conseguiu tocar o áudio." })); } });
 a.src = url(blob); return a;
}

/* áudio ou foto de uma mensagem. O mesmo elemento é reaproveitado quando a conversa se atualiza, para não parar o áudio no meio. */
function midiasDaConversa() {
 const nos = new Map(), urls = [];
 const olho = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { olho.unobserve(e.target); e.target.carrega(); } }), { rootMargin: "300px" });
 return {
  de(m, foto) {
   if (nos.has(m.id)) return nos.get(m.id);
   const no = h("div", { class: "wa-midia" });
   no.carrega = async () => {
    no.replaceChildren(h("div", { class: "wa-carrega", text: foto ? "Abrindo a foto…" : "Abrindo o áudio…" }));
    try {
     const r = await anexoPede("abrir", JSON.stringify({ mensagem_id: m.id }), { "Content-Type": "application/json" });
     if (r.status === 404) { no.replaceChildren(h("div", { class: "wa-carrega", text: (foto ? "Foto" : "Áudio") + " não disponível: a Meta só guarda por " + (m.direcao === "recebida" ? "7" : "30") + " dias." })); return; }
     if (!r.ok) throw new Error();
     const b = await r.blob();
     if (!foto) { no.replaceChildren(tocador(b, urls)); return; }
     const u = URL.createObjectURL(b); urls.push(u);
     no.replaceChildren(h("a", { class: "wa-foto", href: u, target: "_blank", rel: "noopener" }, h("img", { src: u, alt: m.direcao === "recebida" ? "Foto recebida" : "Foto enviada", width: 240, height: 240 })));
    } catch (e) { no.replaceChildren(h("div", { class: "ft-acoes" }, h("button", { type: "button", onclick: () => no.carrega() }, ic("refresh"), "Não abriu. Tentar de novo"))); }
   };
   nos.set(m.id, no); olho.observe(no); return no;
  },
  fim() { olho.disconnect(); nos.forEach((n) => n.querySelectorAll("audio").forEach((a) => a.pause())); urls.forEach((u) => URL.revokeObjectURL(u)); }
 };
}

/* ---------- gravação ---------- */
let opusPronto = null;
function carregaGravador() {
 if (!opusPronto) opusPronto = new Promise((ok, falha) => { const s = h("script", { src: OPUS + "recorder.min.js", onload: ok, onerror: () => { opusPronto = null; s.remove(); falha(new Error("a internet falhou ao abrir o gravador")); } }); document.head.append(s); });
 return opusPronto;
}
const erroMicrofone = (e) => ({ NotAllowedError: "O microfone está bloqueado. Libere o microfone para facilitajf.com.br nas permissões do navegador e tente de novo.", NotFoundError: "Não achei um microfone neste aparelho.", NotReadableError: "O microfone está em uso por outro programa." })[e && e.name] || "Não consegui gravar: " + ((e && e.message) || "tente de novo");
/* caixa: onde a gravação aparece. mandar(arquivo, segundos): envia; se der erro, a gravação continua na tela. */
function gravadorDeVoz({ caixa, para, mandar, aviso, ocupado }) {
 let rec = null, relogio = null, vez = 0, urls = [];
 const limpaUrls = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; };
 const solta = () => { clearInterval(relogio); if (rec) { const r = rec; rec = null; r.ondataavailable = r.onstop = () => {}; Promise.resolve(r.stop()).catch(() => {}).then(() => r.close()).catch(() => {}); } };
 const cancelar = () => { const era = caixa.dataset.voz; vez++; solta(); limpaUrls(); if (era) { delete caixa.dataset.voz; caixa.hidden = true; } ocupado(false); };
 const bt = (cls, icone, t, fn) => h("button", { type: "button", class: "btn sm " + cls, onclick: fn }, icone ? ic(icone) : null, t);
 async function gravar() {
  cancelar(); const minha = ++vez; ocupado(true); aviso("");
  caixa.dataset.voz = "1"; caixa.replaceChildren(h("b", null, ic("mic"), "Abrindo o microfone…"), h("div", { class: "chips" }, bt("sec", "", "Cancelar", cancelar))); caixa.hidden = false;
  let r = null;
  try {
   if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) throw new Error("este navegador não grava áudio");
   await carregaGravador(); if (minha !== vez) return;
   r = new Recorder({ encoderPath: OPUS + "encoderWorker.min.js", numberOfChannels: 1, encoderApplication: 2048, encoderBitRate: 24000, streamPages: false, mediaTrackConstraints: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
   let dados = null; r.ondataavailable = (d) => { dados = d; };
   await r.start();
   if (minha !== vez) { r.ondataavailable = () => {}; await r.stop(); r.close(); return; } // cancelou enquanto o microfone abria
   rec = r; const inicio = Date.now(), tempo = h("span", { text: "0:00" }); let seg = 0;
   const parar = async () => { if (rec !== r) return; clearInterval(relogio); seg = Math.max(1, Math.round((Date.now() - inicio) / 1000)); rec = null;
    try { await r.stop(); r.close(); if (minha !== vez) return; if (!dados || !dados.length) throw new Error("a gravação saiu vazia"); pronto(new File([dados], "audio.ogg", { type: "audio/ogg" }), seg); } catch (e) { if (minha === vez) { cancelar(); aviso(erroMicrofone(e)); } } };
   caixa.replaceChildren(h("b", { class: "wa-gravando" }, h("i"), "Gravando ", tempo), h("div", { class: "chips" }, bt("green", "check", "Parar", parar), bt("sec", "", "Cancelar", cancelar)));
   relogio = setInterval(() => { const s = (Date.now() - inicio) / 1000; tempo.textContent = mmss(s); if (s >= GRAVA_MAX) parar(); }, 250);
  } catch (e) { if (r && r !== rec) { try { r.clearStream(); r.close(); } catch (x) { /* não chegou a abrir */ } } if (minha === vez) { cancelar(); aviso(erroMicrofone(e)); } }
 }
 function pronto(arquivo, seg) {
  const minha = vez;
  const manda = bt("green", "send", "Enviar áudio", async () => { bts.forEach((b) => { b.disabled = true; }); aviso("");
   try { await mandar(arquivo, seg); if (minha === vez) cancelar(); } catch (e) { if (minha === vez) aviso("Não enviou o áudio: " + e.message); } finally { bts.forEach((b) => { b.disabled = false; }); } });
  const bts = [manda, bt("sec", "mic", "Gravar de novo", gravar), bt("sec", "", "Descartar", cancelar)];
  caixa.replaceChildren(h("b", null, ic("mic"), "Enviar este áudio para " + para + "? (" + mmss(seg) + ")"), tocador(arquivo, urls), h("div", { class: "chips" }, bts));
 }
 return { gravar, cancelar };
}
