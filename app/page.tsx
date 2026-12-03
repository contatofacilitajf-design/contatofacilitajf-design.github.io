import Link from "next/link";
import { Icone } from "@/components/Icone";
import { BuscaRapida } from "@/components/BuscaRapida";
import { Profissionais } from "@/components/Profissionais";
import { servicos } from "@/lib/servicos";
import { linkDirect, linkWhatsApp, site } from "@/lib/config";

const zap = linkWhatsApp("Olá! Vim pelo site da Facilita JF.");

const passos = [
  { n: "1", titulo: "Conte o que precisa", texto: "Escolha o serviço, descreva o problema e informe o seu bairro. Leva uns dois minutos." },
  { n: "2", titulo: "A gente procura", texto: "Nossa equipe busca um profissional da nossa rede que atenda o seu bairro e esse tipo de serviço." },
  { n: "3", titulo: "Você aprova o orçamento", texto: "Enviamos o orçamento do profissional. Se você aprovar, o serviço é marcado e você paga direto ao profissional quando ficar pronto." },
];

const duvidas = [
  {
    p: "Vocês atendem fora de Juiz de Fora?",
    r: "Não. A Facilita JF atende somente Juiz de Fora/MG, para conhecer bem a cidade e os profissionais daqui.",
  },
  {
    p: "Fazer o pedido tem algum custo?",
    r: "Não. Pedir é grátis e não obriga você a contratar. A Facilita JF te envia o orçamento do profissional e, se você aprovar, o pagamento é feito direto ao profissional quando o serviço ficar pronto.",
  },
  {
    p: "Como recebo a indicação?",
    r: "Pelo número de WhatsApp que você informar no pedido. Por isso, confira se o número está certo.",
  },
  {
    p: "Sou profissional. Como entro na rede?",
    r: "Preencha o cadastro de profissionais. A equipe lê cada cadastro e entra em contato. Para receber pedidos, o profissional paga R$ 9,90 no primeiro mês e R$ 29,90 nos meses seguintes. A cobrança começa quando o cadastro é aprovado.",
  },
  {
    p: "O que vocês fazem com os meus dados?",
    r: "Usamos só para atender o seu pedido ou o seu cadastro. Não vendemos dados e não mostramos endereço de ninguém no site. Os detalhes estão na Política de Privacidade.",
  },
];

export default function Inicio() {
  return (
    <>
      <section className="hero">
        <div className="container hero-in">
          <div className="hero-texto">
            <p className="selo">Somente em Juiz de Fora/MG</p>
            <h1>
              Precisa de um profissional para a sua casa? <span className="destaque">A gente facilita.</span>
            </h1>
            <p className="hero-sub">
              Eletricista, encanador, diarista, jardineiro, pintor e mais. Conte o que você precisa e a Facilita JF
              indica um profissional da cidade.
            </p>
            <BuscaRapida />
            <p className="hero-alt">
              Prefere conversar? {zap && (<><a href={zap} target="_blank" rel="noopener">Chame no WhatsApp {site.whatsappExibicao}</a> ou </>)}<a href={linkDirect} target="_blank" rel="noopener">{zap ? "no Direct do Instagram" : "Chame no Direct do Instagram"}</a>
            </p>
          </div>
          <ul className="hero-arte" aria-label="Serviços mais pedidos">
            {servicos.slice(0, 4).map((s) => (
              <li key={s.id}>
                <Link href={`/pedir?servico=${s.id}`} className={`bloco bloco-${s.cor}`}>
                  <Icone nome={s.icone} />
                  <span>{s.nome}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="como-funciona" className="secao">
        <div className="container">
          <h2 className="titulo-secao">Como funciona</h2>
          <ol className="passos">
            {passos.map((p) => (
              <li key={p.n} className="passo">
                <span className="passo-n">{p.n}</span>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="servicos" className="secao secao-clara">
        <div className="container">
          <h2 className="titulo-secao">Serviços</h2>
          <p className="intro-secao">Toque no serviço para fazer o seu pedido.</p>
          <ul className="grade-servicos">
            {servicos.map((s) => (
              <li key={s.id}>
                <Link href={`/pedir?servico=${s.id}`} className="cartao-servico">
                  <span className={`cartao-icone bloco-${s.cor}`}>
                    <Icone nome={s.icone} />
                  </span>
                  <span className="cartao-nome">{s.nome}</span>
                  <span className="cartao-exemplo">{s.exemplo}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Profissionais />

      <section className="secao">
        <div className="container faixa-prestador">
          <div>
            <span className="selo-fundador selo-claro">Vagas abertas</span>
            <h2>Seja um Profissional Fundador da Facilita JF</h2>
            <p>
              Estamos formando a primeira turma de profissionais de Juiz de Fora. Quem entra agora ganha o selo de
              Profissional Fundador e começa a receber pedidos desde o início. Primeiro mês por R$ 9,90.
            </p>
          </div>
          <Link href="/seja-prestador" className="botao botao-claro">Quero ser fundador</Link>
        </div>
      </section>

      <section id="duvidas" className="secao secao-clara">
        <div className="container estreito">
          <h2 className="titulo-secao">Dúvidas</h2>
          <div className="duvidas">
            {duvidas.map((d) => (
              <details key={d.p}>
                <summary>{d.p}</summary>
                <p>{d.r}</p>
              </details>
            ))}
          </div>
          <p className="intro-secao">
            Ainda com dúvida? Mande uma mensagem{" "}
            {zap && (<>no <a href={zap} target="_blank" rel="noopener">WhatsApp {site.whatsappExibicao}</a>, </>)}no{" "}
            <a href={linkDirect} target="_blank" rel="noopener">Direct do Instagram</a> ou escreva para{" "}
            <a href={`mailto:${site.email}`}>{site.email}</a>.
          </p>
        </div>
      </section>
    </>
  );
}
