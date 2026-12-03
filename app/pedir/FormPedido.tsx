"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Armadilha, Campo, Grupo, mascaraTelefone, useEnvio } from "@/components/campos";
import { servicos } from "@/lib/servicos";
import { quandoOpcoes, validarPedido } from "@/lib/validacao";
import { idsServicos, nomeServico } from "@/lib/servicos";

const tel = (d: unknown) => mascaraTelefone(String(d));
const montar = (d: Record<string, unknown>) => ({
  assunto: `Novo pedido: ${nomeServico(String(d.servico))} - ${d.bairro}`,
  campos: {
    "Tipo": "Pedido de serviço",
    "Serviço": nomeServico(String(d.servico)),
    "Descrição": String(d.descricao),
    "Bairro": String(d.bairro),
    "Para quando": quandoOpcoes.find((q) => q.id === d.quando)?.nome ?? "",
    "Nome": String(d.nome),
    "WhatsApp": tel(d.whatsapp),
    "Abrir conversa": `https://wa.me/55${d.whatsapp}`,
  },
});

export function FormPedido() {
  const vazio = { servico: "", descricao: "", bairro: "", quando: "", nome: "", whatsapp: "", site_empresa: "" };
  const [f, setF] = useState(vazio);
  const [consentimento, setConsentimento] = useState(false);
  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("servico") || "";
    if (idsServicos.includes(s)) setF((atual) => ({ ...atual, servico: s }));
  }, []);
  const { estado, setEstado, enviar } = useEnvio(validarPedido, montar);
  const e = estado.erros || {};
  const muda = (campo: keyof typeof vazio) => (ev: { target: { value: string } }) =>
    setF({ ...f, [campo]: campo === "whatsapp" ? mascaraTelefone(ev.target.value) : ev.target.value });

  if (estado.tipo === "ok") {
    return (
      <div className="aviso aviso-ok" role="status">
        <h2>Pedido recebido!</h2>
        <p>
          Obrigado, {f.nome.split(" ")[0]}. A equipe da Facilita JF vai falar com você pelo número{" "}
          <strong>{f.whatsapp}</strong> assim que tiver uma indicação.
        </p>
        <p>
          <button type="button" className="botao botao-contorno" onClick={() => { setF({ ...vazio, servico: "" }); setConsentimento(false); setEstado({ tipo: "parado" }); }}>
            Fazer outro pedido
          </button>{" "}
          <Link href="/" className="link-simples">Voltar ao início</Link>
        </p>
      </div>
    );
  }

  return (
    <form
      className="formulario"
      noValidate
      onSubmit={(ev) => {
        ev.preventDefault();
        enviar({ ...f, consentimento });
      }}
    >
      <Armadilha valor={f.site_empresa} mudar={(v) => setF({ ...f, site_empresa: v })} />

      <Campo id="servico" rotulo="Qual serviço você precisa?" erro={e.servico}>
        <select id="servico" value={f.servico} onChange={muda("servico")} aria-invalid={!!e.servico}>
          <option value="">Escolha</option>
          {servicos.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
        </select>
      </Campo>

      <Campo id="descricao" rotulo="Descreva o que precisa ser feito" ajuda="Ex.: o chuveiro parou de esquentar e o disjuntor desarma." erro={e.descricao}>
        <textarea id="descricao" rows={4} maxLength={1000} value={f.descricao} onChange={muda("descricao")} aria-invalid={!!e.descricao} />
      </Campo>

      <Campo id="bairro" rotulo="Seu bairro em Juiz de Fora" ajuda="Só o bairro. Não precisa do endereço completo." erro={e.bairro}>
        <input id="bairro" autoComplete="address-level3" maxLength={80} value={f.bairro} onChange={muda("bairro")} aria-invalid={!!e.bairro} />
      </Campo>

      <Grupo rotulo="Para quando?" erro={e.quando}>
        <div className="opcoes">
          {quandoOpcoes.map((q) => (
            <label key={q.id} className="opcao">
              <input type="radio" name="quando" value={q.id} checked={f.quando === q.id} onChange={muda("quando")} />
              <span>{q.nome}</span>
            </label>
          ))}
        </div>
      </Grupo>

      <Campo id="nome" rotulo="Seu nome" erro={e.nome}>
        <input id="nome" autoComplete="name" maxLength={80} value={f.nome} onChange={muda("nome")} aria-invalid={!!e.nome} />
      </Campo>

      <Campo id="whatsapp" rotulo="Seu WhatsApp com DDD" ajuda="É por ele que vamos falar com você." erro={e.whatsapp}>
        <input id="whatsapp" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(32) 99999-9999" value={f.whatsapp} onChange={muda("whatsapp")} aria-invalid={!!e.whatsapp} />
      </Campo>

      <div className={`campo${e.consentimento ? " campo-erro" : ""}`}>
        <label className="opcao opcao-termo">
          <input type="checkbox" checked={consentimento} onChange={(ev) => setConsentimento(ev.target.checked)} />
          <span>
            Concordo que a Facilita JF use estes dados para atender o meu pedido e os compartilhe só com o profissional
            indicado, conforme a <Link href="/privacidade" target="_blank">Política de Privacidade</Link>.
          </span>
        </label>
        {e.consentimento && <p className="erro">{e.consentimento}</p>}
      </div>

      {estado.tipo === "falha" && <p className="aviso aviso-falha" role="alert">{estado.mensagem}</p>}

      <button type="submit" className="botao botao-grande" disabled={estado.tipo === "enviando"}>
        {estado.tipo === "enviando" ? "Enviando..." : "Enviar pedido"}
      </button>
    </form>
  );
}
