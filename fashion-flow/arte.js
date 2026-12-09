// Motor de artes do Fashion Flow: desenha a publicação no canvas a partir do modelo, da loja e do produto.
export const FORMATOS = { feed: [1080, 1350], story: [1080, 1920], quadrado: [1080, 1080] };
export const FONTES = ['Montserrat', 'Poppins', 'Raleway', 'Playfair Display', 'Lora', 'Cormorant Garamond', 'Bebas Neue', 'Dancing Script'];
export const LAYOUTS = {
  lateral: 'Logo na lateral, informações embaixo',
  vitrine: 'Vitrine: foto à esquerda, marca à direita',
  limpo: 'Só a foto, com logo e preço nos cantos',
  faixa: 'Foto em cima, faixa da marca embaixo',
  moldura: 'Moldura com logo no topo',
  promo: 'Promoção com preço em destaque',
  story: 'Cartão com a foto (bom para story)',
};

export const PRODUTO_EXEMPLO = { nome: 'Macacão Bella', tipo: 'macacão', cores: ['verde-oliva', 'preto'], tamanhos: ['P', 'M', 'G'], preco_venda: 189.9 };

async function garantirFonte(f) {
  try { await Promise.all([document.fonts.load(`700 40px "${f}"`), document.fonts.load(`500 40px "${f}"`)]); } catch (e) { /* segue com a fonte padrão */ }
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
}

function cover(ctx, img, x, y, w, h) {
  if (!img) { ctx.fillStyle = '#E9E1E4'; ctx.fillRect(x, y, w, h); return; }
  const r = Math.max(w / img.width, h / img.height);
  const iw = img.width * r, ih = img.height * r;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2.6, iw, ih);
  ctx.restore();
}

function contain(ctx, img, x, y, w, h, alinhar = 'center') {
  const r = Math.min(w / img.width, h / img.height);
  const iw = img.width * r, ih = img.height * r;
  const dx = alinhar === 'left' ? x : alinhar === 'right' ? x + w - iw : x + (w - iw) / 2;
  ctx.drawImage(img, dx, y + (h - ih) / 2, iw, ih);
}

function linhas(ctx, texto, maxW, maxLinhas) {
  const palavras = String(texto || '').split(/\s+/).filter(Boolean);
  const out = []; let atual = '';
  for (const p of palavras) {
    const t = atual ? atual + ' ' + p : p;
    if (ctx.measureText(t).width <= maxW || !atual) atual = t; else { out.push(atual); atual = p; }
  }
  if (atual) out.push(atual);
  if (out.length > maxLinhas) { out.length = maxLinhas; out[maxLinhas - 1] = out[maxLinhas - 1].replace(/\s*\S*$/, '') + '…'; }
  return out;
}

function moeda(v) { return 'R$ ' + Number(v).toFixed(2).replace('.', ','); }

// Desenha (ou só mede) o bloco de informações do produto. Retorna a altura usada.
function bloco(ctx, o, desenhar) {
  const { x, w, fonte, cor, alinhar = 'left', cfg, produto, escala = 1 } = o;
  let y = o.y;
  const F = (p, t) => `${p} ${Math.round(t * escala)}px "${fonte}", sans-serif`;
  const ax = alinhar === 'center' ? x + w / 2 : x;
  ctx.textAlign = alinhar; ctx.textBaseline = 'top';
  const gap = 16 * escala;

  if (cfg.selo) {
    ctx.font = F(700, 26);
    const tw = ctx.measureText(cfg.selo.toUpperCase()).width + 36 * escala;
    const ph = 46 * escala;
    if (desenhar) {
      const px = alinhar === 'center' ? x + (w - tw) / 2 : x;
      ctx.fillStyle = cor.seloFundo; rr(ctx, px, y, tw, ph, ph / 2); ctx.fill();
      ctx.fillStyle = cor.seloTexto; ctx.textAlign = 'center';
      ctx.fillText(cfg.selo.toUpperCase(), px + tw / 2, y + 10 * escala);
      ctx.textAlign = alinhar;
    }
    y += ph + gap;
  }

  ctx.font = F(700, 58);
  const ls = linhas(ctx, produto.nome || produto.tipo || 'Nome da peça', w, 2);
  for (const l of ls) { if (desenhar) { ctx.fillStyle = cor.titulo; ctx.fillText(l, ax, y); } y += 66 * escala; }
  y += gap / 2;

  if (cfg.mostrar_tamanhos && produto.tamanhos?.length) {
    ctx.font = F(700, 28);
    const ch = 50 * escala, pad = 18 * escala, esp = 10 * escala;
    const larg = produto.tamanhos.map(t => Math.max(ch, ctx.measureText(t).width + pad * 2));
    const total = larg.reduce((a, b) => a + b, 0) + esp * (larg.length - 1);
    let cx = alinhar === 'center' ? x + (w - Math.min(total, w)) / 2 : x;
    let cy = y;
    larg.forEach((lw, i) => {
      if (cx + lw > x + w) { cx = alinhar === 'center' ? x : x; cy += ch + esp; }
      if (desenhar) {
        ctx.strokeStyle = cor.chipBorda; ctx.lineWidth = 2.5 * escala; ctx.fillStyle = cor.chipFundo;
        rr(ctx, cx, cy, lw, ch, ch / 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = cor.chipTexto; ctx.textAlign = 'center'; ctx.fillText(produto.tamanhos[i], cx + lw / 2, cy + 11 * escala); ctx.textAlign = alinhar;
      }
      cx += lw + esp;
    });
    y = cy + ch + gap;
  }

  if (cfg.mostrar_cores && produto.cores?.length) {
    ctx.font = F(500, 28);
    const t = 'Cores: ' + produto.cores.join(', ');
    for (const l of linhas(ctx, t, w, 2)) { if (desenhar) { ctx.fillStyle = cor.texto; ctx.fillText(l, ax, y); } y += 36 * escala; }
    y += gap / 2;
  }

  if (cfg.mostrar_preco && produto.preco_venda) {
    ctx.font = F(800, 66);
    if (desenhar) { ctx.fillStyle = cor.preco; ctx.fillText(moeda(produto.preco_venda), ax, y); }
    y += 74 * escala;
  }

  if (cfg.cta) {
    ctx.font = F(600, 28);
    if (desenhar) { ctx.fillStyle = cor.texto; ctx.fillText(cfg.cta, ax, y + 4 * escala); }
    y += 40 * escala;
  }
  return y - o.y;
}

function nomeLoja(ctx, loja, x, y, w, h, fonte, corTexto, alinhar = 'center') {
  ctx.fillStyle = corTexto; ctx.textAlign = alinhar; ctx.textBaseline = 'middle';
  let t = 64; ctx.font = `700 ${t}px "${fonte}", sans-serif`;
  while (ctx.measureText(loja.nome).width > w && t > 22) { t -= 2; ctx.font = `700 ${t}px "${fonte}", sans-serif`; }
  const ax = alinhar === 'center' ? x + w / 2 : alinhar === 'right' ? x + w : x;
  ctx.fillText(loja.nome, ax, y + h / 2);
  ctx.textBaseline = 'top';
}

function marca(ctx, logo, loja, x, y, w, h, fonte, corTexto, alinhar = 'center') {
  if (logo) contain(ctx, logo, x, y, w, h, alinhar); else nomeLoja(ctx, loja, x, y, w, h, fonte, corTexto, alinhar);
}

// Desenha a peça INTEIRA dentro da área (sem cortar), com um fundo suave feito da própria foto.
function inteira(ctx, img, x, y, w, h, fundo) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = fundo; ctx.fillRect(x, y, w, h);
  if (!img) { ctx.restore(); return; }
  ctx.globalAlpha = 0.35; cover(ctx, img, x, y, w, h); ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(x, y, w, h);
  const pad = Math.min(w, h) * 0.03;
  const r = Math.min((w - pad * 2) / img.width, (h - pad * 2) / img.height);
  const iw = img.width * r, ih = img.height * r;
  ctx.shadowColor = 'rgba(0,0,0,0.18)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  ctx.restore();
}

export async function desenharArte(canvas, { foto, logo, loja, produto, tpl, extra }) {
  const cfg = { selo: '', cta: '', mostrar_preco: true, mostrar_tamanhos: true, mostrar_cores: false, ...(tpl.config || {}), ...(extra || {}) };
  const [W, H] = FORMATOS[tpl.formato] || FORMATOS.feed;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const c = { primaria: '#111111', secundaria: '#E8D5C4', texto: '#FFFFFF', fundo: '#FFFFFF', ...(loja.cores || {}) };
  const fonte = loja.fonte || 'Montserrat';
  await garantirFonte(fonte);
  const prod = { ...PRODUTO_EXEMPLO, ...(produto || {}) };
  if (produto) { prod.nome = produto.nome || produto.tipo || ''; prod.tamanhos = produto.tamanhos || []; prod.cores = produto.cores || []; prod.preco_venda = produto.preco_venda; }
  const escuro = '#1F1A20';
  const story = tpl.formato === 'story', quad = tpl.formato === 'quadrado';
  const layout = cfg.layout || 'faixa';
  const corClara = { titulo: escuro, texto: '#4A3F4C', preco: c.primaria, seloFundo: c.primaria, seloTexto: c.texto, chipFundo: '#fff', chipBorda: escuro, chipTexto: escuro };
  const corEscura = { titulo: c.texto, texto: c.texto, preco: c.texto, seloFundo: c.secundaria, seloTexto: c.primaria, chipFundo: 'rgba(255,255,255,0.12)', chipBorda: c.texto, chipTexto: c.texto };
  ctx.clearRect(0, 0, W, H);
  const insta = loja.instagram ? '@' + String(loja.instagram).replace(/^@/, '') : '';

  if (layout === 'lateral') {
    // faixa da marca na lateral, foto inteira à direita, informações embaixo da foto
    const band = Math.round(W * 0.15);
    ctx.fillStyle = c.primaria; ctx.fillRect(0, 0, band, H);
    if (logo) { ctx.fillStyle = '#fff'; rr(ctx, band * 0.1, 36, band * 0.8, band * 0.8, 20); ctx.fill(); contain(ctx, logo, band * 0.17, 44, band * 0.66, band * 0.66); }
    const marcaTxt = (insta || loja.nome).toUpperCase();
    ctx.save(); ctx.translate(band / 2, H / 2 + band * 0.3); ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = c.texto; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let t = 38; ctx.font = `700 ${t}px "${fonte}", sans-serif`;
    while (ctx.measureText(marcaTxt).width > H * 0.6 && t > 18) { t -= 2; ctx.font = `700 ${t}px "${fonte}", sans-serif`; }
    ctx.fillText(marcaTxt, 0, 0); ctx.restore();
    const o = { x: band + 50, w: W - band - 100, y: 0, fonte, cor: corClara, cfg, produto: prod, escala: story ? 1 : quad ? 0.68 : 0.8 };
    const hh = bloco(ctx, o, false);
    const fh = H - hh - 70;
    inteira(ctx, foto, band, 0, W - band, fh, c.fundo);
    ctx.fillStyle = c.fundo; ctx.fillRect(band, fh, W - band, H - fh);
    ctx.fillStyle = c.primaria; ctx.fillRect(band, fh, W - band, 6);
    o.y = fh + 36; bloco(ctx, o, true);
  }

  else if (layout === 'moldura') {
    // logo no topo, foto inteira com moldura, informações embaixo
    ctx.fillStyle = c.secundaria; ctx.fillRect(0, 0, W, H);
    const topo = quad ? 140 : 180;
    marca(ctx, logo, loja, W / 2 - 200, 26, 400, topo - 50, fonte, c.primaria);
    const cor = { ...corClara, titulo: c.primaria, chipFundo: 'rgba(255,255,255,0.7)', chipBorda: c.primaria, chipTexto: c.primaria };
    const o = { x: 70, w: W - 140, y: 0, fonte, cor, cfg, produto: prod, alinhar: 'center', escala: story ? 0.95 : quad ? 0.66 : 0.78 };
    const hh = bloco(ctx, o, false);
    const fh = H - topo - hh - 80;
    ctx.save(); rr(ctx, 60, topo, W - 120, fh, 26); ctx.clip(); inteira(ctx, foto, 60, topo, W - 120, fh, '#fff'); ctx.restore();
    o.y = topo + fh + 34; bloco(ctx, o, true);
  }

  else if (layout === 'promo') {
    // selo grande no topo, foto inteira no meio, preço em destaque embaixo
    const topo = Math.round(H * (quad ? 0.13 : 0.12));
    ctx.fillStyle = c.primaria; ctx.fillRect(0, 0, W, topo);
    ctx.fillStyle = c.texto; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let t = 110; ctx.font = `800 ${t}px "${fonte}", sans-serif`;
    const selo = (cfg.selo || 'PROMOÇÃO').toUpperCase();
    while (ctx.measureText(selo).width > W - 120 && t > 36) { t -= 4; ctx.font = `800 ${t}px "${fonte}", sans-serif`; }
    ctx.fillText(selo, W / 2, topo / 2 + 4); ctx.textBaseline = 'top';
    const temPreco = cfg.mostrar_preco && prod.preco_venda;
    const o = { x: 60, w: temPreco ? W * 0.55 : W - 120, y: 0, fonte, cor: corClara, cfg: { ...cfg, selo: '', mostrar_preco: false }, produto: prod, escala: story ? 1 : quad ? 0.7 : 0.8 };
    const hh = Math.max(bloco(ctx, o, false), temPreco ? 250 : 0);
    const by = H - hh - 70;
    inteira(ctx, foto, 0, topo, W, by - topo, c.fundo);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, by, W, H - by);
    ctx.fillStyle = c.primaria; ctx.fillRect(0, by, W, 6);
    o.y = by + 36; bloco(ctx, o, true);
    if (temPreco) {
      const bx = W * 0.62, bw = W - bx - 50, bh = H - by - 80;
      ctx.fillStyle = c.secundaria; rr(ctx, bx, by + 40, bw, bh, 28); ctx.fill();
      ctx.fillStyle = c.primaria; ctx.textAlign = 'center';
      ctx.font = `600 32px "${fonte}", sans-serif`; ctx.fillText('por apenas', bx + bw / 2, by + 40 + bh * 0.22);
      let pt = 80; ctx.font = `800 ${pt}px "${fonte}", sans-serif`;
      while (ctx.measureText(moeda(prod.preco_venda)).width > bw - 40 && pt > 30) { pt -= 3; ctx.font = `800 ${pt}px "${fonte}", sans-serif`; }
      ctx.fillText(moeda(prod.preco_venda), bx + bw / 2, by + 40 + bh * 0.45);
    }
    if (logo || loja.nome) { ctx.fillStyle = 'rgba(255,255,255,0.95)'; rr(ctx, 30, topo + 24, 220, 96, 16); ctx.fill(); marca(ctx, logo, loja, 42, topo + 32, 196, 80, fonte, c.primaria); }
  }

  else if (layout === 'story') {
    ctx.fillStyle = c.fundo; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = c.secundaria; ctx.fillRect(0, 0, W, H * 0.4);
    marca(ctx, logo, loja, W / 2 - 210, 80, 420, 160, fonte, c.primaria);
    const o = { x: 80, w: W - 160, y: 0, fonte, cor: corClara, cfg, produto: prod, alinhar: 'center', escala: story ? 1 : 0.75 };
    const hh = bloco(ctx, o, false);
    const fy = story ? 280 : 200, fh = H - fy - hh - (story ? 110 : 70);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.18)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
    ctx.fillStyle = '#fff'; rr(ctx, 80, fy, W - 160, fh, 34); ctx.fill(); ctx.restore();
    ctx.save(); rr(ctx, 80, fy, W - 160, fh, 34); ctx.clip(); inteira(ctx, foto, 80, fy, W - 160, fh, '#fff'); ctx.restore();
    o.y = fy + fh + (story ? 50 : 30); bloco(ctx, o, true);
  }

  else if (layout === 'vitrine') {
    // foto inteira à esquerda, coluna da marca com as informações à direita
    const col = Math.round(W * (story ? 1 : 0.38));
    if (story) {
      const o = { x: 70, w: W - 140, y: 0, fonte, cor: corEscura, cfg, produto: prod, alinhar: 'center', escala: 1 };
      const hh = bloco(ctx, o, false); const ih = hh + 260;
      inteira(ctx, foto, 0, 0, W, H - ih, c.fundo);
      ctx.fillStyle = c.primaria; ctx.fillRect(0, H - ih, W, ih);
      if (logo) { ctx.fillStyle = '#fff'; rr(ctx, W / 2 - 150, H - ih + 30, 300, 140, 20); ctx.fill(); contain(ctx, logo, W / 2 - 130, H - ih + 40, 260, 120); }
      else nomeLoja(ctx, loja, 70, H - ih + 40, W - 140, 120, fonte, c.texto);
      o.y = H - ih + 210; bloco(ctx, o, true);
    } else {
      inteira(ctx, foto, 0, 0, W - col, H, c.fundo);
      ctx.fillStyle = c.primaria; ctx.fillRect(W - col, 0, col, H);
      const x = W - col + 36, w = col - 72;
      if (logo) { ctx.fillStyle = '#fff'; rr(ctx, x, 50, w, w * 0.55, 20); ctx.fill(); contain(ctx, logo, x + 14, 60, w - 28, w * 0.55 - 20); }
      else nomeLoja(ctx, loja, x, 50, w, w * 0.4, fonte, c.texto);
      const o = { x, w, y: 0, fonte, cor: corEscura, cfg, produto: prod, escala: quad ? 0.56 : 0.66 };
      const hh = bloco(ctx, o, false);
      o.y = Math.max(50 + w * 0.6 + 30, (H - hh) / 2 + 40); bloco(ctx, o, true);
      if (insta) { ctx.fillStyle = c.texto; ctx.globalAlpha = 0.8; ctx.font = `600 26px "${fonte}", sans-serif`; ctx.textAlign = 'left'; ctx.fillText(insta, x, H - 70); ctx.globalAlpha = 1; }
    }
  }

  else if (layout === 'limpo') {
    // só a foto inteira, com a logo e o preço pequenos nos cantos
    inteira(ctx, foto, 0, 0, W, H, c.fundo);
    const lw = 210, lh = 92;
    ctx.fillStyle = 'rgba(255,255,255,0.94)'; rr(ctx, 30, 30, lw, lh, 18); ctx.fill();
    marca(ctx, logo, loja, 42, 38, lw - 24, lh - 16, fonte, c.primaria);
    if (cfg.mostrar_preco && prod.preco_venda) {
      ctx.font = `800 44px "${fonte}", sans-serif`; const tw = ctx.measureText(moeda(prod.preco_venda)).width + 50;
      ctx.fillStyle = c.primaria; rr(ctx, W - tw - 30, H - 100, tw, 70, 35); ctx.fill();
      ctx.fillStyle = c.texto; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(moeda(prod.preco_venda), W - tw / 2 - 30, H - 64); ctx.textBaseline = 'top';
    }
    if (cfg.mostrar_tamanhos && prod.tamanhos?.length) {
      ctx.font = `700 30px "${fonte}", sans-serif`; const t = prod.tamanhos.join(' · '); const tw = ctx.measureText(t).width + 44;
      ctx.fillStyle = 'rgba(255,255,255,0.94)'; rr(ctx, 30, H - 100, tw, 70, 35); ctx.fill();
      ctx.fillStyle = escuro; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, 30 + tw / 2, H - 64); ctx.textBaseline = 'top';
    }
  }

  else { // faixa: foto inteira em cima, faixa sólida da marca embaixo
    const o = { x: 60, w: W - 120 - 240, y: 0, fonte, cor: corEscura, cfg: { ...cfg, selo: '' }, produto: prod, escala: story ? 1 : quad ? 0.66 : 0.78 };
    const hh = Math.max(bloco(ctx, o, false), 150);
    const by = H - hh - 70;
    inteira(ctx, foto, 0, 0, W, by, c.fundo);
    ctx.fillStyle = c.primaria; ctx.fillRect(0, by, W, H - by);
    o.y = by + 36; bloco(ctx, o, true);
    const lw = 210, lh = 110;
    ctx.fillStyle = '#fff'; rr(ctx, W - lw - 40, by + 36, lw, lh, 18); ctx.fill();
    marca(ctx, logo, loja, W - lw - 28, by + 46, lw - 24, lh - 20, fonte, c.primaria);
    if (cfg.selo) {
      ctx.font = `700 28px "${fonte}", sans-serif`; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(cfg.selo.toUpperCase()).width + 44;
      ctx.fillStyle = c.secundaria; rr(ctx, W - tw - 40, by - 32, tw, 64, 32); ctx.fill();
      ctx.fillStyle = c.primaria; ctx.textAlign = 'center'; ctx.fillText(cfg.selo.toUpperCase(), W - tw / 2 - 40, by);
      ctx.textBaseline = 'top';
    }
  }
  return canvas;
}

// Imagem genérica para pré-visualizar modelos sem foto real
let _exemplo = null;
export function fotoExemplo() {
  if (_exemplo) return _exemplo;
  const c = document.createElement('canvas'); c.width = 900; c.height = 1200;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 900, 1200); g.addColorStop(0, '#E9DFDA'); g.addColorStop(1, '#CDBFC4');
  x.fillStyle = g; x.fillRect(0, 0, 900, 1200);
  x.fillStyle = 'rgba(255,255,255,0.55)';
  x.beginPath(); x.arc(450, 250, 85, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.moveTo(330, 360); x.lineTo(570, 360); x.lineTo(640, 1100); x.lineTo(260, 1100); x.closePath(); x.fill();
  x.fillStyle = '#9C8C93'; x.font = '600 44px Inter, sans-serif'; x.textAlign = 'center'; x.fillText('Foto da peça', 450, 760);
  _exemplo = c; return c;
}
