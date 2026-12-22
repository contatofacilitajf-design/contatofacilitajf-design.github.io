"use strict";
/* ---------- Vínculos e indicações ---------- */
TELAS.indicacoes = async (c) => {
 const [prestadores, rows] = await Promise.all([
  q(sb.from("leads").select("id,nome,categoria,sub,tel").eq("situacao_cadastral","aprovado").eq("situacao_operacional","ativo").order("nome").limit(2000)),
  q(sb.from("indicacoes").select("*").order("criado_em",{ascending:false}).limit(1000))
 ]);
 const pm=new Map(prestadores.map(x=>[x.id,x]));
 const labels={indicado:"Indicado",aceitou:"Aceitou",recusou:"Recusou",em_atendimento:"Em atendimento",concluido:"Concluído"};
 const cliente=h("input",{class:"inp",placeholder:"Nome do cliente",required:""});
 const telefone=h("input",{class:"inp",placeholder:"WhatsApp do cliente",inputmode:"tel"});
 const prestador=h("select",{class:"sel"},h("option",{value:"",text:"Selecione o prestador"}),prestadores.map(x=>h("option",{value:x.id,text:x.nome+" · "+[x.categoria,x.sub].filter(Boolean).join(" / ")})));
 const servico=h("input",{class:"inp",placeholder:"Serviço solicitado",required:""});
 const obs=h("textarea",{class:"inp",rows:"2",placeholder:"Observações (opcional)"});
 const campo=(t,e)=>h("div",{class:"fld"},h("label",{text:t}),e);
 const msg=h("div",{class:"msg"});
 const salvar=h("button",{class:"btn green",type:"submit"},"Registrar indicação");
 const form=h("form",{class:"card"});
 form.append(h("h2",{text:"Nova indicação"}),h("p",{class:"msg",text:"Informe o cliente e escolha o prestador que será indicado."}),
  campo("Nome do cliente",cliente),campo("Telefone / WhatsApp",telefone),campo("Prestador indicado",prestador),campo("Serviço solicitado",servico),campo("Observações",obs),msg,salvar);
 form.addEventListener("submit",async ev=>{
  ev.preventDefault();
  if(!cliente.value.trim()||!prestador.value||!servico.value.trim()){msg.textContent="Preencha cliente, prestador e serviço.";return;}
  salvar.disabled=true;msg.textContent="Salvando…";
  try{const {error}=await sb.from("indicacoes").insert({cliente_nome:cliente.value.trim(),cliente_telefone:telefone.value.trim(),prestador_id:prestador.value,servico:servico.value.trim(),observacoes:obs.value.trim()});if(error)throw error;toast("Indicação registrada.");await TELAS.indicacoes(c);}
  catch(e){erro(e);salvar.disabled=false;msg.textContent="Não foi possível salvar. Confira os dados e tente novamente.";}
 });
 const busca=h("input",{class:"inp",type:"search",placeholder:"Buscar cliente, prestador ou serviço"});
 const filtro=h("select",{class:"sel"},h("option",{value:"",text:"Todas as situações"}),Object.entries(labels).map(([k,v])=>h("option",{value:k,text:v})));
 const lista=h("div");
 const render=()=>{
  const term=busca.value.trim().toLocaleLowerCase("pt-BR");
  const arr=rows.filter(x=>[x.cliente_nome,x.cliente_telefone,x.servico,pm.get(x.prestador_id)?.nome].join(" ").toLocaleLowerCase("pt-BR").includes(term)&&(!filtro.value||x.status===filtro.value));
  lista.replaceChildren();
  if(!arr.length){lista.append(vazio("Nenhuma indicação encontrada.","Registre uma indicação para iniciar o histórico."));return;}
  arr.forEach(x=>{
   const p=pm.get(x.prestador_id)||{};
   const s=h("select",{class:"sel"},Object.entries(labels).map(([k,v])=>h("option",{value:k,text:v,selected:k===x.status})));
   const atualizar=h("button",{class:"btn sm green",type:"button"},"Salvar situação");
   atualizar.onclick=async()=>{atualizar.disabled=true;try{const {error}=await sb.from("indicacoes").update({status:s.value,atualizado_em:new Date().toISOString()}).eq("id",x.id);if(error)throw error;toast("Situação atualizada.");await TELAS.indicacoes(c);}catch(e){erro(e);atualizar.disabled=false;}};
   lista.append(h("article",{class:"card"},
    h("div",{class:"row"},h("div",null,h("h3",{text:x.servico}),h("p",{text:"Cliente: "+x.cliente_nome+" · "+(x.cliente_telefone||"sem telefone")}),h("p",{text:"Prestador: "+(p.nome||"Prestador não localizado")+" · "+[p.categoria,p.sub].filter(Boolean).join(" / ")})),h("span",{class:"pill",text:labels[x.status]||x.status})),
    h("p",{class:"msg",text:"Registrada em "+new Date(x.criado_em).toLocaleString("pt-BR")}),
    x.observacoes?h("p",{text:x.observacoes}):null,campo("Situação",s),atualizar));
  });
 };
 busca.addEventListener("input",render);filtro.addEventListener("change",render);
 cab(c,"Vínculos e indicações","Consulte o histórico de prestadores indicados para cada cliente.");
 c.append(form,h("section",{class:"card"},h("div",{class:"row"},h("h2",{text:"Histórico"}),h("span",{class:"pill",text:rows.length+" indicações"})),campo("Pesquisar",busca),campo("Situação",filtro),lista));
 render();
};
