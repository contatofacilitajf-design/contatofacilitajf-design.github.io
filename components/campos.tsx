"use client";
import { useState } from "react";
import { destinoFormularios, site } from "@/lib/config";

export type Estado = { tipo: "parado" | "enviando" | "ok" | "falha"; mensagem?: string; erros?: Record<string, string> };

type Validador = (b: Record<string, unknown>) => { dados: Record<string, unknown>; erros: Record<string, string> };

export function useEnvio(validar: Validador, montar: (d: Record<string, unknown>) => { assunto: string; campos: Record<string, string> }) {
  const [estado, setEstado] = useState<Estado>({ tipo: "parado" });

  async function enviar(entrada: Record<string, unknown>) {
    if (entrada.site_empresa) return setEstado({ tipo: "ok" }); // robô de spam
    const { dados, erros } = validar(entrada);
    if (Object.keys(erros).length > 0) {
      setEstado({ tipo: "falha", mensagem: "Confira os campos marcados.", erros });
      return;
    }
    setEstado({ tipo: "enviando" });
    const { assunto, campos } = montar(dados);
    try {
      const r = await fetch(destinoFormularios, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          _subject: assunto,
          _template: "table",
          _captcha: "false",
          ...campos,
          "Concordou com a privacidade em": new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }),
          "Versão da política": site.versaoPrivacidade,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && String(j.success) === "true") {
        setEstado({ tipo: "ok" });
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setEstado({ tipo: "falha", mensagem: "Não conseguimos enviar agora. Tente de novo em alguns minutos ou fale com a gente pelo Direct do Instagram." });
      }
    } catch {
      setEstado({ tipo: "falha", mensagem: "Sem conexão com a internet. Confira e tente de novo." });
    }
  }
  return { estado, setEstado, enviar };
}

export function Campo({
  id, rotulo, erro, ajuda, children, opcional,
}: { id: string; rotulo: string; erro?: string; ajuda?: string; opcional?: boolean; children: React.ReactNode }) {
  return (
    <div className={`campo${erro ? " campo-erro" : ""}`}>
      <label htmlFor={id}>
        {rotulo} {opcional && <span className="opcional">(opcional)</span>}
      </label>
      {ajuda && <p className="ajuda" id={`${id}-ajuda`}>{ajuda}</p>}
      {children}
      {erro && <p className="erro" id={`${id}-erro`}>{erro}</p>}
    </div>
  );
}

export function Grupo({
  rotulo, erro, ajuda, children,
}: { rotulo: string; erro?: string; ajuda?: string; children: React.ReactNode }) {
  return (
    <fieldset className={`campo${erro ? " campo-erro" : ""}`}>
      <legend>{rotulo}</legend>
      {ajuda && <p className="ajuda">{ajuda}</p>}
      {children}
      {erro && <p className="erro">{erro}</p>}
    </fieldset>
  );
}

export function Armadilha({ valor, mudar }: { valor: string; mudar: (v: string) => void }) {
  return (
    <div className="armadilha" aria-hidden="true">
      <label htmlFor="site_empresa">Não preencha este campo</label>
      <input id="site_empresa" tabIndex={-1} autoComplete="off" value={valor} onChange={(e) => mudar(e.target.value)} />
    </div>
  );
}

export function mascaraTelefone(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function alternar(lista: string[], item: string): string[] {
  return lista.includes(item) ? lista.filter((x) => x !== item) : [...lista, item];
}
