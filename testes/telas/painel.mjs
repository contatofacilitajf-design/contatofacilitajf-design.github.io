// Abre todas as telas do painel com o Supabase imitado, como administração e como equipe, em computador e celular.
// Rodar: node testes/telas/painel.mjs [painel antigo.html]   Com o arquivo antigo, exige que cada tela saia igual à dele.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
const req = createRequire(import.meta.url);
let pw; try { pw = req("playwright"); } catch { pw = req(execSync("npm root -g").toString().trim() + "/playwright"); }
const raiz = new URL("../../", import.meta.url).pathname, antigo = process.argv[2];
const T = "2026-12-20T12:00:00Z", dados = { nome: "Ana", Nome: "Ana", "Serviço": "Pintura", Bairro: "Centro", WhatsApp: "32999990000" };
const linha = { id: 1, lead_id: "L1", nome: "ANA SILVA", primeiro: "ANA", email: "a@t.invalid", papel: "equipe", tel: "32999990000", categoria: "Pintura", bairro: "Centro", status: "aprovado", tipo: "pedido", situacao: "nova", etapa: "novo", dados, criado: T, atualizado: T, quando: T, valor: 10, titulo: "Teste", legenda: "Teste", texto: "Oi", direcao: "entrada", chave: "robo_ligado", fotos: [], servicos: "Pintura" };
const falso = (papel) => `window.supabase={createClient:()=>{
 const L=${JSON.stringify(linha)},U={id:'u',email:'a@t.invalid',last_sign_in_at:'${T}'};
 const cons=(t)=>{let um=false,cab=false;const r={then:(ok,no)=>{const l=t==='perfis'?{...L,id:'u',nome:'Adm',papel:'${papel}'}:L;return Promise.resolve({data:cab?null:um?l:[l],error:null,count:1}).then(ok,no)}};
  return new Proxy(r,{get:(o,k,p)=>k==='then'?o.then:(...a)=>{if(k==='single'||k==='maybeSingle')um=true;if(k==='select'&&a[1]&&a[1].head)cab=true;return p}})};
 const prof=()=>new Proxy({},{get:(o,k)=>k==='then'?undefined:k===Symbol.iterator?[][Symbol.iterator]:k===Symbol.toPrimitive?()=>0:undefined});
 const lia={alertas:[{texto:'Fila parada'}],sugestoes:[{chave:'a:1',tipo:'a',prioridade:1,titulo:'Falar com Ana',motivo:'Nota 2.',mensagem:'Oi!',alvo_tipo:'lead',alvo_id:'L1',desde:'2026-12-20T12:00:00Z'}],semana:[{nome:'Pedidos recebidos',agora:3,antes:1}],historico:[],regras:[{tipo:'a',titulo:'Nota baixa',ligada:true,limite_dia:10}]};
 const resumo={indicadores:{mensagens_aguardando:2},pendencias:[],alertas:[]};
 return{from:cons,rpc:(n)=>{const p=Promise.resolve({data:n==='painel_resumo'?resumo:n==='lia_central'?lia:[],error:null});p.maybeSingle=p.single=()=>p;return p},
  channel:()=>({on(){return this},subscribe(){return this}}),removeChannel(){},storage:{from:()=>({getPublicUrl:()=>({data:{publicUrl:''}}),createSignedUrl:async()=>({data:{signedUrl:''}}),list:async()=>({data:[]})})},functions:{invoke:async()=>({data:{},error:null})},
  auth:{getSession:async()=>({data:{session:{user:U,access_token:'x'}}}),getUser:async()=>({data:{user:U}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({})}}}}`;
const nav = await pw.chromium.launch({ executablePath: existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined });
async function telas(app, papel, tam, falta) {
  const ctx = await nav.newContext({ viewport: tam, timezoneId: "America/Sao_Paulo", serviceWorkers: "block" }); const p = await ctx.newPage(); const erros = []; p.on("pageerror", (e) => erros.push(String(e)));
  await p.clock.setFixedTime(new Date("2026-12-22T15:00:00Z"));
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.host === "cdn.jsdelivr.net") return r.fulfill({ contentType: "text/javascript", body: falso(papel) });
    if (u.host !== "facilitajf.com.br" || (falta && u.pathname.includes(falta))) return r.abort();
    const arq = u.pathname === "/painel/app.html" ? app : raiz + u.pathname.slice(1) + (u.pathname.endsWith("/") ? "index.html" : "");
    return existsSync(arq) ? r.fulfill({ body: readFileSync(arq), contentType: /html$/.test(arq) ? "text/html" : /css$/.test(arq) ? "text/css" : /js$/.test(arq) ? "text/javascript" : undefined }) : r.abort();
  });
  await p.goto("https://facilitajf.com.br/painel/");
  if (falta) { await p.getByText("A internet falhou ao abrir o painel").waitFor({ timeout: 8000 }); await ctx.close(); return; }
  await p.waitForSelector("#nav a", { timeout: 8000 });
  const ids = await p.evaluate(() => Object.keys(TELAS)); const saida = {};
  for (const id of ids) {
    await p.evaluate((x) => abrir(x), id); await p.waitForTimeout(60);
    if (!await p.$("#tela")) throw new Error("a tela sumiu em " + id + ": " + await p.evaluate(() => document.body.innerText.slice(0, 200)) + erros);
    saida[id] = await p.evaluate(() => document.querySelector("#tela").innerHTML + "|" + document.querySelector("#nav").innerHTML + "|" + location.hash + "|" + [...document.querySelectorAll("#tela *")].map((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height, getComputedStyle(e).color].join(); }).join(";"));
  }
  if (ids.includes("lia") && papel === "admin") {
    await p.evaluate(() => abrir("lia")); await p.getByRole("button", { name: "Aprovar e copiar o texto" }).waitFor();
    if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/lia-${tam.width}.png`, fullPage: true });
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "a LIA não pode rolar para o lado");
    await p.getByRole("button", { name: "Aprovar e copiar o texto" }).click(); await p.getByText("Texto para enviar:").waitFor();
  }
  await ctx.close(); return { saida, erros };
}
for (const [nome, tam] of [["computador", { width: 1280, height: 900 }], ["celular", { width: 375, height: 760 }]]) for (const papel of ["admin", "equipe"]) {
  const novo = await telas(raiz + "painel/app.html", papel, tam); const n = Object.keys(novo.saida).length;
  assert.ok(n >= 18, "faltam telas: " + n);
  const falhou = Object.entries(novo.saida).filter(([, v]) => v.includes("Não foi possível carregar")).map(([k]) => k);
  if (antigo) { const velho = await telas(antigo, papel, tam); assert.deepEqual(Object.keys(novo.saida), Object.keys(velho.saida)); for (const k in velho.saida) assert.ok(velho.saida[k] === novo.saida[k], "tela diferente: " + k); assert.deepEqual(novo.erros, velho.erros); }
  console.log(`ok  ${n} telas, ${papel}, ${nome}` + (antigo ? ", iguais às antigas" : "") + (falhou.length ? " (sem dados no teste: " + falhou.join(", ") + ")" : "") + (novo.erros.length ? " erros: " + novo.erros.join(" / ") : ""));
}
await telas(raiz + "painel/app.html", "admin", { width: 1280, height: 900 }, "whatsapp.js"); console.log("ok  avisa quando uma parte do painel não baixa");
await nav.close();
