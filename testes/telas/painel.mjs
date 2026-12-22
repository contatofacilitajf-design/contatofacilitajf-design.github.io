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
 const cons=(t)=>{let um=false,cab=false;const r={then:(ok,no)=>{const l=t==='mensagens'?{...L,telefone:'32999990000',direcao:'recebida',situacao:'recebida',texto:'Tem comissão?',criado:'2026-12-22T14:00:00Z'}:t==='perfis'?{...L,id:'u',nome:'Adm',papel:'${papel}'}:L;return Promise.resolve({data:cab?null:um?l:[l],error:null,count:1}).then(ok,no)}};
  return new Proxy(r,{get:(o,k,p)=>k==='then'?o.then:(...a)=>{if(k==='single'||k==='maybeSingle')um=true;if(k==='select'&&a[1]&&a[1].head)cab=true;return p}})};
 const prof=()=>new Proxy({},{get:(o,k)=>k==='then'?undefined:k===Symbol.iterator?[][Symbol.iterator]:k===Symbol.toPrimitive?()=>0:undefined});
 const lia={alertas:[{texto:'Fila parada'}],sugestoes:[{chave:'a:1',tipo:'a',prioridade:1,titulo:'Falar com Ana',motivo:'Nota 2.',mensagem:'Oi!',envio:{via:'texto',ultima:'2026-12-22T12:28:00Z'},alvo_tipo:'lead',alvo_id:'L1',desde:'2026-12-20T12:00:00Z'},...['Breno','Paulo'].map((n)=>({chave:'c:'+n,tipo:'c',prioridade:3,titulo:'Retomar a conversa com '+n,motivo:'Parado há 3 dias.',mensagem:'Quer ajuda para terminar?',alvo_tipo:'lead',alvo_id:n,desde:'2026-12-18T12:00:00Z'})),{chave:'pedido_incompleto:32999990000',tipo:'pedido_incompleto',prioridade:2,titulo:'Retomar o pedido de Faxina',motivo:'Parou no meio.',mensagem:'Ainda precisa?',alvo_tipo:'conversa',alvo_id:'32999990000',desde:'2026-12-20T12:00:00Z'},{chave:'b:1',tipo:'b',prioridade:2,titulo:'Revisar o perfil de Bia',motivo:'Mudou o perfil.',mensagem:null,alvo_tipo:'lead',alvo_id:'B1',desde:'2026-12-20T12:00:00Z'}],semana:[{nome:'Pedidos recebidos',agora:3,antes:1}],historico:[],regras:[{tipo:'a',titulo:'Nota baixa',ligada:true,limite_dia:10}]};
 const liaAuto2={ligada:false,limite:5,total:20,bloqueio:'O envio automático está desligado.',hoje:0,cartoes:{'a:1':{texto:'Oi, Ana!',motivo:null,espera:null,na_fila:false},'c:Breno':{texto:'Oi, Breno! <img src=x>',motivo:null,espera:'O limite de hoje da LIA acabou.',na_fila:false},'c:Paulo':{texto:'Oi, Paulo!',motivo:'Recebeu mensagem há pouco. A LIA espera.',na_fila:true},'pedido_incompleto:32999990000':{texto:null,motivo:'Passou das 24 horas, e a Meta ainda não tem um modelo aprovado para isto.',espera:null,na_fila:false}},tipos:[{tipo:'c',titulo:'Interessado que esfriou',auto:true}],fila:[{chave:'c:Breno',tipo:'c',titulo:'Retomar a conversa com Breno',texto:'Oi, Breno! <img src=x>',via:'modelo',motivo:null},{chave:'c:Paulo',tipo:'c',titulo:'Retomar a conversa com Paulo',texto:'Oi, Paulo!',via:'modelo',motivo:'Recebeu mensagem há pouco. A LIA espera.'}],envios:[{criado:'2026-12-21T12:00:00Z',titulo:'Encaminhar o pedido de Frete',texto:'Oi, Zeca!',situacao:'entregue',respondeu:true,resolveu:false,alvo_tipo:'envio',alvo_id:'1'}]};
 const num={pedidos:3,pedidos_sem_prestador:1,pedidos_concluidos:1,nota_media:4.5,avaliacoes:2,cadastros:4,abordados:90,responderam:20,interessados:12,aprovados:5,pararam_contato:3,pagamentos:2,recebido:39.8,mensagens_enviadas:100,mensagens_nao_entregues:30,mensagens_recebidas:40},achado=(chave,tipo,nivel,titulo,situacao)=>({chave,tipo,nivel,titulo,impacto:'O contato esfria e pode desistir.',sugestao:'Responder pela tela WhatsApp e conversas.',situacao,visto_primeiro:'2026-12-20T12:00:00Z',visto_ultimo:'2026-12-22T12:00:00Z',resolvido_em:situacao==='resolvido'?'2026-12-21T12:00:00Z':null,vezes:2});
 const painelLia={tarefas:[{id:1,titulo:'Responder 2 conversas',detalhe:'Abrir o WhatsApp.',prioridade:1,vence:'2026-12-20',situacao:'aberta',origem:'rotina',criado:'2026-12-20T12:00:00Z'},{id:2,titulo:'Falar com a Meta',detalhe:'',prioridade:2,vence:null,situacao:'feita',origem:'pessoa',resultado:'Ok',encerrada_em:'2026-12-21T12:00:00Z'}],memoria:[{id:1,tema:'regra',texto:'Sem fidelidade e sem comissão',origem:'pessoa',criado:'2026-12-20T12:00:00Z'}],
  metas:[{chave:'prestadores_ativos',titulo:'Prestadores ativos',unidade:'numero',alvo:500,prazo:'2027-06-11',agora:11,por_semana:20.1},{chave:'pedidos_mes',titulo:'Pedidos recebidos no mês',unidade:'numero',alvo:null,prazo:null,agora:3,por_semana:null}],
  achados:[achado('a','problema','alto','2 conversas esperam uma pessoa há mais de 4 horas','aberto'),achado('b','oportunidade','medio','2 pedidos de Montador de móveis em 90 dias e nenhum prestador ativo','aberto'),achado('c','problema','baixo','Faturas repetidas','ignorado'),achado('d','problema','alto','E-mail parado na fila','resolvido')],
  aprovacoes:[{id:1,acao:'robo_limite_dia',valor:'10',antes:'20',motivo:'42% das mensagens não foram entregues.',origem:'lia',situacao:'pendente',pedido_em:'2026-12-22T12:00:00Z'},{id:2,acao:'campanha_rascunho',valor:{nome:'Volta',publico:'prestador',mensagem:'Oi! Quer terminar o seu cadastro?'},motivo:'Há 12 interessados parados.',origem:'lia',situacao:'pendente',pedido_em:'2026-12-22T12:00:00Z'},{id:3,acao:'robo_ligado',valor:'nao',antes:'sim',motivo:'x',origem:'pessoa',situacao:'executada',decidido_em:'2026-12-21T12:00:00Z',quem:'Adm'}],
  relatorios:[{tipo:'diaria',dia:'2026-12-22',criado:'2026-12-22T10:30:00Z',dados:{numeros:num,antes:num,achados:[{titulo:'E-mail parado na fila'}],tarefas:{abertas:2,atrasadas:1}}}],atividades:[{quando:'2026-12-22T12:00:00Z',quem:'rotina',acao:'Resumo do dia',detalhe:'Resumo pronto.',ok:true}],
  conversa:[{id:1,criado:'2026-12-22T12:00:00Z',pergunta:'Como foi a semana?',resposta:'Chegaram **3 pedidos** em 7 dias.\\n- 1 ficou sem prestador\\n- 1 foi concluído',situacao:'pronta',consultas:[{nome:'Números da empresa',ok:true}]}],rascunhos:{feitos:4,enviados:2,editados:1,nao_usados:1,para_pessoa:1,erros:0},ajustes:{pausada:false,limite:2,modelo:'claude-opus-5-6',gasto_hoje:0.12,gasto_mes:1.4,chave:true},integracoes:[{nome:'WhatsApp',ligada:true,ultimo:'2026-12-22T12:00:00Z',o_que:'última mensagem recebida'},{nome:'Instagram',ligada:false,ultimo:null,o_que:''}]};
 const analise={agora:num,antes:num,financeiro:{assinantes:10,vencidas:0,vencem_7_dias:0,vencem_30_dias:10,proximo_vencimento:'2027-01-15T18:00:00Z',se_todos_renovarem:299,tem_gastos_anotados:false},demanda_90_dias:[{servico:'Montador de móveis',pedidos:2,sem_prestador:0,ativos:0,na_base:174}],bairros_90_dias:[{bairro:'Centro',pedidos:2}],mensagens:[{modelo:'fj_abordagem_3',enviadas:1328,entregues:738,nao_entregues:562,pessoas_que_responderam:270}],mercado:[{categoria:'Casa, obras e reparos',na_base:5547,ativos:5}]};
 const resumo={indicadores:{mensagens_aguardando:2},pendencias:[],alertas:[]};
 return{from:cons,rpc:(n,a)=>{(window.RPCS=window.RPCS||[]).push([n,a]);const p=Promise.resolve({data:n==='painel_resumo'?resumo:n==='lia_central'?lia:n==='lia_auto_painel'?liaAuto2:n==='lia_radar_ver'?[{bairro:'São Pedro',servico:'Eletricista',pedidos:3,parados:2,ativos:0,ativos_no_bairro:0,na_base:40,na_base_bairro:4,acao:'Captar prestadores: há 4 contato(s) novo(s) nesse bairro.'}]:n==='lia_recuperacao'?{parados:1,motivos:[{motivo:'preco',vezes:2}]}:n==='lia_auto_ajusta'?(liaAuto2.ligada=a.p_ligada,liaAuto2.limite=a.p_limite,null):n==='lia_aprovar_envio'?(a.p_chave==='a:1'?{situacao:'enviada'}:{situacao:'na_fila',motivo:'O limite de hoje da LIA acabou.'}):n==='lia_painel'?painelLia:n==='lia_analise'?analise:n==='lia_verificar_agora'?{abertos:2}:[],error:null});p.maybeSingle=p.single=()=>p;return p},
  channel:()=>({on(){return this},subscribe(){return this}}),removeChannel(){},storage:{from:()=>({getPublicUrl:()=>({data:{publicUrl:''}}),createSignedUrl:async()=>({data:{signedUrl:''}}),list:async()=>({data:[]})})},functions:{invoke:async(n,o)=>n!=='lia'?{data:{},error:null}:o.body.rascunho?((window.SUGS=window.SUGS||[]).push(o.body.rascunho),{data:o.body.rascunho.nova?{situacao:'humano',id:6,motivo:'Reclamação.'}:{situacao:'pronto',id:5,texto:'Não tem comissão. <img src=x>'},error:null}):o.body.pergunta==='erro'?{data:null,error:{message:'non-2xx',context:{json:async()=>({erro:'o limite de gasto de hoje foi atingido'})}}}:{data:{resposta:'Fale com a Ana. <img src=x>',consultas:[{nome:'Situação da operação',ok:true}]},error:null}},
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
    await p.evaluate(() => abrir("lia")); await p.getByRole("button", { name: "Aprovar", exact: true }).first().waitFor();
    assert.ok(!(await p.locator("#tela").innerText()).includes("null") && !(await p.locator(".lia-g").allTextContents()).join().includes("null"), "sugestão sem texto não mostra null");
    assert.equal(await p.locator(".lia-g:has(.lia-s button)").count(), 4, "sugestões do mesmo tipo ficam juntas"); assert.equal(await p.locator(".lia-g blockquote", { hasText: "Oi, Breno! <img src=x>" }).count(), 2, "o cartão mostra o texto exato que vai sair");
    if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/lia-${tam.width}.png`, fullPage: true });
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "a LIA não pode rolar para o lado");
    await p.locator(".lia-g summary", { hasText: "Retomar o pedido" }).click(); await p.getByLabel("Motivo da desistência").selectOption("preco"); await p.getByText("Motivo guardado.").waitFor();
    assert.deepEqual(await p.evaluate(() => window.RPCS.find((r) => r[0] === "lia_desistencia")[1]), { p_chave: "pedido_incompleto:32999990000", p_motivo: "preco" }); assert.equal(await p.getByLabel("Motivo da desistência").count(), 0, "quem desistiu sai da lista");
    { // envio automático: só liga com confirmação, e o cartão diz quem cuida
      await p.getByText("O que ela enviaria").click(); assert.equal(await p.locator(".lia-g blockquote", { hasText: "Oi, Breno! <img src=x>" }).count(), 2); assert.equal(await p.locator("#tela .card img").count(), 0, "o texto é sempre texto");
      p.once("dialog", (d) => d.dismiss()); await p.getByRole("button", { name: "Ligar", exact: true }).click(); await p.waitForTimeout(80); assert.ok(!await p.evaluate(() => window.RPCS.some((r) => r[0] === "lia_auto_ajusta")), "sem confirmar não liga");
      p.once("dialog", (d) => { assert.match(d.message(), /até 5 mensagens por dia.*20 por dia no total/); d.accept(); }); await p.getByRole("button", { name: "Ligar", exact: true }).click(); await p.getByRole("button", { name: "Parar os envios" }).waitFor();
      assert.deepEqual(await p.evaluate(() => window.RPCS.find((r) => r[0] === "lia_auto_ajusta")[1]), { p_ligada: true, p_limite: 5 });
      await p.locator(".lia-g summary", { hasText: "Interessado que esfriou" }).or(p.locator(".lia-g summary", { hasText: "Retomar a conversa" })).first().click(); await p.getByText("A LIA vai enviar").waitFor(); await p.getByText("Recebeu mensagem há pouco. A LIA espera.").waitFor(); await p.getByText("Próximas mensagens").click();
      if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/lia-auto-${tam.width}.png`, fullPage: true });
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "o envio automático não rola para o lado");
      await p.getByRole("button", { name: "Parar os envios" }).click(); await p.getByRole("button", { name: "Ligar", exact: true }).waitFor(); assert.equal(await p.evaluate(() => window.RPCS.filter((r) => r[0] === "lia_auto_ajusta").at(-1)[1].p_ligada), false, "parar é um toque só");
    }
    { // aprovar envia; sem poder agora, entra na fila; sem modelo, explica e deixa copiar
      const chamadas = (n) => p.evaluate((x) => window.RPCS.filter((r) => r[0] === x).map((r) => r[1].p_chave), n), c = p.locator(".lia-s", { hasText: "Retomar a conversa com Breno" }).filter({ has: p.locator(".chips") });
      await p.getByText("Última mensagem enviada para a pessoa").first().waitFor(); await p.locator(".lia-s", { hasText: "Falar com Ana" }).getByRole("button", { name: "Aprovar", exact: true }).click(); await p.getByText("O resultado aparece em O que ela já enviou.").waitFor(); assert.deepEqual(await chamadas("lia_aprovar_envio"), ["a:1"]); assert.deepEqual(await chamadas("lia_decidir"), [], "enviar não copia nem abre o cadastro"); assert.equal(await p.getByRole("button", { name: /Amanhã|Ver cadastro|opiar/ }).count(), 0, "cartões só com Aprovar e Dispensar");
      if (!await c.isVisible()) await p.locator(".lia-g summary", { hasText: "Retomar a conversa" }).first().click();
      await c.getByRole("button", { name: "Aprovar", exact: true }).click(); await c.getByRole("button", { name: "Tirar da fila" }).waitFor(); assert.match(await c.innerText(), /Na fila O limite de hoje da LIA acabou\. A LIA envia assim que puder\./);
      if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/lia-aprovar-${tam.width}.png`, fullPage: true });
      await c.getByRole("button", { name: "Tirar da fila" }).click(); await c.getByRole("button", { name: "Aprovar", exact: true }).waitFor(); assert.deepEqual(await chamadas("lia_aprovar_cancela"), ["c:Breno"]);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "os cartões não rolam para o lado");
    }
    await p.locator(".lia-g summary", { hasText: "Revisar o perfil" }).click(); await p.locator(".lia-s", { hasText: "Revisar o perfil" }).getByRole("button", { name: "Abrir", exact: true }).click(); await p.waitForTimeout(80);
    await p.evaluate(() => document.querySelectorAll(".ovl").forEach((o) => o.remove())); // aprovar abre o cadastro por cima
    for (const aba of ["Conversa", "Operação", "Tarefas", "Aprovações", "Gestão", "Memória", "Ajustes"]) {
      await p.getByRole("tab", { name: aba }).click(); await p.waitForFunction((a) => document.querySelector("#tela .chip.on")?.textContent.startsWith(a) && document.querySelectorAll("#tela .card").length, aba); await p.waitForTimeout(80);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), aba + ": não pode rolar para o lado");
      if (aba === "Gestão") { await p.getByText("Captar prestadores: há 4").waitFor(); assert.ok((await p.locator("#tela").innerText()).includes("Preço")); }
      if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/lia-${aba.normalize("NFD").replace(/[^A-Za-z]/g, "")}-${tam.width}.png`, fullPage: true });
    }
    const chamou = (n) => p.evaluate((x) => window.RPCS.filter((r) => r[0] === x).at(-1)?.[1], n);
    await p.getByRole("tab", { name: "Aprovações" }).click(); await p.getByText("de 20 para 10").waitFor(); assert.equal(await chamou("lia_aprovacao_decidir"), undefined, "abrir a aba não aprova nada");
    await p.getByRole("button", { name: "Aprovar", exact: true }).first().click(); await p.getByText("Aprovado e feito.").waitFor(); assert.deepEqual(await chamou("lia_aprovacao_decidir"), { p_id: 1, p_aprova: true });
    await p.getByRole("tab", { name: "Conversa" }).click(); await p.getByRole("button", { name: "O que devo fazer hoje?" }).click(); await p.getByText("Fale com a Ana. <img src=x>").waitFor(); assert.equal(await p.locator(".lia-c img").count(), 0, "a resposta é sempre texto");
    await p.getByLabel("Pergunta para a LIA").fill("erro"); await p.getByRole("button", { name: "Perguntar" }).click(); await p.getByText("O limite de gasto de hoje foi atingido").waitFor();
    await p.getByRole("tab", { name: "Ajustes" }).click(); await p.getByLabel("Chave da Anthropic").fill("errada"); await p.locator(".lia-p button").click(); await p.getByText("Cole a chave inteira").waitFor(); assert.equal(await chamou("salvar_segredo"), undefined);
  }
  if (papel === "admin" && !antigo) { // sugestão da LIA na conversa do WhatsApp
    await p.evaluate(() => { document.querySelectorAll(".ovl,.toast").forEach((o) => o.remove()); window.ENVIOS = []; const f = window.fetch; window.fetch = (u, o) => String(u).includes("acao=responder") ? (ENVIOS.push(JSON.parse(o.body)), Promise.resolve(new Response('{"ok":true}'))) : f(u, o); conversa({ tel: "32999990000", lead_id: "L1" }, "Ana"); });
    await p.getByText("Não tem comissão. <img src=x>").waitFor(); assert.equal(await p.locator(".wa-lia img").count(), 0, "a sugestão é sempre texto"); assert.equal(await p.locator(".wa-in").inputValue(), "", "a sugestão não entra sozinha na caixa");
    if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/sugestao-${tam.width}.png` });
    await p.getByRole("button", { name: "Usar", exact: true }).click(); assert.equal(await p.locator(".wa-in").inputValue(), "Não tem comissão. <img src=x>"); assert.deepEqual(await p.evaluate(() => ENVIOS), [], "usar não envia");
    await p.getByRole("button", { name: "Enviar", exact: true }).click(); await p.waitForFunction(() => window.RPCS.some((r) => r[0] === "lia_rascunho_uso")); assert.equal(await p.evaluate(() => ENVIOS.length), 1);
    assert.deepEqual(await p.evaluate(() => window.RPCS.find((r) => r[0] === "lia_rascunho_uso")[1]), { p_id: 5, p_uso: "enviado", p_final: "Não tem comissão. <img src=x>" }); assert.deepEqual(await p.evaluate(() => SUGS), [{ tel: "32999990000", nova: false }], "uma sugestão por mensagem");
    await p.evaluate(() => { document.querySelectorAll(".ovl").forEach((o) => o.remove()); conversa({ tel: "32999990000", lead_id: "L1" }, "Ana"); }); await p.getByRole("button", { name: "Outra", exact: true }).click(); await p.getByText("A LIA prefere que você responda").waitFor();
  }
  await ctx.close(); return { saida, erros };
}
const casos = [["computador", { width: 1280, height: 900 }], ["celular", { width: 375, height: 760 }]].flatMap(([nome, tam]) => ["admin", "equipe"].map((papel) => [nome, tam, papel]));
await Promise.all(casos.map(async ([nome, tam, papel]) => {
  const novo = await telas(raiz + "painel/app.html", papel, tam); const n = Object.keys(novo.saida).length;
  assert.ok(n >= 18, "faltam telas: " + n);
  const falhou = Object.entries(novo.saida).filter(([, v]) => v.includes("Não foi possível carregar")).map(([k]) => k);
  if (antigo) { const velho = await telas(antigo, papel, tam); assert.deepEqual(Object.keys(novo.saida), Object.keys(velho.saida)); for (const k in velho.saida) assert.ok(velho.saida[k] === novo.saida[k], "tela diferente: " + k); assert.deepEqual(novo.erros, velho.erros); }
  console.log(`ok  ${n} telas, ${papel}, ${nome}` + (antigo ? ", iguais às antigas" : "") + (falhou.length ? " (sem dados no teste: " + falhou.join(", ") + ")" : "") + (novo.erros.length ? " erros: " + novo.erros.join(" / ") : ""));
}));
await telas(raiz + "painel/app.html", "admin", { width: 1280, height: 900 }, "whatsapp.js"); console.log("ok  avisa quando uma parte do painel não baixa");
await nav.close();
