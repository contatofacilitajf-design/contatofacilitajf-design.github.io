"use client";
import Link from "next/link";
import { useState } from "react";
import { alternar, Armadilha, Campo, Grupo, mascaraTelefone, useEnvio } from "@/components/campos";
import { servicos } from "@/lib/servicos";
import { dias, experienciaOpcoes, turnos, validarPrestador } from "@/lib/validacao";
import { nomeServico } from "@/lib/servicos";

const nomes = (ids: unknown, lista: { id: string; nome: string }[]) =>
  (ids as string[]).map((i) => lista.find((x) => x.id === i)?.nome ?? i).join(", ");
const montar = (d: Record<string, unknown>) => ({
  assunto: `Novo profissional: ${d.nome} (${(d.servicos as string[]).map(nomeServico).join(", ")})`,
  campos: {
    "Tipo": "Cadastro de profissional",
    "Nome": String(d.nome),
    "WhatsApp": mascaraTelefone(String(d.whatsapp)),
    "Abrir conversa": `https://wa.me/55${d.whatsapp}`,
    "E-mail": String(d.email ?? "-"),
    "Serviços": (d.servicos as string[]).map(nomeServico).join(", "),
    "Outro serviço": String(d.outro_servico ?? "-"),
    "Experiência": experienciaOpcoes.find((x) => x.id === d.experiencia)?.nome ?? "",
    "Sobre o trabalho": String(d.sobre ?? "-"),
    "Bairro de saída (uso interno)": String(d.bairro_base),
    "Atende": d.cidade_toda ? "Juiz de Fora inteira" : String(d.bairros_atendidos),
    "Dias": nomes(d.dias, dias),
    "Horários": nomes(d.turnos, turnos),
    "Como conheceu": String(d.como_conheceu ?? "-"),
    "Maior de 18": "Sim",
  },
});

const comoConheceu = ["Instagram", "Indicação de alguém", "Grupo de WhatsApp", "Google", "Outro"];

export function FormPrestador() {
  const vazio = {
    nome: "", whatsapp: "", email: "", outro_servico: "", bairro_base: "", bairros_atendidos: "",
    experiencia: "", sobre: "", como_conheceu: "", site_empresa: "",
  };
  const [f, setF] = useState(vazio);
  const [lista, setLista] = useState({ servicos: [] as string[], dias: [] as string[], turnos: [] as string[] });
  const [cidadeToda, setCidadeToda] = useState(false);
  const [maiorIdade, setMaiorIdade] = useState(false);
  const [consentimento, setConsentimento] = useState(false);
  const { estado, enviar } = useEnvio(validarPrestador, montar);
  const e = estado.erros || {};
  const muda = (campo: keyof typeof vazio) => (ev: { target: { value: string } }) =>
    setF({ ...f, [campo]: campo === "whatsapp" ? mascaraTelefone(ev.target.value) : ev.target.value });
  const marca = (chave: keyof typeof lista, id: string) => setLista({ ...lista, [chave]: alternar(lista[chave], id) });

  if (estado.tipo === "ok") {
    return (
      <div className="aviso aviso-ok" role="status">
        <h2>Cadastro recebido!</h2>
        <p>
          Obrigado, {f.nome.split(" ")[0]}. A equipe da Facilita JF vai ler o seu cadastro e falar com você pelo
          número <strong>{f.whatsapp}</strong>.
        </p>
        <p><Link href="/" className="link-simples">Voltar ao início</Link></p>
      </div>
    );
  }

  return (
    <form
      className="formulario"
      noValidate
      onSubmit={(ev) => {
        ev.preventDefault();
        enviar({
          ...f, ...lista,
          servicos: lista.servicos,
          outro_servico: lista.servicos.includes("outro") ? f.outro_servico : "",
          bairros_atendidos: cidadeToda ? "" : f.bairros_atendidos,
          cidade_toda: cidadeToda, maior_idade: maiorIdade, consentimento,
        });
      }}
    >
      <Armadilha valor={f.site_empresa} mudar={(v) => setF({ ...f, site_empresa: v })} />

      <h2 className="subtitulo-form">Seus dados</h2>
      <Campo id="nome" rotulo="Nome completo" erro={e.nome}>
        <input id="nome" autoComplete="name" maxLength={80} value={f.nome} onChange={muda("nome")} aria-invalid={!!e.nome} />
      </Campo>
      <Campo id="whatsapp" rotulo="WhatsApp com DDD" erro={e.whatsapp}>
        <input id="whatsapp" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(32) 99999-9999" value={f.whatsapp} onChange={muda("whatsapp")} aria-invalid={!!e.whatsapp} />
      </Campo>
      <Campo id="email" rotulo="E-mail" opcional erro={e.email}>
        <input id="email" type="email" autoComplete="email" maxLength={120} value={f.email} onChange={muda("email")} aria-invalid={!!e.email} />
      </Campo>

      <h2 className="subtitulo-form">Seu trabalho</h2>
      <Grupo rotulo="Quais serviços você faz?" ajuda="Pode marcar mais de um." erro={e.servicos}>
        <div className="opcoes opcoes-grade">
          {servicos.map((s) => (
            <label key={s.id} className="opcao">
              <input type="checkbox" checked={lista.servicos.includes(s.id)} onChange={() => marca("servicos", s.id)} />
              <span>{s.nome}</span>
            </label>
          ))}
        </div>
      </Grupo>
      {lista.servicos.includes("outro") && (
        <Campo id="outro_servico" rotulo="Qual outro serviço?" erro={e.outro_servico}>
          <input id="outro_servico" maxLength={120} value={f.outro_servico} onChange={muda("outro_servico")} aria-invalid={!!e.outro_servico} />
        </Campo>
      )}
      <Campo id="experiencia" rotulo="Há quanto tempo você trabalha com isso?" erro={e.experiencia}>
        <select id="experiencia" value={f.experiencia} onChange={muda("experiencia")} aria-invalid={!!e.experiencia}>
          <option value="">Escolha</option>
          {experienciaOpcoes.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
        </select>
      </Campo>
      <Campo id="sobre" rotulo="Conte um pouco do seu trabalho" opcional ajuda="Ex.: faço instalação elétrica residencial, tenho ferramentas próprias e carro." erro={e.sobre}>
        <textarea id="sobre" rows={3} maxLength={800} value={f.sobre} onChange={muda("sobre")} />
      </Campo>

      <h2 className="subtitulo-form">Onde e quando você atende</h2>
      <Campo id="bairro_base" rotulo="Bairro de onde você sai para trabalhar" ajuda="Só o bairro. Ele não aparece no site." erro={e.bairro_base}>
        <input id="bairro_base" maxLength={80} value={f.bairro_base} onChange={muda("bairro_base")} aria-invalid={!!e.bairro_base} />
      </Campo>
      <div className="campo">
        <label className="opcao">
          <input type="checkbox" checked={cidadeToda} onChange={(ev) => setCidadeToda(ev.target.checked)} />
          <span>Atendo Juiz de Fora inteira</span>
        </label>
      </div>
      {!cidadeToda && (
        <Campo id="bairros_atendidos" rotulo="Quais bairros ou regiões você atende?" ajuda="Ex.: Centro, São Mateus, Cascatinha, Zona Norte." erro={e.bairros_atendidos}>
          <textarea id="bairros_atendidos" rows={2} maxLength={400} value={f.bairros_atendidos} onChange={muda("bairros_atendidos")} aria-invalid={!!e.bairros_atendidos} />
        </Campo>
      )}
      <Grupo rotulo="Dias em que você trabalha" erro={e.dias}>
        <div className="opcoes opcoes-linha">
          {dias.map((d) => (
            <label key={d.id} className="opcao opcao-chip">
              <input type="checkbox" checked={lista.dias.includes(d.id)} onChange={() => marca("dias", d.id)} />
              <span>{d.nome}</span>
            </label>
          ))}
        </div>
      </Grupo>
      <Grupo rotulo="Horários" erro={e.turnos}>
        <div className="opcoes opcoes-linha">
          {turnos.map((t) => (
            <label key={t.id} className="opcao opcao-chip">
              <input type="checkbox" checked={lista.turnos.includes(t.id)} onChange={() => marca("turnos", t.id)} />
              <span>{t.nome}</span>
            </label>
          ))}
        </div>
      </Grupo>

      <Campo id="como_conheceu" rotulo="Como conheceu a Facilita JF?" opcional>
        <select id="como_conheceu" value={f.como_conheceu} onChange={muda("como_conheceu")}>
          <option value="">Escolha</option>
          {comoConheceu.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </Campo>

      <div className={`campo${e.maior_idade ? " campo-erro" : ""}`}>
        <label className="opcao opcao-termo">
          <input type="checkbox" checked={maiorIdade} onChange={(ev) => setMaiorIdade(ev.target.checked)} />
          <span>Tenho 18 anos ou mais e sei que, se o cadastro for aprovado, há mensalidade (R$ 9,90 no 1º mês para os 100 primeiros, depois R$ 29,90).</span>
        </label>
        {e.maior_idade && <p className="erro">{e.maior_idade}</p>}
      </div>
      <div className={`campo${e.consentimento ? " campo-erro" : ""}`}>
        <label className="opcao opcao-termo">
          <input type="checkbox" checked={consentimento} onChange={(ev) => setConsentimento(ev.target.checked)} />
          <span>
            Concordo que a Facilita JF guarde estes dados para avaliar o meu cadastro e me indicar a clientes, e que
            passe o meu nome e WhatsApp ao cliente quando eu aceitar um serviço, conforme a{" "}
            <Link href="/privacidade" target="_blank">Política de Privacidade</Link>.
          </span>
        </label>
        {e.consentimento && <p className="erro">{e.consentimento}</p>}
      </div>

      {estado.tipo === "falha" && <p className="aviso aviso-falha" role="alert">{estado.mensagem}</p>}

      <button type="submit" className="botao botao-grande" disabled={estado.tipo === "enviando"}>
        {estado.tipo === "enviando" ? "Enviando..." : "Enviar cadastro"}
      </button>
    </form>
  );
}
