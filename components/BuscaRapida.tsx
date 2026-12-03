"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { servicos } from "@/lib/servicos";

export function BuscaRapida() {
  const router = useRouter();
  const [servico, setServico] = useState("");
  const [erro, setErro] = useState(false);

  return (
    <form
      className="busca"
      onSubmit={(e) => {
        e.preventDefault();
        if (!servico) return setErro(true);
        router.push(`/pedir?servico=${servico}`);
      }}
    >
      <label htmlFor="busca-servico" className="sr">Qual serviço você precisa?</label>
      <select
        id="busca-servico"
        value={servico}
        aria-invalid={erro}
        onChange={(e) => {
          setServico(e.target.value);
          setErro(false);
        }}
      >
        <option value="">Qual serviço você precisa?</option>
        {servicos.map((s) => (
          <option key={s.id} value={s.id}>{s.nome}</option>
        ))}
      </select>
      <button type="submit" className="botao">Fazer pedido</button>
      {erro && <p className="erro busca-erro" role="alert">Escolha um serviço para continuar.</p>}
    </form>
  );
}
