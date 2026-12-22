"use strict";
/* ---------- gráficos (SVG desenhado aqui, sem biblioteca) ---------- */
function grafLinha(series, rotulos) {
 const W = 680, H = 250, L = 40, R = 12, T = 14, B = 30;
 const max = Math.max(1, ...series.flatMap((s) => s.v));
 const bruto = max / 4, mag = Math.pow(10, Math.floor(Math.log10(bruto))), passo = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((v) => v >= bruto) || mag * 10;
 const topo = Math.max(4, passo * 4);
 const x = (i) => L + (rotulos.length < 2 ? 0 : i * (W - L - R) / (rotulos.length - 1)), y = (v) => T + (H - T - B) * (1 - v / topo);
 const ns = "http://www.w3.org/2000/svg", el = (t, a) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
 const s = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Gráfico de evolução" });
 for (let k = 0; k <= 4; k++) { const v = Math.max(topo / 4, 1) * k; s.append(el("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: "#E8EDF7" })); const tx = el("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }); tx.textContent = Math.round(v).toLocaleString("pt-BR"); s.append(tx); }
 const cada = Math.max(1, Math.ceil(rotulos.length / 6));
 rotulos.forEach((r, i) => { if (i % cada === 0 || i === rotulos.length - 1) { s.append(el("line", { x1: x(i), x2: x(i), y1: T, y2: H - B, stroke: "#F1F4FA" })); const tx = el("text", { x: x(i), y: H - 8, "text-anchor": "middle" }); tx.textContent = r; s.append(tx); } });
 series.forEach((se, si) => {
  const pts = se.v.map((v, i) => x(i) + "," + y(v)).join(" ");
  if (si === series.length - 1) s.append(el("polygon", { points: `${x(0)},${y(0)} ${pts} ${x(se.v.length - 1)},${y(0)}`, fill: se.cor, opacity: ".10" }));
  s.append(el("polyline", { points: pts, fill: "none", stroke: se.cor, "stroke-width": "2.6", "stroke-linejoin": "round" }));
  se.v.forEach((v, i) => { const c = el("circle", { cx: x(i), cy: y(v), r: i === se.v.length - 1 ? 4.5 : 2.6, fill: se.cor }); const t = el("title", {}); t.textContent = `${se.n}: ${v.toLocaleString("pt-BR")} (${rotulos[i]})`; c.append(t); s.append(c); });
 });
 return h("div", { class: "chart" }, h("div", { class: "legend" }, series.map((se) => h("span", null, h("i", { style: "background:" + se.cor }), se.n))), s);
}
function grafRosca(partes, centro, rotulo) {
 const tot = partes.reduce((a, p) => a + p.v, 0);
 const ns = "http://www.w3.org/2000/svg", el = (t, a) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
 const s = el("svg", { viewBox: "0 0 42 42", role: "img", "aria-label": rotulo });
 s.append(el("circle", { cx: 21, cy: 21, r: 15.915, fill: "none", stroke: "#EEF1F7", "stroke-width": 6 }));
 let ac = 0;
 if (tot) partes.forEach((p) => { if (!p.v) return; const f = p.v / tot * 100; s.append(el("circle", { cx: 21, cy: 21, r: 15.915, fill: "none", stroke: p.cor, "stroke-width": 6, "stroke-dasharray": `${f} ${100 - f}`, "stroke-dashoffset": 25 - ac })); ac += f; });
 const t1 = el("text", { x: 21, y: 21, "text-anchor": "middle", "font-size": "7", "font-weight": "800", fill: "#0E1A36" }); t1.textContent = N(centro);
 const t2 = el("text", { x: 21, y: 27, "text-anchor": "middle", "font-size": "3.2", fill: "#5B6785" }); t2.textContent = rotulo;
 s.append(t1, t2);
 return h("div", { class: "donut" }, s, h("div", { class: "dl" }, partes.map((p) => h("div", null, h("i", { style: "background:" + p.cor }), p.t, h("b", { text: tot ? Math.round(p.v / tot * 100) + "% · " + N(p.v) : N(p.v) })))));
}
