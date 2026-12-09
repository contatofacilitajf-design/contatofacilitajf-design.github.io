import { createClient } from './supabase.js';
import { desenharArte, FORMATOS, FONTES, LAYOUTS, fotoExemplo, PRODUTO_EXEMPLO } from './arte.js';

const SUPABASE_URL = 'https://wlpovcxonuyphlipudbr.supabase.co';
const SUPABASE_KEY = 'sb_publishable_S-TtqfJ8uV-38OyGjUOb5Q_Ug4RY8bt';
const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

const TAMANHOS = ['PP', 'P', 'M', 'G', 'GG', 'XG', 'XGG', 'U'];
const NUMERACAO = ['34', '36', '38', '40', '42', '44', '46', '48'];
const CATEGORIAS = ['Novidades', 'Produtos', 'Lançamentos', 'Promoções', 'Liquidações', 'Datas comemorativas', 'Institucional', 'Campanhas sazonais', 'Ofertas especiais'];
const SEGMENTOS = ['Roupas', 'Moda fitness', 'Moda praia', 'Moda infantil', 'Calçados', 'Bolsas', 'Acessórios', 'Cosméticos', 'Perfumaria', 'Decoração', 'Presentes', 'Outros'];
const PAPEIS = { dono: 'Dona/Dono', gerente: 'Gerente', social_media: 'Social media', criador: 'Criador de conteúdo', vendedor: 'Vendedor', aprovador: 'Aprovador' };
const STATUS_LOJA = { teste: ['Em teste', 'b-warn'], ativa: ['Ativa', 'b-ok'], suspensa: ['Suspensa', 'b-err'], cancelada: ['Cancelada', 'b-err'] };
const STATUS_POST = { rascunho: ['Rascunho', ''], aprovado: ['Aprovado', 'b-rose'], baixado: ['Baixado', 'b-ok'], agendado: ['Agendado', 'b-warn'], publicado: ['Publicado', 'b-ok'] };

const S = { user: null, perfil: null, lojas: [], loja: null, planos: [], urls: new Map(), blobs: new Map(), W: null };

/* ---------------- utilidades ---------------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const moeda = (v) => v == null || v === '' ? '' : 'R$ ' + Number(v).toFixed(2).replace('.', ',');
const data = (d) => d ? new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('pt-BR') : '';
const dataHora = (d) => d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
const slug = (s) => String(s || 'arte').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'arte';
const uid = () => crypto.randomUUID();

async function q(p) { const { data, error } = await p; if (error) throw error; return data; }

function toast(msg, erro = false) {
  const t = document.createElement('div'); t.className = 'toast' + (erro ? ' err' : ''); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), erro ? 5200 : 2800);
}
function falha(e) { console.error(e); toast(traduzErro(e?.message || String(e)), true); }
function traduzErro(m) {
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/Email not confirmed/i.test(m)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
  if (/User already registered/i.test(m)) return 'Este e-mail já tem cadastro. Faça login.';
  if (/Password should be/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/row-level security/i.test(m)) return 'Você não tem permissão para isso.';
  if (/Failed to fetch/i.test(m)) return 'Sem conexão. Verifique a internet.';
  return m;
}

function modal(html, { grande = false } = {}) {
  const ov = document.createElement('div'); ov.className = 'ov';
  ov.innerHTML = `<div class="md ${grande ? 'lg' : ''}">${html}</div>`;
  document.body.appendChild(ov);
  const fechar = () => ov.remove();
  ov.addEventListener('mousedown', (e) => { if (e.target === ov) fechar(); });
  $$('[data-fechar]', ov).forEach((b) => b.onclick = fechar);
  return { el: ov, fechar };
}
function confirmar(texto, botao = 'Confirmar', perigo = false) {
  return new Promise((res) => {
    const m = modal(`<h2>Confirme</h2><p class="mute" style="margin:12px 0 20px">${texto}</p>
      <div class="row" style="justify-content:flex-end"><button class="btn" data-n>Voltar</button><button class="btn ${perigo ? 'danger' : 'pri'}" data-s>${esc(botao)}</button></div>`);
    $('[data-n]', m.el).onclick = () => { m.fechar(); res(false); };
    $('[data-s]', m.el).onclick = () => { m.fechar(); res(true); };
  });
}
async function ocupado(btn, fn) {
  const txt = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
  try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = txt; }
}

const ICON = {
  home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  img: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>',
  tag: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  truck: '<path d="M1 3h15v13H1zM16 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
  send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
  layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  brush: '<path d="M9.06 11.9l8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08"/><path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  card: '<rect x="1" y="4" width="22" height="16" rx="2"/><path d="M1 10h22"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  store: '<path d="M3 9l1-5h16l1 5M3 9h18v11H3zM9 20v-6h6v6"/>',
  chart: '<path d="M3 3v18h18M7 15l4-4 3 3 5-6"/>',
  cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>',
  menu: '<path d="M3 12h18M3 6h18M3 18h18"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
};
const ic = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[n] || ''}</svg>`;

/* ---------------- arquivos ---------------- */
async function urlsAssinadas(paths) {
  const faltam = [...new Set(paths.filter((p) => p && !S.urls.has(p)))];
  if (faltam.length) {
    const r = await sb.storage.from('midia').createSignedUrls(faltam, 60 * 60 * 6);
    (r.data || []).forEach((x) => { if (x.signedUrl) S.urls.set(x.path, x.signedUrl); });
  }
  return (p) => S.urls.get(p) || '';
}
async function imagemDoStorage(path) {
  if (!path) return null;
  if (!S.blobs.has(path)) {
    const { data: b, error } = await sb.storage.from('midia').download(path);
    if (error) return null;
    S.blobs.set(path, URL.createObjectURL(b));
  }
  return carregarImg(S.blobs.get(path));
}
function carregarImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }

async function comprimir(file, max = 1600, tipo = 'image/jpeg') {
  let fonte;
  try { fonte = await createImageBitmap(file); } catch (e) { fonte = await carregarImg(URL.createObjectURL(file)); }
  const k = Math.min(1, max / Math.max(fonte.width, fonte.height));
  const c = document.createElement('canvas'); c.width = Math.round(fonte.width * k); c.height = Math.round(fonte.height * k);
  const x = c.getContext('2d');
  if (tipo === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
  x.drawImage(fonte, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, tipo, 0.86));
  return { blob, w: c.width, h: c.height };
}
async function hashArquivo(file) {
  const d = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/* ---------------- sessão e dados base ---------------- */
const ehAdmin = () => !!S.perfil?.super_admin;
const membro = (t) => S.lojas.some((l) => l.id === t && l._membro);
const papelNa = (t) => S.lojas.find((l) => l.id === t)?._papel;
const podeGerir = () => ehAdmin() || ['dono', 'gerente'].includes(papelNa(S.loja?.id));
const servico = () => ehAdmin() && S.loja && !membro(S.loja.id);

async function log(acao, detalhe = null) {
  if (!S.loja) return;
  try { await sb.from('audit_logs').insert({ tenant_id: S.loja.id, user_id: S.user.id, acao, detalhe }); } catch (e) { /* registro não bloqueia */ }
}

async function carregarBase() {
  S.perfil = await q(sb.from('profiles').select('*').eq('id', S.user.id).maybeSingle());
  if (!S.perfil) { await new Promise((r) => setTimeout(r, 800)); S.perfil = await q(sb.from('profiles').select('*').eq('id', S.user.id).maybeSingle()); }
  S.planos = await q(sb.from('plans').select('*').order('ordem'));
  const vinc = await q(sb.from('tenant_users').select('papel, status, tenants(*, plans(*))').eq('user_id', S.user.id).eq('status', 'ativo'));
  S.lojas = vinc.filter((v) => v.tenants).map((v) => ({ ...v.tenants, _membro: true, _papel: v.papel }));
  if (!S.lojas.length && !ehAdmin()) {
    const nome = S.user.user_metadata?.loja;
    if (nome) {
      await q(sb.rpc('criar_minha_loja', { p_nome: nome, p_segmento: S.user.user_metadata?.segmento || 'Roupas', p_whatsapp: S.user.user_metadata?.whatsapp || null }));
      return carregarBase();
    }
  }
  const salva = localStorage.getItem('ff_loja');
  S.loja = S.lojas.find((l) => l.id === salva) || S.lojas[0] || null;
  if (ehAdmin() && salva && S.loja?.id !== salva) {
    const l = await q(sb.from('tenants').select('*, plans(*)').eq('id', salva).maybeSingle());
    if (l) S.loja = l;
  }
}

async function trocarLoja(id) {
  let l = S.lojas.find((x) => x.id === id);
  if (!l && ehAdmin()) l = await q(sb.from('tenants').select('*, plans(*)').eq('id', id).single());
  S.loja = l; S.W = null;
  localStorage.setItem('ff_loja', id);
  ir('inicio');
}
async function recarregarLoja() {
  if (!S.loja) return;
  const l = await q(sb.from('tenants').select('*, plans(*)').eq('id', S.loja.id).single());
  Object.assign(S.loja, l);
  const i = S.lojas.findIndex((x) => x.id === l.id); if (i >= 0) Object.assign(S.lojas[i], l);
}
function lojaBloqueada() {
  const l = S.loja; if (!l) return 'Nenhuma loja selecionada.';
  if (l.status === 'suspensa') return 'Esta loja está suspensa. Fale com a administradora do Fashion Flow.';
  if (l.status === 'cancelada') return 'A assinatura desta loja foi cancelada.';
  if (l.status === 'teste' && l.vence_em && new Date(l.vence_em + 'T23:59:59') < new Date()) return 'O período de teste terminou. Escolha um plano e pague para continuar criando.';
  if (l.status === 'ativa' && l.vence_em && new Date(l.vence_em + 'T23:59:59').getTime() + 3 * 864e5 < Date.now()) return 'A assinatura está com o pagamento em atraso. Pague para continuar criando.';
  return null;
}

/* ---------------- rotas ---------------- */
const ROTAS_LOJA = {
  inicio: ['Início', 'home', vInicio], criar: ['Criar publicação', 'plus', vCriar], fotos: ['Fotos', 'img', vFotos],
  produtos: ['Produtos', 'tag', vProdutos], fornecedores: ['Fornecedores', 'truck', vFornecedores], publicacoes: ['Publicações', 'send', vPublicacoes],
  modelos: ['Modelos', 'layout', vModelos], identidade: ['Identidade visual', 'brush', vIdentidade], equipe: ['Equipe', 'users', vEquipe], assinatura: ['Assinatura', 'card', vAssinatura],
};
const ROTAS_ADM = {
  'adm-painel': ['Painel geral', 'chart', vAdmPainel], 'adm-lojas': ['Lojas', 'store', vAdmLojas], 'adm-planos': ['Planos', 'card', vAdmPlanos],
  'adm-pagamentos': ['Pagamentos', 'card', vAdmPagamentos], 'adm-modelos': ['Modelos oficiais', 'grid', vAdmModelos], 'adm-consumo': ['Consumo de IA', 'cpu', vAdmConsumo],
};
function ir(r) { if (location.hash !== '#/' + r) location.hash = '#/' + r; else render(); }
window.addEventListener('hashchange', () => render());

function rotaAtual() {
  const r = location.hash.replace('#/', '') || '';
  if (ROTAS_LOJA[r] || ROTAS_ADM[r] || r === 'mais') return r;
  return ehAdmin() && !S.loja ? 'adm-painel' : 'inicio';
}

function shell(r) {
  const navLoja = S.loja ? Object.entries(ROTAS_LOJA).map(([k, [t, i]]) => `<button class="nav ${k === r ? 'on' : ''}" data-ir="${k}">${ic(i)}${t}</button>`).join('') : '';
  const navAdm = ehAdmin() ? `<div class="sec">Administração</div>` + Object.entries(ROTAS_ADM).map(([k, [t, i]]) => `<button class="nav ${k === r ? 'on' : ''}" data-ir="${k}">${ic(i)}${t}</button>`).join('') : '';
  const opcoesLoja = [...S.lojas, ...(S.loja && !S.lojas.find((l) => l.id === S.loja.id) ? [S.loja] : [])];
  const seletor = opcoesLoja.length > 1 || (S.loja && ehAdmin())
    ? `<select class="in" id="troca-loja" style="max-width:260px;min-height:38px;padding:7px 10px">${opcoesLoja.map((l) => `<option value="${l.id}" ${l.id === S.loja?.id ? 'selected' : ''}>${esc(l.nome)}</option>`).join('')}${ehAdmin() ? '<option value="__todas">Outra loja…</option>' : ''}</select>`
    : `<b>${esc(S.loja?.nome || '')}</b>`;
  const bl = S.loja ? lojaBloqueada() : null;
  $('#app').innerHTML = `
  <div class="shell">
    <aside class="side">
      <div class="brand"><i></i>Fashion Flow</div>
      ${S.loja ? `<div class="sec">${esc(S.loja.nome)}</div>` : ''}${navLoja}${navAdm}
      <div style="flex:1"></div>
      <div class="tiny" style="color:#B9A9BC;padding:8px 10px">${esc(S.perfil?.email || '')}</div>
      <button class="nav" data-sair>${ic('out')}Sair</button>
    </aside>
    <div class="main">
      <div class="top">
        <div class="grow row" style="gap:12px"><span class="mbrand"><i></i>Fashion Flow</span></div>
        ${S.loja ? seletor : ''}
      </div>
      <div class="content">
        ${servico() ? `<div class="svc" style="margin-bottom:14px"><b>Modo serviço:</b> você está trabalhando na loja ${esc(S.loja.nome)} como administradora. O que você criar fica marcado como feito por você.</div>` : ''}
        ${bl && ROTAS_LOJA[r] ? `<div class="svc" style="margin-bottom:14px;background:var(--errbg);border-color:#F3C4BD;color:var(--err)"><span class="grow">${esc(bl)}</span>${r !== 'assinatura' ? '<button class="btn sm pri" data-ir="assinatura">Ver planos e pagar</button>' : ''}</div>` : ''}
        <div id="view"></div>
      </div>
    </div>
    <nav class="bottom">
      ${S.loja ? `
      <button data-ir="inicio" class="${r === 'inicio' ? 'on' : ''}">${ic('home')}Início</button>
      <button data-ir="fotos" class="${r === 'fotos' ? 'on' : ''}">${ic('img')}Fotos</button>
      <button data-ir="criar" class="fab"><span class="bx">${ic('plus')}</span></button>
      <button data-ir="publicacoes" class="${r === 'publicacoes' ? 'on' : ''}">${ic('send')}Posts</button>
      <button data-ir="mais" class="${r === 'mais' ? 'on' : ''}">${ic('menu')}Mais</button>` : `
      <button data-ir="adm-painel" class="${r === 'adm-painel' ? 'on' : ''}">${ic('chart')}Painel</button>
      <button data-ir="adm-lojas" class="${r === 'adm-lojas' ? 'on' : ''}">${ic('store')}Lojas</button>
      <button data-ir="mais" class="${r === 'mais' ? 'on' : ''}">${ic('menu')}Mais</button>`}
    </nav>
  </div>`;
  $$('[data-ir]').forEach((b) => b.onclick = () => ir(b.dataset.ir));
  $$('[data-sair]').forEach((b) => b.onclick = sair);
  const sel = $('#troca-loja');
  if (sel) sel.onchange = () => { if (sel.value === '__todas') ir('adm-lojas'); else trocarLoja(sel.value); };
}

async function render() {
  if (!S.user) return telaLogin();
  if (!S.loja && !ehAdmin()) return telaCriarLoja();
  const r = rotaAtual();
  shell(r);
  const v = $('#view');
  v.innerHTML = '<div class="empty"><span class="spin"></span></div>';
  try {
    if (r === 'mais') return vMais(v);
    const def = ROTAS_LOJA[r] || ROTAS_ADM[r];
    if (ROTAS_ADM[r] && !ehAdmin()) return ir('inicio');
    if (ROTAS_LOJA[r] && !S.loja) return ir('adm-painel');
    await def[2](v);
  } catch (e) { falha(e); v.innerHTML = `<div class="empty">Não consegui carregar esta tela.<br><span class="small">${esc(traduzErro(e.message || ''))}</span></div>`; }
}

function vMais(v) {
  const itens = [
    ...(S.loja ? Object.entries(ROTAS_LOJA).filter(([k]) => !['inicio', 'fotos', 'criar', 'publicacoes'].includes(k)) : []),
    ...(ehAdmin() ? Object.entries(ROTAS_ADM) : []),
  ];
  v.innerHTML = `<div class="card lista-mais" style="padding:6px 12px">
    ${itens.map(([k, [t, i]]) => `<button class="nav" data-ir="${k}">${ic(i)}${t}</button>`).join('')}
    <button class="nav" data-sair>${ic('out')}Sair</button></div>
    <p class="tiny mute" style="text-align:center;margin-top:14px">${esc(S.perfil?.email || '')}</p>`;
  $$('[data-ir]', v).forEach((b) => b.onclick = () => ir(b.dataset.ir));
  $$('[data-sair]', v).forEach((b) => b.onclick = sair);
}

/* ---------------- login ---------------- */
function telaLogin(modo = 'entrar') {
  $('#app').innerHTML = `
  <div class="auth">
    <div class="art">
      <div class="brand" style="padding:0"><i></i>Fashion Flow</div>
      <div><h1>Da foto do fornecedor ao post pronto, com a cara da sua loja.</h1>
      <p style="opacity:.85;max-width:440px;line-height:1.6;margin-top:16px">Suba as fotos, a inteligência artificial reconhece a peça, você marca tamanhos e cores, escolhe o modelo e a legenda sai pronta.</p></div>
      <div class="tiny" style="opacity:.7">Fashion Flow — da foto à publicação.</div>
    </div>
    <div class="frm"><div class="stack">
      <div class="tabs"><button data-m="entrar" class="${modo === 'entrar' ? 'on' : ''}">Entrar</button><button data-m="criar" class="${modo === 'criar' ? 'on' : ''}">Criar conta</button></div>
      <form id="fa" class="stack">
        ${modo === 'criar' ? `
        <div><label class="f">Seu nome</label><input class="in" name="nome" required></div>
        <div><label class="f">Nome da loja</label><input class="in" name="loja" required></div>
        <div><label class="f">Segmento</label><select class="in" name="segmento">${SEGMENTOS.map((s) => `<option>${s}</option>`).join('')}</select></div>
        <div><label class="f">WhatsApp da loja</label><input class="in" name="whatsapp" inputmode="tel" placeholder="(32) 99999-9999"></div>` : ''}
        <div><label class="f">E-mail</label><input class="in" name="email" type="email" autocomplete="email" required></div>
        <div><label class="f">Senha</label><input class="in" name="senha" type="password" autocomplete="${modo === 'criar' ? 'new-password' : 'current-password'}" minlength="6" required></div>
        <button class="btn pri full" type="submit">${modo === 'criar' ? 'Criar conta e testar 7 dias' : 'Entrar'}</button>
        ${modo === 'entrar' ? '<button class="btn ghost full" type="button" id="esqueci">Esqueci minha senha</button>' : ''}
      </form>
      <div id="msg"></div>
    </div></div>
  </div>`;
  $$('[data-m]').forEach((b) => b.onclick = () => telaLogin(b.dataset.m));
  $('#fa').onsubmit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const btn = $('button[type=submit]', e.target);
    await ocupado(btn, async () => {
      try {
        if (modo === 'criar') {
          const { data: d, error } = await sb.auth.signUp({ email: f.email, password: f.senha, options: { emailRedirectTo: location.origin + location.pathname, data: { nome: f.nome, loja: f.loja, segmento: f.segmento, whatsapp: f.whatsapp } } });
          if (error) throw error;
          if (!d.session) $('#msg').innerHTML = `<div class="svc" style="background:var(--okbg);border-color:#CDE9D8;color:var(--ok)">Conta criada. Enviamos um link para <b>${esc(f.email)}</b>. Abra o e-mail, confirme e depois entre aqui.</div>`;
        } else {
          const { error } = await sb.auth.signInWithPassword({ email: f.email, password: f.senha });
          if (error) throw error;
        }
      } catch (err) { falha(err); }
    });
  };
  const esq = $('#esqueci');
  if (esq) esq.onclick = async () => {
    const email = $('input[name=email]').value.trim();
    if (!email) return toast('Digite seu e-mail primeiro', true);
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) return falha(error);
    toast('Enviamos um link para criar uma nova senha.');
  };
}

function telaNovaSenha() {
  $('#app').innerHTML = `<div class="auth"><div class="art"><div class="brand" style="padding:0"><i></i>Fashion Flow</div><h1>Crie sua senha</h1><div></div></div>
  <div class="frm"><div><form id="fs" class="stack"><div><label class="f">Nova senha</label><input class="in" type="password" name="s" minlength="6" required></div>
  <button class="btn pri full">Salvar senha</button></form></div></div></div>`;
  $('#fs').onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: e.target.s.value });
    if (error) return falha(error);
    toast('Senha salva.'); history.replaceState(null, '', location.pathname); iniciarApp();
  };
}

function telaCriarLoja() {
  $('#app').innerHTML = `<div class="auth"><div class="art"><div class="brand" style="padding:0"><i></i>Fashion Flow</div><h1>Vamos cadastrar sua loja</h1><div></div></div>
  <div class="frm"><div><form id="fl" class="stack">
    <div><label class="f">Nome da loja</label><input class="in" name="nome" required></div>
    <div><label class="f">Segmento</label><select class="in" name="seg">${SEGMENTOS.map((s) => `<option>${s}</option>`).join('')}</select></div>
    <div><label class="f">WhatsApp</label><input class="in" name="whats" inputmode="tel"></div>
    <button class="btn pri full">Criar loja e testar 7 dias</button>
    <button class="btn ghost full" type="button" data-sair>Sair</button>
  </form></div></div></div>`;
  $('[data-sair]').onclick = sair;
  $('#fl').onsubmit = async (e) => {
    e.preventDefault(); const f = e.target;
    await ocupado($('button', f), async () => {
      try { await q(sb.rpc('criar_minha_loja', { p_nome: f.nome.value, p_segmento: f.seg.value, p_whatsapp: f.whats.value || null })); await carregarBase(); ir('identidade'); } catch (err) { falha(err); }
    });
  };
}

async function sair() { await sb.auth.signOut(); localStorage.removeItem('ff_loja'); location.hash = ''; }

/* ---------------- início ---------------- */
async function consumo() { return q(sb.rpc('consumo_loja', { t: S.loja.id })); }
function barra(usado, limite) { const p = limite ? Math.min(100, Math.round(usado / limite * 100)) : 0; return `<div class="bar"><i style="width:${p}%;${p >= 90 ? 'background:var(--err)' : ''}"></i></div>`; }

async function vInicio(v) {
  const [c, nProd, posts, semPost] = await Promise.all([
    consumo(),
    sb.from('products').select('id', { count: 'exact', head: true }).eq('tenant_id', S.loja.id),
    q(sb.from('posts').select('id,imagem_path,legenda,status,created_at').eq('tenant_id', S.loja.id).order('created_at', { ascending: false }).limit(6)),
    sb.from('media_assets').select('id', { count: 'exact', head: true }).eq('tenant_id', S.loja.id).in('status', ['recebida', 'analisada']),
  ]);
  const u = await urlsAssinadas(posts.map((p) => p.imagem_path));
  const st = STATUS_LOJA[S.loja.status] || ['', ''];
  v.innerHTML = `
  <div class="stack">
    <div class="card row between" style="background:linear-gradient(120deg,#2B1E2F,#6A3157);color:#fff;border:0">
      <div><div class="small" style="opacity:.8">Olá${S.perfil?.nome ? ', ' + esc(S.perfil.nome.split(' ')[0]) : ''}</div><h1 style="margin-top:4px">${esc(S.loja.nome)}</h1>
      <div class="row small" style="margin-top:8px;opacity:.9"><span class="badge ${st[1]}">${st[0]}</span> Plano ${esc(c.plano || '—')}${S.loja.vence_em ? ' · vence em ' + data(S.loja.vence_em) : ''}</div></div>
      <button class="btn pri" data-ir="criar">${ic('plus')} Criar publicação</button>
    </div>
    <div class="grid g4">
      <div class="card kpi"><div class="l">Fotos este mês</div><div class="v">${c.fotos_mes}<span class="small mute"> / ${c.limite_fotos}</span></div>${barra(c.fotos_mes, c.limite_fotos)}</div>
      <div class="card kpi"><div class="l">IA usada este mês</div><div class="v">${c.ia_usada}<span class="small mute"> / ${c.limite_ia}</span></div>${barra(c.ia_usada, c.limite_ia)}</div>
      <div class="card kpi"><div class="l">Produtos</div><div class="v">${nProd.count || 0}</div><div class="tiny mute" style="margin-top:8px">${semPost.count || 0} fotos esperando publicação</div></div>
      <div class="card kpi"><div class="l">Armazenamento</div><div class="v">${c.armazenamento_mb}<span class="small mute"> MB</span></div>${barra(c.armazenamento_mb, c.limite_armazenamento_mb)}</div>
    </div>
    ${!S.loja.logo_path ? `<div class="card row between"><div><h3>Coloque a logo e as cores da loja</h3><p class="small mute" style="margin:4px 0 0">Assim todas as artes saem com a sua identidade.</p></div><button class="btn" data-ir="identidade">Configurar</button></div>` : ''}
    <div class="card"><div class="row between" style="margin-bottom:12px"><h3>Últimas publicações</h3><button class="btn sm ghost" data-ir="publicacoes">Ver todas</button></div>
      ${posts.length ? `<div class="grid gauto">${posts.map((p) => `<div><div class="thumb">${p.imagem_path ? `<img src="${u(p.imagem_path)}" loading="lazy">` : ''}<span class="tag badge ${STATUS_POST[p.status]?.[1]}">${STATUS_POST[p.status]?.[0]}</span></div><div class="tiny mute" style="margin-top:6px">${dataHora(p.created_at)}</div></div>`).join('')}</div>`
      : `<div class="empty">Nenhuma publicação ainda.<br><button class="btn pri" style="margin-top:14px" data-ir="criar">Criar a primeira</button></div>`}
    </div>
  </div>`;
  $$('[data-ir]', v).forEach((b) => b.onclick = () => ir(b.dataset.ir));
}

/* ---------------- fornecedores ---------------- */
async function listaFornecedores() { return q(sb.from('suppliers').select('*').eq('tenant_id', S.loja.id).order('nome')); }

function formFornecedor(f = {}) {
  return new Promise((res) => {
    const m = modal(`<h2>${f.id ? 'Editar' : 'Novo'} fornecedor</h2>
    <form class="stack" style="margin-top:16px">
      <div><label class="f">Nome</label><input class="in" name="nome" value="${esc(f.nome)}" required></div>
      <div class="grid g2"><div><label class="f">Contato</label><input class="in" name="contato" value="${esc(f.contato)}"></div>
      <div><label class="f">WhatsApp</label><input class="in" name="whatsapp" value="${esc(f.whatsapp)}" inputmode="tel"></div>
      <div><label class="f">Instagram</label><input class="in" name="instagram" value="${esc(f.instagram)}"></div>
      <div><label class="f">Site</label><input class="in" name="site" value="${esc(f.site)}"></div></div>
      <div><label class="f">Observações</label><textarea class="in" name="observacoes" style="min-height:80px">${esc(f.observacoes)}</textarea></div>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-fechar>Cancelar</button><button class="btn pri">Salvar</button></div>
    </form>`);
    $('form', m.el).onsubmit = async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target));
      try {
        const r = f.id ? await q(sb.from('suppliers').update(d).eq('id', f.id).select().single())
          : await q(sb.from('suppliers').insert({ ...d, tenant_id: S.loja.id }).select().single());
        m.fechar(); toast('Fornecedor salvo'); res(r);
      } catch (err) { falha(err); }
    };
  });
}

async function vFornecedores(v) {
  const [lista, fotos] = await Promise.all([listaFornecedores(), q(sb.from('media_assets').select('supplier_id').eq('tenant_id', S.loja.id))]);
  const cont = {}; fotos.forEach((f) => { cont[f.supplier_id] = (cont[f.supplier_id] || 0) + 1; });
  v.innerHTML = `<div class="stack">
    <div class="row between"><h1>Fornecedores</h1><button class="btn pri" id="novo">${ic('plus')} Novo fornecedor</button></div>
    ${lista.length ? `<div class="card tw"><table class="table"><thead><tr><th>Nome</th><th>Contato</th><th>WhatsApp</th><th>Fotos</th><th></th></tr></thead><tbody>
    ${lista.map((f) => `<tr><td><b>${esc(f.nome)}</b>${f.instagram ? `<div class="tiny mute">${esc(f.instagram)}</div>` : ''}</td><td>${esc(f.contato)}</td><td>${f.whatsapp ? `<a href="https://wa.me/55${esc(f.whatsapp.replace(/\D/g, ''))}" target="_blank">${esc(f.whatsapp)}</a>` : ''}</td><td>${cont[f.id] || 0}</td>
    <td style="text-align:right;white-space:nowrap"><button class="btn sm" data-fotos="${f.id}">Fotos</button> <button class="btn sm ghost" data-ed="${f.id}">Editar</button> <button class="btn sm ghost danger" data-del="${f.id}">Excluir</button></td></tr>`).join('')}
    </tbody></table></div>` : `<div class="card empty">Cadastre os fornecedores para organizar as fotos que eles mandam.</div>`}
  </div>`;
  $('#novo').onclick = async () => { await formFornecedor(); render(); };
  $$('[data-ed]', v).forEach((b) => b.onclick = async () => { await formFornecedor(lista.find((x) => x.id === b.dataset.ed)); render(); });
  $$('[data-fotos]', v).forEach((b) => b.onclick = () => { sessionStorage.setItem('ff_filtro_forn', b.dataset.fotos); ir('fotos'); });
  $$('[data-del]', v).forEach((b) => b.onclick = async () => {
    if (!await confirmar('Excluir este fornecedor? As fotos continuam na loja, só ficam sem fornecedor.', 'Excluir', true)) return;
    try { await q(sb.from('suppliers').delete().eq('id', b.dataset.del)); toast('Fornecedor excluído'); render(); } catch (e) { falha(e); }
  });
}

/* ---------------- fotos ---------------- */
async function enviarFotos(files, supplierId, aoProgresso) {
  const bl = lojaBloqueada(); if (bl) throw new Error(bl);
  const c = await consumo();
  const livres = c.limite_fotos - c.fotos_mes;
  if (livres <= 0) throw new Error(`Limite de ${c.limite_fotos} fotos do mês atingido no plano ${c.plano}.`);
  const lista = [...files].filter((f) => /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name)).slice(0, livres);
  const lote = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const criados = []; let repetidas = 0;
  for (let i = 0; i < lista.length; i++) {
    const f = lista[i];
    aoProgresso?.(i, lista.length);
    const hash = await hashArquivo(f);
    const { data: ja } = await sb.from('media_assets').select('id').eq('tenant_id', S.loja.id).eq('hash', hash).limit(1);
    if (ja?.length) { repetidas++; continue; }
    const { blob, w, h } = await comprimir(f);
    const path = `${S.loja.id}/fotos/${uid()}.jpg`;
    const up = await sb.storage.from('midia').upload(path, blob, { contentType: 'image/jpeg' });
    if (up.error) throw up.error;
    const row = await q(sb.from('media_assets').insert({ tenant_id: S.loja.id, supplier_id: supplierId || null, storage_path: path, nome_original: f.name, mime: 'image/jpeg', tamanho_bytes: blob.size, largura: w, altura: h, hash, lote, enviado_por: S.user.id }).select().single());
    criados.push(row);
  }
  aoProgresso?.(lista.length, lista.length);
  if (files.length > lista.length && livres < files.length) toast(`Só ${livres} fotos cabiam no limite do plano este mês.`, true);
  if (repetidas) toast(`${repetidas} foto(s) repetida(s) não foram enviadas de novo.`);
  if (criados.length) log('fotos_enviadas', { quantidade: criados.length, fornecedor: supplierId });
  return criados;
}

function areaUpload(id) {
  return `<label class="drop" id="${id}"><input type="file" accept="image/*" multiple hidden>
    <div style="font-weight:600">Toque para escolher fotos ou arraste aqui</div>
    <div class="small mute" style="margin-top:4px">Pode mandar várias de uma vez — da galeria ou da câmera</div>
    <div class="prog small" style="margin-top:8px"></div></label>`;
}
function ligarUpload(el, obterFornecedor, aoTerminar) {
  const input = $('input', el);
  const go = async (files) => {
    if (!files?.length) return;
    const p = $('.prog', el);
    try {
      const novos = await enviarFotos(files, obterFornecedor(), (i, n) => { p.innerHTML = i < n ? `<span class="spin"></span> Enviando ${i + 1} de ${n}…` : ''; });
      if (novos.length) toast(`${novos.length} foto(s) enviada(s)`);
      aoTerminar?.(novos);
    } catch (e) { p.innerHTML = ''; falha(e); }
  };
  input.onchange = () => go(input.files);
  el.ondragover = (e) => { e.preventDefault(); el.classList.add('over'); };
  el.ondragleave = () => el.classList.remove('over');
  el.ondrop = (e) => { e.preventDefault(); el.classList.remove('over'); go(e.dataTransfer.files); };
}

async function vFotos(v) {
  const forn = await listaFornecedores();
  let filtro = sessionStorage.getItem('ff_filtro_forn') || ''; sessionStorage.removeItem('ff_filtro_forn');
  let status = '';
  const desenhar = async () => {
    let qy = sb.from('media_assets').select('*, suppliers(nome), products(nome)').eq('tenant_id', S.loja.id).order('created_at', { ascending: false }).limit(200);
    if (filtro === '_sem') qy = qy.is('supplier_id', null); else if (filtro) qy = qy.eq('supplier_id', filtro);
    if (status) qy = qy.eq('status', status);
    const fotos = await q(qy);
    const u = await urlsAssinadas(fotos.map((f) => f.storage_path));
    const g = $('#galeria', v);
    g.innerHTML = fotos.length ? `<div class="grid gauto">${fotos.map((f) => `
      <div><div class="thumb" data-abrir="${f.id}"><img src="${u(f.storage_path)}" loading="lazy">
        <span class="tag badge ${f.status === 'usada' ? 'b-ok' : f.status === 'analisada' ? 'b-rose' : ''}">${{ recebida: 'Nova', analisada: 'Analisada', usada: 'Publicada', descartada: 'Descartada' }[f.status]}</span></div>
        <div class="tiny" style="margin-top:6px"><b>${esc(f.products?.nome || f.ia_sugestao?.tipo || '')}</b></div>
        <div class="tiny mute">${esc(f.suppliers?.nome || 'Sem fornecedor')} · ${data(f.created_at)}</div></div>`).join('')}</div>`
      : `<div class="empty">Nenhuma foto aqui ainda.</div>`;
    $$('[data-abrir]', g).forEach((t) => t.onclick = () => detalheFoto(fotos.find((x) => x.id === t.dataset.abrir), forn, desenhar));
  };
  v.innerHTML = `<div class="stack">
    <div class="row between"><h1>Central de fotos</h1></div>
    <div class="card stack">
      <div class="grid g2"><div><label class="f">Fornecedor destas fotos</label><select class="in" id="up-forn"><option value="">Sem fornecedor</option>${forn.map((f) => `<option value="${f.id}" ${f.id === filtro ? 'selected' : ''}>${esc(f.nome)}</option>`).join('')}</select></div>
      <div style="align-self:end"><button class="btn" id="nf">${ic('plus')} Novo fornecedor</button></div></div>
      ${areaUpload('up')}
    </div>
    <div class="row"><select class="in" id="ff" style="max-width:240px"><option value="">Todos os fornecedores</option><option value="_sem">Sem fornecedor</option>${forn.map((f) => `<option value="${f.id}" ${f.id === filtro ? 'selected' : ''}>${esc(f.nome)}</option>`).join('')}</select>
    <select class="in" id="fs" style="max-width:200px"><option value="">Todas</option><option value="recebida">Novas</option><option value="analisada">Analisadas</option><option value="usada">Publicadas</option></select></div>
    <div id="galeria"></div>
  </div>`;
  ligarUpload($('#up', v), () => $('#up-forn', v).value, desenhar);
  $('#nf', v).onclick = async () => { const f = await formFornecedor(); if (f) render(); };
  $('#ff', v).onchange = (e) => { filtro = e.target.value; desenhar(); };
  $('#fs', v).onchange = (e) => { status = e.target.value; desenhar(); };
  await desenhar();
}

function detalheFoto(f, forn, depois) {
  const u = S.urls.get(f.storage_path);
  const ia = f.ia_sugestao;
  const m = modal(`<div class="grid g2"><img src="${u}" style="width:100%;border-radius:12px">
    <div class="stack"><h2>${esc(f.products?.nome || ia?.tipo || 'Foto')}</h2>
      <div class="small mute">Recebida em ${dataHora(f.created_at)}${f.nome_original ? '<br>' + esc(f.nome_original) : ''}</div>
      <div><label class="f">Fornecedor</label><select class="in" id="df">${['<option value="">Sem fornecedor</option>', ...forn.map((x) => `<option value="${x.id}" ${x.id === f.supplier_id ? 'selected' : ''}>${esc(x.nome)}</option>`)].join('')}</select></div>
      ${ia ? `<div class="ia-box small"><b>A IA viu:</b> ${esc([ia.tipo, ...(ia.cores || []), ia.estampa, ia.modelagem, ia.estilo].filter(Boolean).join(' · '))}</div>` : ''}
      <button class="btn pri" id="usar">Criar publicação com esta foto</button>
      <div class="row"><button class="btn ghost danger" id="del">Excluir foto</button><div class="grow"></div><button class="btn" data-fechar>Fechar</button></div>
    </div></div>`, { grande: true });
  $('#df', m.el).onchange = async (e) => { try { await q(sb.from('media_assets').update({ supplier_id: e.target.value || null }).eq('id', f.id)); toast('Fornecedor atualizado'); depois?.(); } catch (er) { falha(er); } };
  $('#usar', m.el).onclick = () => { m.fechar(); S.W = { passo: 2, supplier_id: f.supplier_id, foto: f, produto: f.product_id ? { id: f.product_id } : null }; ir('criar'); };
  $('#del', m.el).onclick = async () => {
    if (!await confirmar('Excluir esta foto de vez? Ela some da loja e não dá para recuperar.', 'Excluir', true)) return;
    try { await sb.storage.from('midia').remove([f.storage_path]); await q(sb.from('media_assets').delete().eq('id', f.id)); m.fechar(); toast('Foto excluída'); depois?.(); } catch (e) { falha(e); }
  };
}

/* ---------------- IA ---------------- */
async function ia(body) {
  const { data: d, error } = await sb.functions.invoke('ia', { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context.json(); msg = j.erro || msg; } catch (e) { /* usa a mensagem original */ }
    throw new Error(msg);
  }
  if (d?.erro) throw new Error(d.erro);
  return d.resultado;
}

/* ---------------- produto (formulário reaproveitado) ---------------- */
function htmlFormProduto(p = {}, sugestao = null, forn = []) {
  const cores = p.cores?.length ? p.cores : (sugestao?.cores || []);
  const tams = p.tamanhos || [];
  return `
  ${sugestao ? `<div class="ia-box small"><b>A IA identificou</b> <span class="mute">(confira e corrija o que precisar)</span><div style="margin-top:6px">${esc([sugestao.categoria, sugestao.tipo, sugestao.estampa, sugestao.modelagem, sugestao.estilo].filter(Boolean).join(' · '))}</div>
    ${sugestao.detalhes?.length ? `<div class="tiny" style="margin-top:4px">Detalhes: ${esc(sugestao.detalhes.join(', '))}</div>` : ''}</div>` : ''}
  <div><label class="f">Nome da peça</label><input class="in" name="nome" value="${esc(p.nome || '')}" placeholder="${esc(sugestao?.nome_sugerido || 'Ex.: Macacão Bella')}" required></div>
  <div class="grid g2">
    <div><label class="f">Tipo de peça</label><input class="in" name="tipo" value="${esc(p.tipo || sugestao?.tipo || '')}" placeholder="macacão, vestido, blusa…"></div>
    <div><label class="f">Categoria</label><input class="in" name="categoria" value="${esc(p.categoria || sugestao?.categoria || '')}"></div>
  </div>
  <div><label class="f">Tamanhos disponíveis</label>
    <div class="chips" id="tams">${TAMANHOS.map((t) => `<span class="chip ${tams.includes(t) ? 'on' : ''}" data-t="${t}">${t}</span>`).join('')}</div>
    <div class="chips" style="margin-top:7px">${NUMERACAO.map((t) => `<span class="chip ${tams.includes(t) ? 'on' : ''}" data-t="${t}">${t}</span>`).join('')}</div></div>
  <div><label class="f">Cores disponíveis</label>
    <div class="chips" id="cores">${cores.map((c) => `<span class="chip on" data-c="${esc(c)}">${esc(c)}</span>`).join('')}</div>
    <div class="row" style="margin-top:8px"><input class="in grow" id="nova-cor" placeholder="Adicionar cor (ex.: off-white)"><button type="button" class="btn sm" id="add-cor">Adicionar</button></div></div>
  <div class="grid g2">
    <div><label class="f">Preço de venda</label><input class="in" name="preco_venda" inputmode="decimal" value="${p.preco_venda ?? ''}" placeholder="0,00"></div>
    <div><label class="f">Código / referência</label><input class="in" name="codigo" value="${esc(p.codigo || '')}"></div>
  </div>
  ${forn.length ? `<div><label class="f">Fornecedor</label><select class="in" name="supplier_id"><option value="">Sem fornecedor</option>${forn.map((f) => `<option value="${f.id}" ${f.id === p.supplier_id ? 'selected' : ''}>${esc(f.nome)}</option>`).join('')}</select></div>` : ''}
  <div><label class="f">Observações para a legenda (opcional)</label><textarea class="in" name="descricao" style="min-height:70px" placeholder="Ex.: tecido com elastano, tem bolso, veste até o 44">${esc(p.descricao || '')}</textarea></div>`;
}
function ligarFormProduto(el) {
  $$('[data-t]', el).forEach((c) => c.onclick = () => c.classList.toggle('on'));
  const add = () => {
    const i = $('#nova-cor', el); const val = i.value.trim().toLowerCase(); if (!val) return;
    const s = document.createElement('span'); s.className = 'chip on'; s.dataset.c = val; s.textContent = val; s.onclick = () => s.classList.toggle('on');
    $('#cores', el).appendChild(s); i.value = '';
  };
  $('#add-cor', el).onclick = add;
  $('#nova-cor', el).onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
  $$('[data-c]', el).forEach((c) => c.onclick = () => c.classList.toggle('on'));
}
function lerFormProduto(form) {
  const f = Object.fromEntries(new FormData(form));
  const preco = String(f.preco_venda || '').replace(/[^\d,.]/g, '').replace(/\.(?=\d{3})/g, '').replace(',', '.');
  return {
    nome: f.nome.trim(), tipo: f.tipo?.trim() || null, categoria: f.categoria?.trim() || null, codigo: f.codigo?.trim() || null, descricao: f.descricao?.trim() || null,
    supplier_id: f.supplier_id === undefined ? undefined : (f.supplier_id || null),
    preco_venda: preco ? Number(preco) : null,
    tamanhos: $$('[data-t].on', form).map((c) => c.dataset.t),
    cores: $$('[data-c].on', form).map((c) => c.dataset.c),
  };
}

/* ---------------- criar publicação (fluxo principal) ---------------- */
const PASSOS = ['Fotos', 'Produto', 'Modelo', 'Legenda', 'Revisar'];

async function vCriar(v) {
  const bl = lojaBloqueada();
  if (bl) { v.innerHTML = `<div class="card empty">${esc(bl)}<br><button class="btn pri" style="margin-top:14px" id="pg">Ver planos e pagar</button></div>`; $('#pg', v).onclick = () => ir('assinatura'); return; }
  if (!S.W) S.W = { passo: 1 };
  const W = S.W;
  v.innerHTML = `<div class="stack">
    <div class="row between"><h1>Criar publicação</h1><button class="btn sm ghost" id="recomecar">Recomeçar</button></div>
    <div class="steps">${PASSOS.map((p, i) => `<div class="step ${i + 1 === W.passo ? 'on' : i + 1 < W.passo ? 'done' : ''}"><b>Passo ${i + 1}</b>${p}</div>`).join('')}</div>
    <div id="passo"></div></div>`;
  $('#recomecar', v).onclick = () => { S.W = { passo: 1 }; render(); };
  const el = $('#passo', v);
  const fn = [passoFotos, passoProduto, passoModelo, passoLegenda, passoRevisar][W.passo - 1];
  await fn(el, W);
}
function irPasso(n) { S.W.passo = n; render(); window.scrollTo(0, 0); }

async function passoFotos(el, W) {
  const forn = await listaFornecedores();
  const recentes = async () => {
    let qy = sb.from('media_assets').select('*').eq('tenant_id', S.loja.id).in('status', ['recebida', 'analisada']).order('created_at', { ascending: false }).limit(60);
    if (W.supplier_id) qy = qy.eq('supplier_id', W.supplier_id);
    const fotos = await q(qy);
    const u = await urlsAssinadas(fotos.map((f) => f.storage_path));
    $('#rec', el).innerHTML = fotos.length ? `<div class="grid gauto">${fotos.map((f) => `<div class="thumb ${W.foto?.id === f.id ? 'sel' : ''}" data-f="${f.id}"><img src="${u(f.storage_path)}" loading="lazy">${f.status === 'analisada' ? '<span class="tag badge b-rose">Analisada</span>' : ''}</div>`).join('')}</div>`
      : `<div class="empty small">Nenhuma foto esperando publicação${W.supplier_id ? ' deste fornecedor' : ''}. Envie acima.</div>`;
    $$('[data-f]', el).forEach((t) => t.onclick = () => { W.foto = fotos.find((x) => x.id === t.dataset.f); W.produto = W.foto.product_id ? { id: W.foto.product_id } : null; irPasso(2); });
  };
  el.innerHTML = `<div class="card stack">
    <div class="grid g2"><div><label class="f">1. Escolha o fornecedor</label><select class="in" id="pf"><option value="">Todos / sem fornecedor</option>${forn.map((f) => `<option value="${f.id}" ${f.id === W.supplier_id ? 'selected' : ''}>${esc(f.nome)}</option>`).join('')}</select></div>
    <div style="align-self:end"><button class="btn" id="nf">${ic('plus')} Novo fornecedor</button></div></div>
    <div><label class="f">2. Envie as fotos que o fornecedor mandou</label>${areaUpload('up2')}</div>
    <div><label class="f">3. Toque na foto da peça que vai postar</label><div id="rec"></div></div>
  </div>`;
  $('#pf', el).onchange = (e) => { W.supplier_id = e.target.value || null; recentes(); };
  $('#nf', el).onclick = async () => { const f = await formFornecedor(); if (f) { W.supplier_id = f.id; render(); } };
  ligarUpload($('#up2', el), () => W.supplier_id, (novos) => { if (novos.length === 1) { W.foto = novos[0]; W.produto = null; irPasso(2); } else recentes(); });
  await recentes();
}

async function passoProduto(el, W) {
  if (!W.foto) return irPasso(1);
  const forn = await listaFornecedores();
  const u = await urlsAssinadas([W.foto.storage_path]);
  if (W.produto?.id && !W.produto.nome) W.produto = await q(sb.from('products').select('*').eq('id', W.produto.id).single());
  const existentes = await q(sb.from('products').select('id,nome,tipo').eq('tenant_id', S.loja.id).order('created_at', { ascending: false }).limit(100));
  const montar = (sug) => {
    el.innerHTML = `<div class="grid g2">
      <div class="stack"><img src="${u(W.foto.storage_path)}" style="width:100%;border-radius:14px;max-height:70vh;object-fit:contain;background:#eee">
        ${existentes.length ? `<div><label class="f">Ou use um produto já cadastrado</label><select class="in" id="pe"><option value="">— produto novo —</option>${existentes.map((p) => `<option value="${p.id}" ${p.id === W.produto?.id ? 'selected' : ''}>${esc(p.nome || p.tipo)}</option>`).join('')}</select></div>` : ''}
      </div>
      <form class="card stack" id="fp">
        <div class="row between"><h3>Dados da peça</h3><button type="button" class="btn sm" id="reia">${sug ? 'Analisar de novo' : 'Identificar com IA'}</button></div>
        <div id="ia-st"></div>
        ${htmlFormProduto(W.produto || {}, sug, forn)}
        <div class="row" style="justify-content:space-between"><button type="button" class="btn" id="volta">Voltar</button><button class="btn pri">Salvar e escolher modelo</button></div>
      </form></div>`;
    const fp = $('#fp', el);
    ligarFormProduto(fp);
    $('#volta', el).onclick = () => irPasso(1);
    $('#reia', el).onclick = () => analisar(true);
    const pe = $('#pe', el);
    if (pe) pe.onchange = async () => { W.produto = pe.value ? await q(sb.from('products').select('*').eq('id', pe.value).single()) : null; montar(W.foto.ia_sugestao); };
    fp.onsubmit = async (e) => {
      e.preventDefault();
      const d = lerFormProduto(fp);
      if (!d.nome) return toast('Coloque o nome da peça', true);
      await ocupado($('button.pri', fp), async () => {
        try {
          const dados = { ...d, ia_dados: W.foto.ia_sugestao || W.produto?.ia_dados || null, confirmado: true, status: 'ativo' };
          if (dados.supplier_id === undefined) dados.supplier_id = W.supplier_id || W.foto.supplier_id || null;
          W.produto = W.produto?.id ? await q(sb.from('products').update(dados).eq('id', W.produto.id).select().single())
            : await q(sb.from('products').insert({ ...dados, tenant_id: S.loja.id }).select().single());
          await q(sb.from('media_assets').update({ product_id: W.produto.id }).eq('id', W.foto.id));
          log('produto_salvo', { produto: W.produto.id });
          irPasso(3);
        } catch (err) { falha(err); }
      });
    };
  };
  const analisar = async (forcar) => {
    const st = $('#ia-st', el);
    if (st) st.innerHTML = '<div class="ia-box small row"><span class="spin"></span> A IA está olhando a foto…</div>';
    try {
      const r = await ia({ acao: 'reconhecer', media_id: W.foto.id });
      W.foto.ia_sugestao = r; W.foto.status = 'analisada';
      if (!W.produto?.id) W.produto = { ...(W.produto || {}), tipo: r.tipo, categoria: r.categoria, cores: r.cores || [] };
      montar(r);
    } catch (e) { if (st) st.innerHTML = `<div class="svc" style="background:var(--errbg);color:var(--err);border-color:#F3C4BD">${esc(e.message)} Você pode preencher manualmente.</div>`; }
  };
  montar(W.foto.ia_sugestao);
  if (!W.foto.ia_sugestao && !W.produto?.id) analisar();
}

async function modelosDisponiveis() {
  return q(sb.from('templates').select('*').eq('ativo', true).or(`tenant_id.is.null,tenant_id.eq.${S.loja.id}`).order('tenant_id', { ascending: false, nullsFirst: false }).order('created_at'));
}
async function logoLoja() { return S.loja.logo_path ? imagemDoStorage(S.loja.logo_path) : null; }

async function passoModelo(el, W) {
  if (!W.produto?.id) return irPasso(2);
  const [tpls, foto, logo] = await Promise.all([modelosDisponiveis(), imagemDoStorage(W.foto.storage_path), logoLoja()]);
  W.extra = W.extra || {};
  el.innerHTML = `<div class="stack">
    <div class="card"><div class="row"><div class="grow"><label class="f">Formato</label><div class="chips" id="fmt">${[['', 'Todos'], ['feed', 'Feed'], ['quadrado', 'Quadrado'], ['story', 'Story']].map(([k, t]) => `<span class="chip ${k === (W.fmt || '') ? 'on' : ''}" data-k="${k}">${t}</span>`).join('')}</div></div></div></div>
    <div class="grid gauto" id="tpls" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))"></div>
    <div class="row" style="justify-content:space-between"><button class="btn" id="volta">Voltar</button></div></div>`;
  $('#volta', el).onclick = () => irPasso(2);
  $$('#fmt [data-k]', el).forEach((c) => c.onclick = () => { W.fmt = c.dataset.k; passoModelo(el, W); });
  const lista = tpls.filter((t) => !W.fmt || t.formato === W.fmt);
  const box = $('#tpls', el);
  box.innerHTML = lista.map((t) => `<div class="tplcard ${W.tpl?.id === t.id ? 'sel' : ''}" data-id="${t.id}"><canvas class="prev"></canvas><div class="n">${esc(t.nome)}</div><div class="tiny mute">${t.tenant_id ? 'Modelo da loja' : 'Oficial'} · ${t.formato}</div></div>`).join('');
  for (const t of lista) {
    const cv = $(`[data-id="${t.id}"] canvas`, box);
    await desenharArte(cv, { foto, logo, loja: S.loja, produto: W.produto, tpl: t, extra: W.extra });
  }
  $$('.tplcard', box).forEach((c) => c.onclick = () => { W.tpl = lista.find((x) => x.id === c.dataset.id); irPasso(4); });
}

async function passoLegenda(el, W) {
  if (!W.tpl) return irPasso(3);
  const [foto, logo] = await Promise.all([imagemDoStorage(W.foto.storage_path), logoLoja()]);
  W.extra = { selo: W.tpl.config?.selo || '', cta: W.tpl.config?.cta || '', ...(W.extra || {}) };
  el.innerHTML = `<div class="grid g2">
    <div class="stack"><canvas class="prev" id="cv"></canvas>
      <div class="card stack"><h3>Textos da arte</h3>
        <div class="grid g2"><div><label class="f">Selo</label><input class="in" id="selo" value="${esc(W.extra.selo)}" placeholder="NOVIDADE"></div>
        <div><label class="f">Chamada</label><input class="in" id="cta" value="${esc(W.extra.cta)}"></div></div></div></div>
    <div class="card stack">
      <h3>Legenda</h3>
      <div class="chips" id="tipo">${[['completa', 'Completa'], ['curta', 'Curta'], ['story', 'Story'], ['whatsapp', 'WhatsApp']].map(([k, t]) => `<span class="chip ${k === (W.formatoLeg || 'completa') ? 'on' : ''}" data-k="${k}">${t}</span>`).join('')}</div>
      <input class="in" id="instr" placeholder="Pedido extra para a IA (opcional): ex. falar do frete grátis">
      <button class="btn dark" id="gerar">${W.legenda ? 'Gerar outra legenda' : 'Gerar legenda com IA'}</button>
      <div id="st"></div>
      <div><label class="f">Legenda (pode editar e completar)</label><textarea class="in" id="leg" style="min-height:220px" placeholder="Lindo macacão…">${esc(W.legenda || '')}</textarea></div>
      <div><label class="f">Hashtags</label><textarea class="in" id="hash" style="min-height:70px">${esc(W.hashtags || S.loja.hashtags_padrao || '')}</textarea></div>
      <div class="row" style="justify-content:space-between"><button class="btn" id="volta">Voltar</button><button class="btn pri" id="seg">Revisar e publicar</button></div>
    </div></div>`;
  const cv = $('#cv', el);
  const redesenhar = () => desenharArte(cv, { foto, logo, loja: S.loja, produto: W.produto, tpl: W.tpl, extra: W.extra });
  await redesenhar();
  $('#selo', el).oninput = (e) => { W.extra.selo = e.target.value; redesenhar(); };
  $('#cta', el).oninput = (e) => { W.extra.cta = e.target.value; redesenhar(); };
  $$('#tipo [data-k]', el).forEach((c) => c.onclick = () => { W.formatoLeg = c.dataset.k; $$('#tipo .chip', el).forEach((x) => x.classList.toggle('on', x === c)); });
  $('#leg', el).oninput = (e) => { W.legenda = e.target.value; };
  $('#hash', el).oninput = (e) => { W.hashtags = e.target.value; };
  $('#volta', el).onclick = () => irPasso(3);
  $('#seg', el).onclick = () => { W.legenda = $('#leg', el).value; W.hashtags = $('#hash', el).value; if (!W.legenda.trim()) return toast('Escreva ou gere uma legenda', true); irPasso(5); };
  const gerar = async () => {
    const st = $('#st', el);
    st.innerHTML = '<div class="ia-box small row"><span class="spin"></span> Escrevendo a legenda…</div>';
    try {
      const r = await ia({ acao: 'legenda', product_id: W.produto.id, media_id: W.foto.id, opcoes: { formato: W.formatoLeg || 'completa', instrucao: $('#instr', el).value } });
      W.legenda = r.legenda || ''; W.hashtags = [...new Set([...(S.loja.hashtags_padrao || '').split(/\s+/).filter(Boolean), ...(r.hashtags || [])])].join(' ');
      $('#leg', el).value = W.legenda; $('#hash', el).value = W.hashtags; st.innerHTML = '';
      $('#gerar', el).textContent = 'Gerar outra legenda';
    } catch (e) { st.innerHTML = `<div class="svc" style="background:var(--errbg);color:var(--err);border-color:#F3C4BD">${esc(e.message)}</div>`; }
  };
  $('#gerar', el).onclick = gerar;
  if (!W.legenda) gerar();
}

function textoFinal(W) { return (W.legenda || '').trim() + (W.hashtags?.trim() ? '\n\n' + W.hashtags.trim() : ''); }

async function salvarPost(W, canvas, status) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  if (!W.post) {
    const id = uid(); const path = `${S.loja.id}/posts/${id}.png`;
    const up = await sb.storage.from('midia').upload(path, blob, { contentType: 'image/png' });
    if (up.error) throw up.error;
    W.post = await q(sb.from('posts').insert({ id, tenant_id: S.loja.id, product_id: W.produto.id, template_id: W.tpl.id, media_id: W.foto.id, imagem_path: path, legenda: textoFinal(W), status, criado_por: S.user.id, criado_por_admin: servico(), aprovado_por: S.user.id }).select().single());
    await sb.from('media_assets').update({ status: 'usada' }).eq('id', W.foto.id);
    log('publicacao_aprovada', { post: id, servico: servico() });
  } else if (status !== W.post.status) {
    W.post = await q(sb.from('posts').update({ status, legenda: textoFinal(W) }).eq('id', W.post.id).select().single());
  }
  return blob;
}

async function copiar(t) { try { await navigator.clipboard.writeText(t); toast('Legenda copiada'); } catch (e) { toast('Não consegui copiar automaticamente. Selecione e copie a legenda.', true); } }

async function passoRevisar(el, W) {
  if (!W.legenda) return irPasso(4);
  const [foto, logo] = await Promise.all([imagemDoStorage(W.foto.storage_path), logoLoja()]);
  el.innerHTML = `<div class="grid g2">
    <canvas class="prev" id="cv"></canvas>
    <div class="card stack">
      <h3>Pronto para postar</h3>
      <div class="small" style="white-space:pre-wrap;background:#FBF8F7;border:1px solid var(--line);border-radius:12px;padding:14px;max-height:340px;overflow:auto">${esc(textoFinal(W))}</div>
      <button class="btn pri full" id="share">Copiar legenda e compartilhar no Instagram</button>
      <div class="grid g2"><button class="btn" id="baixar">Baixar arte</button><button class="btn" id="cop">Copiar legenda</button></div>
      <button class="btn full" disabled title="Disponível depois que a Meta liberar o acesso">Postar direto no Instagram (em breve)</button>
      <div class="row" style="justify-content:space-between"><button class="btn ghost" id="volta">Voltar e editar</button><button class="btn ghost" id="novo">Nova publicação</button></div>
      ${W.post ? `<div class="small mute">Salvo em Publicações.</div>` : ''}
    </div></div>`;
  const cv = $('#cv', el);
  await desenharArte(cv, { foto, logo, loja: S.loja, produto: W.produto, tpl: W.tpl, extra: W.extra });
  const nome = slug(S.loja.nome + '-' + (W.produto.nome || 'post')) + '.png';
  $('#volta', el).onclick = () => irPasso(4);
  $('#novo', el).onclick = () => { S.W = { passo: 1, supplier_id: W.supplier_id }; render(); };
  $('#cop', el).onclick = () => copiar(textoFinal(W));
  $('#baixar', el).onclick = (e) => ocupado(e.currentTarget, async () => {
    try { const blob = await salvarPost(W, cv, 'baixado'); baixarBlob(blob, nome); toast('Arte baixada e salva em Publicações'); } catch (er) { falha(er); }
  });
  $('#share', el).onclick = (e) => ocupado(e.currentTarget, async () => {
    try {
      const blob = await salvarPost(W, cv, 'aprovado');
      await copiar(textoFinal(W));
      const file = new File([blob], nome, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: textoFinal(W) });
      } else { baixarBlob(blob, nome); toast('Arte baixada. A legenda já está copiada: é só colar no Instagram.'); }
    } catch (er) { if (er?.name !== 'AbortError') falha(er); }
  });
}
function baixarBlob(blob, nome) { if (window.__baixar) return window.__baixar(blob, nome); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); }

/* ---------------- produtos ---------------- */
async function vProdutos(v) {
  const [prods, fotos, posts, forn] = await Promise.all([
    q(sb.from('products').select('*, suppliers(nome)').eq('tenant_id', S.loja.id).order('created_at', { ascending: false })),
    q(sb.from('media_assets').select('id,product_id,storage_path,supplier_id,ia_sugestao,status').eq('tenant_id', S.loja.id).not('product_id', 'is', null)),
    q(sb.from('posts').select('product_id').eq('tenant_id', S.loja.id)),
    listaFornecedores(),
  ]);
  const fotoDe = {}; fotos.forEach((f) => { if (!fotoDe[f.product_id]) fotoDe[f.product_id] = f; });
  const postados = new Set(posts.map((p) => p.product_id));
  const u = await urlsAssinadas(Object.values(fotoDe).map((f) => f.storage_path));
  let filtro = '', busca = '';
  const desenhar = () => {
    const lista = prods.filter((p) => (!busca || `${p.nome} ${p.tipo} ${p.codigo} ${p.categoria}`.toLowerCase().includes(busca))
      && (!filtro || (filtro === 'sem' && !postados.has(p.id)) || (filtro === 'indisponivel' && p.status === 'indisponivel')));
    $('#lp', v).innerHTML = lista.length ? `<div class="grid gauto">${lista.map((p) => `<div class="card" style="padding:10px">
      <div class="thumb" data-ed="${p.id}">${fotoDe[p.id] ? `<img src="${u(fotoDe[p.id].storage_path)}" loading="lazy">` : ''}${!postados.has(p.id) ? '<span class="tag badge b-warn">Sem post</span>' : ''}${p.status === 'indisponivel' ? '<span class="tag badge b-err">Indisponível</span>' : ''}</div>
      <div style="margin-top:8px;font-weight:600">${esc(p.nome || p.tipo || 'Sem nome')}</div>
      <div class="tiny mute">${esc([p.tipo, p.tamanhos?.join(' '), moeda(p.preco_venda)].filter(Boolean).join(' · '))}</div>
      <button class="btn sm full" style="margin-top:8px" data-post="${p.id}" ${fotoDe[p.id] ? '' : 'disabled'}>Criar post</button></div>`).join('')}</div>`
      : `<div class="card empty">Nenhum produto encontrado. Os produtos são cadastrados quando você cria uma publicação.</div>`;
    $$('[data-ed]', v).forEach((b) => b.onclick = () => editarProduto(prods.find((x) => x.id === b.dataset.ed), fotoDe[b.dataset.ed], forn));
    $$('[data-post]', v).forEach((b) => b.onclick = () => { const p = prods.find((x) => x.id === b.dataset.post); S.W = { passo: 3, foto: fotoDe[p.id], produto: p, supplier_id: p.supplier_id }; ir('criar'); });
  };
  v.innerHTML = `<div class="stack"><div class="row between"><h1>Produtos</h1><span class="mute small">${prods.length} cadastrados</span></div>
    <div class="row"><input class="in grow" id="bs" placeholder="Buscar por nome, tipo, código…" style="max-width:420px">
    <select class="in" id="fl" style="max-width:220px"><option value="">Todos</option><option value="sem">Sem publicação</option><option value="indisponivel">Indisponíveis</option></select></div>
    <div id="lp"></div></div>`;
  $('#bs', v).oninput = (e) => { busca = e.target.value.toLowerCase(); desenhar(); };
  $('#fl', v).onchange = (e) => { filtro = e.target.value; desenhar(); };
  desenhar();
}

function editarProduto(p, foto, forn) {
  const m = modal(`<h2>Editar produto</h2><form class="stack" style="margin-top:14px" id="fe">
    ${htmlFormProduto(p, null, forn)}
    <div><label class="f">Situação</label><select class="in" name="status">${[['ativo', 'Disponível'], ['indisponivel', 'Indisponível'], ['rascunho', 'Rascunho']].map(([k, t]) => `<option value="${k}" ${p.status === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    ${p.ia_dados ? `<div class="ia-box tiny"><b>Identificado pela IA (separado dos dados confirmados):</b> ${esc([p.ia_dados.tipo, ...(p.ia_dados.cores || []), p.ia_dados.estampa, p.ia_dados.modelagem].filter(Boolean).join(' · '))}</div>` : ''}
    <div class="row"><button type="button" class="btn ghost danger" id="del">Excluir</button><div class="grow"></div><button type="button" class="btn" data-fechar>Cancelar</button><button class="btn pri">Salvar</button></div></form>`, { grande: true });
  const f = $('#fe', m.el); ligarFormProduto(f);
  f.onsubmit = async (e) => {
    e.preventDefault();
    try { const d = lerFormProduto(f); d.status = f.status.value; if (d.supplier_id === undefined) delete d.supplier_id; await q(sb.from('products').update(d).eq('id', p.id)); m.fechar(); toast('Produto salvo'); render(); } catch (er) { falha(er); }
  };
  $('#del', m.el).onclick = async () => {
    if (!await confirmar('Excluir este produto? As fotos e publicações continuam guardadas, só perdem o vínculo com ele.', 'Excluir', true)) return;
    try { await q(sb.from('products').delete().eq('id', p.id)); m.fechar(); toast('Produto excluído'); render(); } catch (er) { falha(er); }
  };
}

/* ---------------- publicações ---------------- */
async function vPublicacoes(v) {
  const posts = await q(sb.from('posts').select('*, products(nome)').eq('tenant_id', S.loja.id).order('created_at', { ascending: false }).limit(200));
  const u = await urlsAssinadas(posts.map((p) => p.imagem_path));
  let filtro = '';
  const desenhar = () => {
    const lista = posts.filter((p) => !filtro || p.status === filtro || (filtro === 'servico' && p.criado_por_admin));
    $('#lpp', v).innerHTML = lista.length ? `<div class="grid gauto" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">${lista.map((p) => `<div class="card" style="padding:10px">
      <div class="thumb" style="aspect-ratio:auto"><img src="${u(p.imagem_path)}" loading="lazy"></div>
      <div class="row between" style="margin-top:8px"><span class="badge ${STATUS_POST[p.status]?.[1]}">${STATUS_POST[p.status]?.[0]}</span>${p.criado_por_admin ? '<span class="badge b-warn">Serviço</span>' : ''}</div>
      <div style="font-weight:600;margin-top:6px">${esc(p.products?.nome || '')}</div>
      <div class="tiny mute">${dataHora(p.created_at)}</div>
      <div class="tiny" style="margin-top:6px;max-height:54px;overflow:hidden;color:var(--ink2)">${esc(p.legenda || '')}</div>
      <div class="row" style="margin-top:8px;gap:6px"><button class="btn sm" data-b="${p.id}">Baixar</button><button class="btn sm" data-c="${p.id}">Legenda</button>
      ${p.status !== 'publicado' ? `<button class="btn sm" data-p="${p.id}">Já postei</button>` : ''}<button class="btn sm ghost danger" data-x="${p.id}">Excluir</button></div></div>`).join('')}</div>`
      : `<div class="card empty">Nenhuma publicação.</div>`;
    $$('[data-b]', v).forEach((b) => b.onclick = async () => { const p = posts.find((x) => x.id === b.dataset.b); const r = await fetch(u(p.imagem_path)); baixarBlob(await r.blob(), slug(p.products?.nome || 'post') + '.png'); });
    $$('[data-c]', v).forEach((b) => b.onclick = () => copiar(posts.find((x) => x.id === b.dataset.c).legenda || ''));
    $$('[data-p]', v).forEach((b) => b.onclick = async () => { try { await q(sb.from('posts').update({ status: 'publicado' }).eq('id', b.dataset.p)); log('marcado_publicado', { post: b.dataset.p }); posts.find((x) => x.id === b.dataset.p).status = 'publicado'; desenhar(); } catch (e) { falha(e); } });
    $$('[data-x]', v).forEach((b) => b.onclick = async () => {
      if (!await confirmar('Excluir esta publicação e a arte salva? Não dá para recuperar.', 'Excluir', true)) return;
      const p = posts.find((x) => x.id === b.dataset.x);
      try { if (p.imagem_path) await sb.storage.from('midia').remove([p.imagem_path]); await q(sb.from('posts').delete().eq('id', p.id)); posts.splice(posts.indexOf(p), 1); desenhar(); toast('Publicação excluída'); } catch (e) { falha(e); }
    });
  };
  v.innerHTML = `<div class="stack"><div class="row between"><h1>Publicações</h1><button class="btn pri" data-ir="criar">${ic('plus')} Nova</button></div>
    <div class="chips" id="fpp">${[['', 'Todas'], ['aprovado', 'Aprovadas'], ['baixado', 'Baixadas'], ['publicado', 'Publicadas'], ['servico', 'Feitas pelo serviço']].map(([k, t]) => `<span class="chip ${k === '' ? 'on' : ''}" data-k="${k}">${t}</span>`).join('')}</div>
    <div id="lpp"></div></div>`;
  $('[data-ir]', v).onclick = () => { S.W = null; ir('criar'); };
  $$('#fpp [data-k]', v).forEach((c) => c.onclick = () => { filtro = c.dataset.k; $$('#fpp .chip', v).forEach((x) => x.classList.toggle('on', x === c)); desenhar(); });
  desenhar();
}

/* ---------------- modelos ---------------- */
function formModelo(t, oficial) {
  const c = { layout: 'faixa', selo: '', cta: '', mostrar_preco: true, mostrar_tamanhos: true, mostrar_cores: false, ...(t?.config || {}) };
  return new Promise(async (res) => {
    const m = modal(`<h2>${t?.id ? 'Editar' : 'Novo'} modelo${oficial ? ' oficial' : ''}</h2>
    <div class="grid g2" style="margin-top:14px"><canvas class="prev" id="cvm"></canvas>
    <form class="stack" id="fm">
      <div><label class="f">Nome</label><input class="in" name="nome" value="${esc(t?.nome || '')}" required></div>
      <div class="grid g2"><div><label class="f">Categoria</label><select class="in" name="categoria">${CATEGORIAS.map((x) => `<option ${x === t?.categoria ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      <div><label class="f">Formato</label><select class="in" name="formato">${Object.keys(FORMATOS).map((x) => `<option value="${x}" ${x === t?.formato ? 'selected' : ''}>${{ feed: 'Feed 4:5', story: 'Story 9:16', quadrado: 'Quadrado 1:1' }[x]}</option>`).join('')}</select></div></div>
      <div><label class="f">Layout</label><select class="in" name="layout">${Object.entries(LAYOUTS).map(([k, x]) => `<option value="${k}" ${k === c.layout ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      <div class="grid g2"><div><label class="f">Selo</label><input class="in" name="selo" value="${esc(c.selo)}"></div><div><label class="f">Chamada</label><input class="in" name="cta" value="${esc(c.cta)}"></div></div>
      <div class="chips"><label class="chip"><input type="checkbox" name="mostrar_preco" ${c.mostrar_preco ? 'checked' : ''}> Preço</label><label class="chip"><input type="checkbox" name="mostrar_tamanhos" ${c.mostrar_tamanhos ? 'checked' : ''}> Tamanhos</label><label class="chip"><input type="checkbox" name="mostrar_cores" ${c.mostrar_cores ? 'checked' : ''}> Cores</label><label class="chip"><input type="checkbox" name="ativo" ${t?.ativo !== false ? 'checked' : ''}> Ativo</label></div>
      <div class="row">${t?.id ? '<button type="button" class="btn ghost danger" id="del">Excluir</button>' : ''}<div class="grow"></div><button type="button" class="btn" data-fechar>Cancelar</button><button class="btn pri">Salvar</button></div>
    </form></div>`, { grande: true });
    const f = $('#fm', m.el); const cv = $('#cvm', m.el);
    const lojaPrev = S.loja || { nome: 'Sua Loja', cores: { primaria: '#2B1E2F', secundaria: '#F2D7DF', texto: '#FFFFFF', fundo: '#FFFFFF' }, fonte: 'Montserrat', instagram: 'sualoja' };
    const logo = S.loja ? await logoLoja() : null;
    const ler = () => ({ nome: f.nome.value, categoria: f.categoria.value, formato: f.formato.value, ativo: f.ativo.checked, config: { layout: f.layout.value, selo: f.selo.value, cta: f.cta.value, mostrar_preco: f.mostrar_preco.checked, mostrar_tamanhos: f.mostrar_tamanhos.checked, mostrar_cores: f.mostrar_cores.checked } });
    const prev = () => desenharArte(cv, { foto: fotoExemplo(), logo, loja: lojaPrev, produto: PRODUTO_EXEMPLO, tpl: ler() });
    f.oninput = prev; f.onchange = prev; prev();
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = ler();
      try {
        if (t?.id) await q(sb.from('templates').update({ ...d, versao: (t.versao || 1) + 1 }).eq('id', t.id));
        else await q(sb.from('templates').insert({ ...d, tenant_id: oficial ? null : S.loja.id }));
        m.fechar(); toast('Modelo salvo'); res(true);
      } catch (er) { falha(er); }
    };
    const del = $('#del', m.el);
    if (del) del.onclick = async () => { if (!await confirmar('Excluir este modelo?', 'Excluir', true)) return; try { await q(sb.from('templates').delete().eq('id', t.id)); m.fechar(); res(true); } catch (er) { falha(er); } };
  });
}

async function gradeModelos(v, lista, editavel, aoDuplicar) {
  const logo = S.loja ? await logoLoja() : null;
  const lojaPrev = S.loja || { nome: 'Sua Loja', cores: { primaria: '#2B1E2F', secundaria: '#F2D7DF', texto: '#FFFFFF', fundo: '#FFFFFF' }, fonte: 'Montserrat', instagram: 'sualoja' };
  v.innerHTML = lista.length ? `<div class="grid gauto" style="grid-template-columns:repeat(auto-fill,minmax(190px,1fr))">${lista.map((t) => `<div class="tplcard" style="border-color:var(--line)" data-id="${t.id}"><canvas class="prev"></canvas>
    <div class="n">${esc(t.nome)} ${t.ativo ? '' : '<span class="badge">inativo</span>'}</div><div class="tiny mute">${esc(t.categoria)} · ${t.formato}</div>
    <div class="row" style="margin-top:6px;gap:6px">${editavel(t) ? `<button class="btn sm" data-ed="${t.id}">Editar</button>` : ''}${aoDuplicar ? `<button class="btn sm ghost" data-dup="${t.id}">Duplicar</button>` : ''}</div></div>`).join('')}</div>`
    : '<div class="card empty">Nenhum modelo ainda.</div>';
  for (const t of lista) await desenharArte($(`[data-id="${t.id}"] canvas`, v), { foto: fotoExemplo(), logo, loja: lojaPrev, produto: PRODUTO_EXEMPLO, tpl: t });
  $$('[data-ed]', v).forEach((b) => b.onclick = async () => { if (await formModelo(lista.find((x) => x.id === b.dataset.ed), !S.loja || !!ROTAS_ADM[rotaAtual()])) render(); });
  $$('[data-dup]', v).forEach((b) => b.onclick = () => aoDuplicar(lista.find((x) => x.id === b.dataset.dup)));
}

async function vModelos(v) {
  const tpls = await q(sb.from('templates').select('*').or(`tenant_id.is.null,tenant_id.eq.${S.loja.id}`).order('created_at'));
  const proprios = tpls.filter((t) => t.tenant_id); const oficiais = tpls.filter((t) => !t.tenant_id && t.ativo);
  const pode = !!S.loja.plans?.recursos?.templates_personalizados || ehAdmin();
  v.innerHTML = `<div class="stack"><div class="row between"><h1>Modelos</h1>${pode ? `<button class="btn pri" id="novo">${ic('plus')} Novo modelo da loja</button>` : ''}</div>
    ${!pode ? '<div class="svc">Modelos personalizados estão disponíveis a partir do plano Profissional. Os modelos oficiais já usam a logo e as cores da sua loja.</div>' : ''}
    <h3>Modelos da loja</h3><div id="mp"></div><h3>Modelos oficiais</h3><div id="mo"></div></div>`;
  if ($('#novo', v)) $('#novo', v).onclick = async () => { if (await formModelo(null, false)) render(); };
  const dup = pode ? async (t) => { try { await q(sb.from('templates').insert({ tenant_id: S.loja.id, nome: t.nome + ' (cópia)', categoria: t.categoria, formato: t.formato, config: t.config })); toast('Modelo duplicado para a loja'); render(); } catch (e) { falha(e); } } : null;
  await gradeModelos($('#mp', v), proprios, () => pode, null);
  await gradeModelos($('#mo', v), oficiais, () => false, dup);
}

/* ---------------- identidade visual ---------------- */
async function vIdentidade(v) {
  const l = S.loja; const c = { primaria: '#111111', secundaria: '#E8D5C4', texto: '#FFFFFF', fundo: '#FFFFFF', ...(l.cores || {}) };
  const u = await urlsAssinadas([l.logo_path]);
  const pode = podeGerir();
  v.innerHTML = `<div class="grid g2">
    <form class="card stack" id="fi">
      <h2>Identidade visual</h2>
      <div><label class="f">Logo (PNG com fundo transparente fica melhor)</label>
        <div class="row"><div style="width:110px;height:80px;border:1px solid var(--line);border-radius:12px;display:flex;align-items:center;justify-content:center;background:#fff;overflow:hidden">${l.logo_path ? `<img src="${u(l.logo_path)}" style="max-width:100%;max-height:100%">` : '<span class="tiny mute">sem logo</span>'}</div>
        <label class="btn"><input type="file" accept="image/png,image/jpeg,image/webp" hidden id="logo">Enviar logo</label></div></div>
      <div><label class="f">Cores</label><div class="grid g2">
        ${[['primaria', 'Principal'], ['secundaria', 'Secundária'], ['texto', 'Texto sobre a principal'], ['fundo', 'Fundo']].map(([k, t]) => `<label class="color"><input type="color" name="${k}" value="${c[k]}"><span class="small">${t}</span></label>`).join('')}</div></div>
      <div><label class="f">Fonte das artes</label><select class="in" name="fonte">${FONTES.map((f) => `<option ${f === l.fonte ? 'selected' : ''} style="font-family:'${f}'">${f}</option>`).join('')}</select></div>
      <div class="grid g2"><div><label class="f">Nome da loja</label><input class="in" name="nome" value="${esc(l.nome)}"></div>
      <div><label class="f">Instagram</label><input class="in" name="instagram" value="${esc(l.instagram || '')}" placeholder="@sualoja"></div>
      <div><label class="f">WhatsApp</label><input class="in" name="whatsapp" value="${esc(l.whatsapp || '')}"></div>
      <div><label class="f">Segmento</label><select class="in" name="segmento">${SEGMENTOS.map((s) => `<option ${s === l.segmento ? 'selected' : ''}>${s}</option>`).join('')}</select></div></div>
      <div><label class="f">Tom de voz das legendas</label><textarea class="in" name="tom_voz" style="min-height:80px">${esc(l.tom_voz || '')}</textarea></div>
      <div><label class="f">Hashtags fixas da loja</label><input class="in" name="hashtags_padrao" value="${esc(l.hashtags_padrao || '')}" placeholder="#modafeminina #juizdefora"></div>
      ${pode ? '<button class="btn pri">Salvar identidade</button>' : '<div class="small mute">Só a dona ou o gerente podem mudar a identidade.</div>'}
    </form>
    <div class="stack"><h3>Prévia</h3><canvas class="prev" id="cvi"></canvas></div></div>`;
  const f = $('#fi', v); const cv = $('#cvi', v);
  let logo = await logoLoja();
  const tplPrev = { formato: 'feed', config: { layout: 'lateral', selo: 'NOVIDADE', cta: 'Peça pelo direct', mostrar_preco: true, mostrar_tamanhos: true, mostrar_cores: true } };
  const ler = () => ({ nome: f.nome.value.trim() || l.nome, instagram: f.instagram.value.trim() || null, whatsapp: f.whatsapp.value.trim() || null, segmento: f.segmento.value, fonte: f.fonte.value, tom_voz: f.tom_voz.value, hashtags_padrao: f.hashtags_padrao.value.trim() || null, cores: { primaria: f.primaria.value, secundaria: f.secundaria.value, texto: f.texto.value, fundo: f.fundo.value } });
  const prev = () => desenharArte(cv, { foto: fotoExemplo(), logo, loja: { ...l, ...ler() }, produto: PRODUTO_EXEMPLO, tpl: tplPrev });
  f.oninput = prev; prev();
  $('#logo', v).onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const { blob } = await comprimir(file, 900, 'image/png');
      const path = `${l.id}/marca/logo-${Date.now()}.png`;
      const up = await sb.storage.from('midia').upload(path, blob, { contentType: 'image/png' }); if (up.error) throw up.error;
      const antigo = l.logo_path;
      await q(sb.from('tenants').update({ logo_path: path }).eq('id', l.id));
      if (antigo) sb.storage.from('midia').remove([antigo]);
      await recarregarLoja(); toast('Logo atualizada'); render();
    } catch (er) { falha(er); }
  };
  f.onsubmit = async (e) => {
    e.preventDefault();
    try { await q(sb.from('tenants').update(ler()).eq('id', l.id)); await recarregarLoja(); log('identidade_atualizada'); toast('Identidade salva'); render(); } catch (er) { falha(er); }
  };
}

/* ---------------- equipe ---------------- */
async function convidarPessoa(tenantId, nomeLoja, papelPadrao = 'dono') {
  return new Promise((res) => {
    const m = modal(`<h2>Dar acesso à loja ${esc(nomeLoja)}</h2><form class="stack" style="margin-top:14px">
      <div><label class="f">Nome</label><input class="in" name="nome"></div>
      <div><label class="f">E-mail</label><input class="in" name="email" type="email" required></div>
      <div><label class="f">Função</label><select class="in" name="papel">${Object.entries(PAPEIS).map(([k, t]) => `<option value="${k}" ${k === papelPadrao ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <p class="small mute" style="margin:0">A pessoa recebe um e-mail para criar a senha. Se ela já tiver conta, o acesso é liberado na hora.</p>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-fechar>Cancelar</button><button class="btn pri">Enviar convite</button></div></form>`);
    $('form', m.el).onsubmit = async (e) => {
      e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
      await ocupado($('button.pri', m.el), async () => {
        try {
          const { data: r, error } = await sb.functions.invoke('convidar', { body: { ...d, tenant_id: tenantId, redirect: location.origin + location.pathname } });
          if (error) { let msg = error.message; try { msg = (await error.context.json()).erro || msg; } catch (x) { /* mantém */ } throw new Error(msg); }
          if (r?.erro) throw new Error(r.erro);
          m.fechar(); toast(r.convidado ? 'Convite enviado por e-mail' : 'Acesso liberado'); res(true);
        } catch (er) { falha(er); }
      });
    };
  });
}

async function vEquipe(v) {
  const membros = await q(sb.from('tenant_users').select('*, profiles(nome,email)').eq('tenant_id', S.loja.id).order('created_at'));
  const pode = podeGerir();
  const lim = S.loja.plans?.limite_usuarios ?? 1;
  v.innerHTML = `<div class="stack"><div class="row between"><h1>Equipe</h1>${pode ? `<button class="btn pri" id="conv">${ic('plus')} Convidar pessoa</button>` : ''}</div>
    <div class="small mute">${membros.filter((x) => x.status === 'ativo').length} de ${lim} usuários do plano</div>
    <div class="card tw"><table class="table"><thead><tr><th>Pessoa</th><th>Função</th><th>Situação</th><th></th></tr></thead><tbody>
    ${membros.map((x) => `<tr><td><b>${esc(x.profiles?.nome || '')}</b><div class="tiny mute">${esc(x.profiles?.email || '')}</div></td>
      <td>${pode && x.user_id !== S.user.id ? `<select class="in" data-pa="${x.id}" style="min-height:36px;padding:6px">${Object.entries(PAPEIS).map(([k, t]) => `<option value="${k}" ${k === x.papel ? 'selected' : ''}>${t}</option>`).join('')}</select>` : PAPEIS[x.papel]}</td>
      <td><span class="badge ${x.status === 'ativo' ? 'b-ok' : ''}">${x.status}</span></td>
      <td style="text-align:right">${pode && x.user_id !== S.user.id ? `<button class="btn sm ghost" data-st="${x.id}" data-v="${x.status === 'ativo' ? 'inativo' : 'ativo'}">${x.status === 'ativo' ? 'Desativar' : 'Reativar'}</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div></div>`;
  if ($('#conv', v)) $('#conv', v).onclick = async () => { if (await convidarPessoa(S.loja.id, S.loja.nome, 'social_media')) render(); };
  $$('[data-pa]', v).forEach((s) => s.onchange = async () => { try { await q(sb.from('tenant_users').update({ papel: s.value }).eq('id', s.dataset.pa)); toast('Função alterada'); } catch (e) { falha(e); } });
  $$('[data-st]', v).forEach((b) => b.onclick = async () => { try { await q(sb.from('tenant_users').update({ status: b.dataset.v }).eq('id', b.dataset.st)); log('equipe_status', { membro: b.dataset.st, status: b.dataset.v }); render(); } catch (e) { falha(e); } });
}

/* ---------------- assinatura ---------------- */
const EVENTOS = { purchase_approved: 'Pagamento aprovado', subscription_created: 'Assinatura criada', subscription_renewed: 'Renovação paga', subscription_late: 'Pagamento atrasado', subscription_late_recovered: 'Atraso quitado', subscription_renewal_refused: 'Renovação recusada', subscription_canceled: 'Assinatura cancelada', subscription_paused: 'Assinatura pausada', subscription_resumed: 'Assinatura reativada', refund: 'Reembolso', chargeback: 'Chargeback', purchase_refused: 'Pagamento recusado' };
function checkout(oferta) { return `https://pay.cakto.com.br/${encodeURIComponent(oferta)}?callback=${encodeURIComponent(S.loja.id)}${S.loja.email ? '&email=' + encodeURIComponent(S.loja.email) : ''}`; }
async function vAssinatura(v) {
  const c = await consumo(); const l = S.loja; const st = STATUS_LOJA[l.status] || ['', ''];
  v.innerHTML = `<div class="stack"><h1>Assinatura</h1>
    <div class="card row between"><div><div class="small mute">Plano atual</div><h2 style="margin-top:4px">${esc(c.plano || '—')} <span class="badge ${st[1]}">${st[0]}</span></h2>
    <div class="small mute" style="margin-top:6px">${l.periodo === 'anual' ? 'Cobrança anual' : 'Cobrança mensal'}${l.vence_em ? ' · próximo vencimento ' + data(l.vence_em) : ''}</div></div></div>
    <div class="grid g4">
      <div class="card kpi"><div class="l">IA no mês</div><div class="v">${c.ia_usada}/${c.limite_ia}</div>${barra(c.ia_usada, c.limite_ia)}</div>
      <div class="card kpi"><div class="l">Fotos no mês</div><div class="v">${c.fotos_mes}/${c.limite_fotos}</div>${barra(c.fotos_mes, c.limite_fotos)}</div>
      <div class="card kpi"><div class="l">Usuários</div><div class="v">${c.usuarios}/${c.limite_usuarios}</div>${barra(c.usuarios, c.limite_usuarios)}</div>
      <div class="card kpi"><div class="l">Armazenamento</div><div class="v">${c.armazenamento_mb}<span class="small mute">/${c.limite_armazenamento_mb} MB</span></div>${barra(c.armazenamento_mb, c.limite_armazenamento_mb)}</div>
    </div>
    <h3>Planos</h3>
    <div class="grid gauto" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">${S.planos.filter((p) => p.ativo).map((p) => `<div class="card" style="${p.id === l.plan_id ? 'border-color:var(--rose);box-shadow:0 0 0 3px var(--rose2)' : ''}">
      <h3>${esc(p.nome)}</h3><div style="font-size:24px;font-weight:700;margin:8px 0">${moeda(p.preco_mensal)}<span class="small mute">/mês</span></div>
      ${p.preco_anual ? `<div class="tiny mute">ou ${moeda(p.preco_anual)} por ano</div>` : ''}
      <ul class="small" style="padding-left:18px;color:var(--ink2);line-height:1.8"><li>${p.limite_ia_mes} usos de IA/mês</li><li>${p.limite_fotos_mes} fotos/mês</li><li>${p.limite_usuarios} usuário(s)</li><li>${p.limite_armazenamento_mb >= 1000 ? Math.round(p.limite_armazenamento_mb / 1000) + ' GB' : p.limite_armazenamento_mb + ' MB'} de fotos guardadas</li><li>${p.recursos?.templates_personalizados ? 'Modelos oficiais + modelos da sua loja' : 'Modelos oficiais com sua logo e cores'}</li>${p.recursos?.posts_servico_mes ? `<li><b>${p.recursos.posts_servico_mes} posts por mês feitos pela nossa equipe</b></li>` : ''}${p.recursos?.multilojas ? '<li>Até 3 lojas na mesma conta</li>' : ''}</ul>
      ${p.id === l.plan_id ? '<span class="badge b-rose">Seu plano</span>' : ''}
      <div class="stack" style="margin-top:12px">${p.cakto_oferta_mensal ? `<a class="btn pri full" target="_blank" rel="noopener" href="${checkout(p.cakto_oferta_mensal)}">Assinar mensal</a>` : ''}${p.cakto_oferta_anual ? `<a class="btn full" target="_blank" rel="noopener" href="${checkout(p.cakto_oferta_anual)}">Assinar anual</a>` : ''}
      ${!p.cakto_oferta_mensal && !p.cakto_oferta_anual ? '<span class="tiny mute">Pagamento online em breve</span>' : ''}</div></div>`).join('')}</div>
    <div class="card small" style="line-height:1.6"><b>Como funciona:</b> você paga pelo checkout seguro (Pix, cartão ou boleto) e a loja é liberada sozinha assim que o pagamento for aprovado. A renovação é automática, e você pode cancelar quando quiser. Depois de pagar, volte aqui e atualize a página.</div>
    <div class="card"><h3 style="margin-bottom:8px">Histórico de pagamentos</h3><div id="hist" class="small mute">Carregando…</div></div></div>`;
  const pags = await q(sb.from('pagamentos').select('created_at,evento,valor,metodo,observacao').eq('tenant_id', l.id).order('created_at', { ascending: false }).limit(30));
  $('#hist', v).innerHTML = pags.length ? `<table class="table"><tbody>${pags.map((x) => `<tr><td>${dataHora(x.created_at)}</td><td>${esc(EVENTOS[x.evento] || x.evento)}</td><td>${moeda(x.valor)}</td><td>${esc(x.metodo || '')}</td></tr>`).join('')}</tbody></table>` : 'Nenhum pagamento ainda.';
}

/* ================= ADMINISTRAÇÃO ================= */
async function vAdmPainel(v) {
  const r = await q(sb.rpc('admin_resumo'));
  const k = (l, val, sub = '') => `<div class="card kpi"><div class="l">${l}</div><div class="v">${val}</div>${sub ? `<div class="tiny mute" style="margin-top:6px">${sub}</div>` : ''}</div>`;
  v.innerHTML = `<div class="stack"><div class="row between"><h1>Painel geral</h1><button class="btn pri" data-ir="adm-lojas">${ic('store')} Lojas</button></div>
    <div class="grid g4">
      ${k('Receita recorrente (MRR)', moeda(r.mrr), 'lojas ativas')}
      ${k('Lojas', r.total, `${r.ativas} ativas · ${r.teste} em teste`)}
      ${k('Vencidas', r.vencidas, `${r.suspensas} suspensas · ${r.canceladas} canceladas`)}
      ${k('Novas no mês', r.novas_mes)}
      ${k('Serviço de postagem', r.gerenciadas, `${r.posts_admin} posts feitos por você`)}
      ${k('IA no mês', r.ia_mes, 'custo estimado US$ ' + Number(r.custo_ia_mes).toFixed(2))}
      ${k('Fotos recebidas', r.fotos, r.armazenamento_mb + ' MB usados')}
      ${k('Publicações criadas', r.posts)}
    </div></div>`;
  $('[data-ir]', v).onclick = () => ir('adm-lojas');
}

function formLoja(l = null) {
  return new Promise((res) => {
    const m = modal(`<h2>${l ? 'Editar loja' : 'Nova loja'}</h2><form class="stack" style="margin-top:14px" id="fl">
      <div class="grid g2"><div><label class="f">Nome da loja</label><input class="in" name="nome" value="${esc(l?.nome || '')}" required></div>
      <div><label class="f">Segmento</label><select class="in" name="segmento">${SEGMENTOS.map((s) => `<option ${s === l?.segmento ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div><label class="f">Responsável</label><input class="in" name="responsavel" value="${esc(l?.responsavel || '')}"></div>
      <div><label class="f">E-mail</label><input class="in" name="email" type="email" value="${esc(l?.email || '')}"></div>
      <div><label class="f">Telefone</label><input class="in" name="telefone" value="${esc(l?.telefone || '')}"></div>
      <div><label class="f">WhatsApp</label><input class="in" name="whatsapp" value="${esc(l?.whatsapp || '')}"></div>
      <div><label class="f">Instagram</label><input class="in" name="instagram" value="${esc(l?.instagram || '')}"></div>
      <div><label class="f">CNPJ / CPF</label><input class="in" name="documento" value="${esc(l?.documento || '')}"></div>
      <div><label class="f">Plano</label><select class="in" name="plan_id">${S.planos.map((p) => `<option value="${p.id}" ${p.id === l?.plan_id ? 'selected' : ''}>${esc(p.nome)} — ${moeda(p.preco_mensal)}</option>`).join('')}</select></div>
      ${l ? `<div><label class="f">Situação</label><select class="in" name="status">${Object.entries(STATUS_LOJA).map(([k, [t]]) => `<option value="${k}" ${k === l.status ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div><label class="f">Cobrança</label><select class="in" name="periodo"><option value="mensal" ${l.periodo === 'mensal' ? 'selected' : ''}>Mensal</option><option value="anual" ${l.periodo === 'anual' ? 'selected' : ''}>Anual</option></select></div>
      <div><label class="f">Vence em</label><input class="in" type="date" name="vence_em" value="${l.vence_em || ''}"></div>` : ''}</div>
      <label class="chip" style="display:inline-flex;gap:8px"><input type="checkbox" name="gerenciada" ${l ? (l.gerenciada ? 'checked' : '') : 'checked'}> Eu faço as postagens desta loja (serviço)</label>
      <div><label class="f">Observações</label><textarea class="in" name="observacoes" style="min-height:70px">${esc(l?.observacoes || '')}</textarea></div>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-fechar>Cancelar</button><button class="btn pri">Salvar</button></div></form>`, { grande: true });
    const f = $('#fl', m.el);
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f)); d.gerenciada = f.gerenciada.checked;
      Object.keys(d).forEach((k) => { if (d[k] === '') d[k] = null; });
      try {
        if (l) await q(sb.from('tenants').update(d).eq('id', l.id));
        else {
          const id = await q(sb.rpc('admin_criar_loja', { p_nome: d.nome, p_segmento: d.segmento, p_plano: d.plan_id, p_gerenciada: d.gerenciada, p_dados: d }));
          if (d.observacoes) await sb.from('tenants').update({ observacoes: d.observacoes }).eq('id', id);
        }
        m.fechar(); toast('Loja salva'); res(true);
      } catch (er) { falha(er); }
    };
  });
}

async function vAdmLojas(v) {
  const lojas = await q(sb.from('tenants').select('*, plans(nome,preco_mensal)').order('created_at', { ascending: false }));
  let busca = '', fs = '';
  const desenhar = () => {
    const hoje = new Date().toISOString().slice(0, 10);
    const lista = lojas.filter((l) => (!busca || `${l.nome} ${l.responsavel} ${l.email} ${l.instagram}`.toLowerCase().includes(busca)) && (!fs || l.status === fs || (fs === 'servico' && l.gerenciada) || (fs === 'vencida' && l.vence_em && l.vence_em < hoje)));
    $('#tl', v).innerHTML = lista.length ? `<div class="card tw"><table class="table"><thead><tr><th>Loja</th><th>Plano</th><th>Situação</th><th>Vence</th><th></th></tr></thead><tbody>
      ${lista.map((l) => { const s = STATUS_LOJA[l.status]; const venc = l.vence_em && l.vence_em < hoje; return `<tr>
        <td><b>${esc(l.nome)}</b> ${l.gerenciada ? '<span class="badge b-warn">serviço</span>' : ''}<div class="tiny mute">${esc([l.responsavel, l.email, l.whatsapp].filter(Boolean).join(' · '))}</div></td>
        <td>${esc(l.plans?.nome || '—')}<div class="tiny mute">${l.periodo}</div></td>
        <td><span class="badge ${s[1]}">${s[0]}</span></td>
        <td style="${venc ? 'color:var(--err);font-weight:600' : ''}">${data(l.vence_em)}</td>
        <td style="text-align:right;white-space:nowrap"><button class="btn sm pri" data-entrar="${l.id}">Entrar</button> <button class="btn sm" data-ed="${l.id}">Editar</button> <button class="btn sm ghost" data-conv="${l.id}">Dar acesso</button></td></tr>`; }).join('')}
      </tbody></table></div>` : '<div class="card empty">Nenhuma loja encontrada.</div>';
    $$('[data-entrar]', v).forEach((b) => b.onclick = () => trocarLoja(b.dataset.entrar));
    $$('[data-ed]', v).forEach((b) => b.onclick = async () => { if (await formLoja(lojas.find((x) => x.id === b.dataset.ed))) render(); });
    $$('[data-conv]', v).forEach((b) => b.onclick = () => { const l = lojas.find((x) => x.id === b.dataset.conv); convidarPessoa(l.id, l.nome, 'dono'); });
  };
  v.innerHTML = `<div class="stack"><div class="row between"><h1>Lojas</h1><button class="btn pri" id="nova">${ic('plus')} Nova loja</button></div>
    <div class="row"><input class="in grow" id="bs" placeholder="Buscar loja, responsável, e-mail…" style="max-width:420px">
    <select class="in" id="fs" style="max-width:220px"><option value="">Todas</option><option value="ativa">Ativas</option><option value="teste">Em teste</option><option value="vencida">Vencidas</option><option value="suspensa">Suspensas</option><option value="cancelada">Canceladas</option><option value="servico">Com serviço de postagem</option></select></div>
    <div id="tl"></div></div>`;
  $('#nova', v).onclick = async () => { if (await formLoja()) render(); };
  $('#bs', v).oninput = (e) => { busca = e.target.value.toLowerCase(); desenhar(); };
  $('#fs', v).onchange = (e) => { fs = e.target.value; desenhar(); };
  desenhar();
}

async function vAdmPlanos(v) {
  const planos = await q(sb.from('plans').select('*').order('ordem'));
  const campos = [['nome', 'Nome', 'text'], ['preco_mensal', 'Mensal R$', 'number'], ['preco_anual', 'Anual R$', 'number'], ['limite_ia_mes', 'IA/mês', 'number'], ['limite_fotos_mes', 'Fotos/mês', 'number'], ['limite_usuarios', 'Usuários', 'number'], ['limite_armazenamento_mb', 'Armaz. MB', 'number'], ['cakto_oferta_mensal', 'Oferta Cakto mensal', 'text'], ['cakto_oferta_anual', 'Oferta Cakto anual', 'text']];
  v.innerHTML = `<div class="stack"><div class="row between"><h1>Planos</h1><button class="btn pri" id="novo">${ic('plus')} Novo plano</button></div>
    <p class="small mute" style="margin:0">Mude preços e limites aqui. Vale na hora para todas as lojas do plano.</p>
    <div class="card tw"><table class="table"><thead><tr>${campos.map((c) => `<th>${c[1]}</th>`).join('')}<th>Modelos próprios</th><th>Posts feitos por você/mês</th><th>Ativo</th><th></th></tr></thead><tbody>
    ${planos.map((p) => `<tr data-id="${p.id}">${campos.map(([k, , t]) => `<td><input class="in" style="min-width:${k === 'nome' ? 130 : 84}px;min-height:36px;padding:6px 8px" name="${k}" type="${t}" step="any" value="${p[k] ?? ''}"></td>`).join('')}
      <td><input type="checkbox" name="templates_personalizados" ${p.recursos?.templates_personalizados ? 'checked' : ''}></td><td><input class="in" type="number" name="posts_servico_mes" style="min-width:70px;min-height:36px;padding:6px 8px" value="${p.recursos?.posts_servico_mes || 0}"></td>
      <td><input type="checkbox" name="ativo" ${p.ativo ? 'checked' : ''}></td><td><button class="btn sm" data-salvar>Salvar</button></td></tr>`).join('')}
    </tbody></table></div></div>`;
  $$('[data-salvar]', v).forEach((b) => b.onclick = async () => {
    const tr = b.closest('tr'); const g = (n) => $(`[name=${n}]`, tr);
    const d = { recursos: { ...(planos.find((p) => p.id === tr.dataset.id).recursos || {}), templates_personalizados: g('templates_personalizados').checked, posts_servico_mes: Number(g('posts_servico_mes').value) || 0, servico_postagem: Number(g('posts_servico_mes').value) > 0 }, ativo: g('ativo').checked };
    campos.forEach(([k, , t]) => { d[k] = t === 'number' ? (g(k).value === '' ? null : Number(g(k).value)) : (g(k).value.trim() || null); }); if (!d.nome) d.nome = 'Plano';
    try { await q(sb.from('plans').update(d).eq('id', tr.dataset.id)); S.planos = await q(sb.from('plans').select('*').order('ordem')); toast('Plano salvo'); } catch (e) { falha(e); }
  });
  $('#novo', v).onclick = async () => { try { await q(sb.from('plans').insert({ nome: 'Novo plano', preco_mensal: 0, ordem: planos.length + 1 })); render(); } catch (e) { falha(e); } };
}

async function vAdmPagamentos(v) {
  const [pags, lojas, r] = await Promise.all([
    q(sb.from('pagamentos').select('*, tenants(nome), plans(nome)').order('created_at', { ascending: false }).limit(300)),
    q(sb.from('tenants').select('id,nome').order('nome')),
    q(sb.rpc('admin_pagamentos_mes')),
  ]);
  v.innerHTML = `<div class="stack"><h1>Pagamentos</h1>
    <div class="grid g3"><div class="card kpi"><div class="l">Recebido no mês</div><div class="v">${moeda(r.recebido_mes)}</div></div>
    <div class="card kpi"><div class="l">Lojas com pagamento atrasado</div><div class="v">${r.atrasadas}</div></div>
    <div class="card kpi"><div class="l">Pagamentos sem loja</div><div class="v">${r.sem_loja}</div><div class="tiny mute" style="margin-top:6px">ligue cada um à loja certa abaixo</div></div></div>
    <div class="card tw"><table class="table"><thead><tr><th>Quando</th><th>Loja</th><th>Evento</th><th>Valor</th><th>Cliente</th><th>Situação</th></tr></thead><tbody>
    ${pags.map((x) => `<tr><td class="small">${dataHora(x.created_at)}</td>
      <td>${x.tenants ? esc(x.tenants.nome) : `<select class="in" data-ligar="${x.id}" style="min-height:34px;padding:4px 8px"><option value="">Escolher loja…</option>${lojas.map((l) => `<option value="${l.id}">${esc(l.nome)}</option>`).join('')}</select>`}</td>
      <td>${esc(EVENTOS[x.evento] || x.evento)}<div class="tiny mute">${esc(x.plans?.nome || '')} ${esc(x.periodo || '')}</div></td><td>${moeda(x.valor)}</td>
      <td class="small">${esc(x.cliente_nome || '')}<div class="tiny mute">${esc(x.cliente_email || '')}</div></td><td class="small">${esc(x.observacao || '')}</td></tr>`).join('') || '<tr><td colspan="6" class="mute">Nenhum pagamento recebido ainda.</td></tr>'}
    </tbody></table></div></div>`;
  $$('[data-ligar]', v).forEach((s) => s.onchange = async () => {
    if (!s.value) return;
    const pg = pags.find((x) => x.id === s.dataset.ligar);
    const loja = lojas.find((l) => l.id === s.value);
    if (!await confirmar(`Ligar este pagamento de ${moeda(pg.valor)} à loja ${esc(loja.nome)} e liberar a loja até ${pg.periodo === 'anual' ? 'daqui a 1 ano' : 'daqui a 1 mês'}?`, 'Ligar e liberar')) { s.value = ''; return; }
    try {
      const venc = new Date(); if (pg.periodo === 'anual') venc.setFullYear(venc.getFullYear() + 1); else venc.setMonth(venc.getMonth() + 1);
      const upd = { status: 'ativa', periodo: pg.periodo || 'mensal', vence_em: venc.toISOString().slice(0, 10) }; if (pg.plan_id) upd.plan_id = pg.plan_id;
      await q(sb.from('tenants').update(upd).eq('id', s.value));
      await q(sb.from('pagamentos').update({ tenant_id: s.value, processado: true, observacao: 'Ligado manualmente' }).eq('id', pg.id));
      toast('Pagamento ligado e loja liberada'); render();
    } catch (e) { falha(e); }
  });
}

async function vAdmModelos(v) {
  const tpls = await q(sb.from('templates').select('*').is('tenant_id', null).order('created_at'));
  v.innerHTML = `<div class="stack"><div class="row between"><h1>Modelos oficiais</h1><button class="btn pri" id="novo">${ic('plus')} Novo modelo</button></div>
    <p class="small mute" style="margin:0">Estes modelos aparecem para todas as lojas, cada uma com a própria logo e cores.</p><div id="g"></div></div>`;
  $('#novo', v).onclick = async () => { if (await formModelo(null, true)) render(); };
  await gradeModelos($('#g', v), tpls, () => true, null);
}

async function vAdmConsumo(v) {
  const jobs = await q(sb.from('ai_jobs').select('*, tenants(nome)').order('iniciado_em', { ascending: false }).limit(300));
  const porLoja = {};
  jobs.forEach((j) => { const k = j.tenants?.nome || '—'; porLoja[k] = porLoja[k] || { n: 0, custo: 0, erros: 0 }; porLoja[k].n += j.creditos; porLoja[k].custo += Number(j.custo_estimado || 0); if (j.status === 'erro') porLoja[k].erros++; });
  v.innerHTML = `<div class="stack"><h1>Consumo de IA</h1>
    <div class="card tw"><h3 style="margin-bottom:8px">Por loja (últimos 300 usos)</h3><table class="table"><thead><tr><th>Loja</th><th>Usos</th><th>Custo estimado</th><th>Erros</th></tr></thead><tbody>
    ${Object.entries(porLoja).map(([n, x]) => `<tr><td>${esc(n)}</td><td>${x.n}</td><td>US$ ${x.custo.toFixed(3)}</td><td>${x.erros}</td></tr>`).join('') || '<tr><td colspan="4" class="mute">Nenhum uso ainda.</td></tr>'}</tbody></table></div>
    <div class="card tw"><h3 style="margin-bottom:8px">Histórico de processamento</h3><table class="table"><thead><tr><th>Quando</th><th>Loja</th><th>Tipo</th><th>Situação</th><th>Tokens</th><th>Erro</th></tr></thead><tbody>
    ${jobs.map((j) => `<tr><td class="small">${dataHora(j.iniciado_em)}</td><td>${esc(j.tenants?.nome || '')}</td><td>${j.tipo === 'reconhecer' ? 'Reconhecer foto' : 'Legenda'}</td><td><span class="badge ${j.status === 'concluido' ? 'b-ok' : j.status === 'erro' ? 'b-err' : 'b-warn'}">${j.status}</span></td><td class="small">${(j.tokens_entrada || 0) + (j.tokens_saida || 0)}</td><td class="small" style="color:var(--err)">${esc(j.erro || '')}</td></tr>`).join('')}
    </tbody></table></div></div>`;
}

/* ---------------- início do app ---------------- */
async function iniciarApp() {
  const { data: { session } } = await sb.auth.getSession();
  S.user = session?.user || null;
  if (S.user) { try { await carregarBase(); } catch (e) { falha(e); } }
  render();
}
sb.auth.onAuthStateChange((ev, session) => {
  if (ev === 'PASSWORD_RECOVERY') return telaNovaSenha();
  const novo = session?.user || null;
  if ((novo?.id || null) !== (S.user?.id || null)) {
    S.user = novo; S.lojas = []; S.loja = null; S.W = null;
    if (novo) carregarBase().then(render).catch((e) => { falha(e); render(); }); else render();
  }
});
if (/type=(invite|recovery)/.test(location.hash)) {
  sb.auth.getSession().then(() => telaNovaSenha());
} else iniciarApp();
