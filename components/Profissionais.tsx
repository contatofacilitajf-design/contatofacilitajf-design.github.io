import { base } from "@/lib/config";
import { profissionais } from "@/lib/profissionais";

export function Profissionais() {
  if (profissionais.length === 0) return null;
  return (
    <section className="secao">
      <div className="container">
        <h2 className="titulo-secao">Profissionais da rede</h2>
        <p className="intro-secao">Gente de Juiz de Fora que já faz parte da Facilita JF.</p>
        <ul className="grade-pro">
          {profissionais.map((p) => (
            <li key={p.nome + p.servico} className="cartao-pro">
              {p.foto ? (
                <img src={`${base}${p.foto}`} alt={`Foto de ${p.nome}`} width={96} height={96} />
              ) : (
                <span className="pro-inicial" aria-hidden="true">{p.nome.charAt(0)}</span>
              )}
              <strong>{p.nome}</strong>
              <span>{p.servico}</span>
              <span className="pro-regiao">{p.regiao}</span>
              {p.fundador && <span className="selo-fundador">Profissional Fundador</span>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
