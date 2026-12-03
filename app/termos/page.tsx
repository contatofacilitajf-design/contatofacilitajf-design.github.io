import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/lib/config";

export const metadata: Metadata = { title: "Termos de uso" };

export default function Termos() {
  const data = site.versaoPrivacidade.split("-").reverse().join("/");
  return (
    <section className="secao">
      <article className="container estreito texto-legal">
        <h1 className="titulo-pagina">Termos de uso</h1>
        <p className="atualizado">Versão de {data}</p>

        <h2>1. O que a Facilita JF faz</h2>
        <p>
          A Facilita JF recebe pedidos de serviços para casa em Juiz de Fora/MG e indica profissionais da sua rede. O
          profissional avalia o serviço e envia o orçamento à Facilita JF, que o repassa ao cliente. Se o cliente aprovar,
          o pagamento do serviço é feito diretamente ao profissional quando o serviço ficar pronto.
        </p>

        <h2>2. Onde atendemos</h2>
        <p>Somente na cidade de Juiz de Fora/MG.</p>

        <h2>3. Pedidos de serviço</h2>
        <ul>
          <li>Pedir é grátis para o cliente e não obriga a contratar.</li>
          <li>Fazemos o possível para encontrar um profissional, mas não garantimos que sempre haverá alguém disponível para o serviço, o bairro ou o prazo pedido.</li>
          <li>Informe dados verdadeiros e um WhatsApp em que possamos falar com você.</li>
        </ul>

        <h2>4. Profissionais</h2>
        <ul>
          <li>O cadastro é para maiores de 18 anos e não garante o recebimento de pedidos.</li>
          <li>Para receber pedidos, o profissional paga uma mensalidade de R$ 29,90 à Facilita JF. Os 100 primeiros profissionais cadastrados pagam R$ 9,90 no primeiro mês e R$ 29,90 nos meses seguintes. A cobrança começa quando o cadastro é aprovado.</li>
          <li>O profissional pode cancelar quando quiser, avisando a Facilita JF antes do próximo vencimento.</li>
          <li>A Facilita JF pode aprovar, pausar ou encerrar um cadastro, por exemplo em caso de reclamações.</li>
          <li>O profissional é responsável pelo serviço que presta e por cumprir as regras da sua atividade.</li>
        </ul>

        <h2>5. Respeito</h2>
        <p>Não toleramos ofensas, discriminação ou golpes. Quem agir assim sai da rede.</p>

        <h2>6. Seus dados</h2>
        <p>O uso dos seus dados segue a <Link href="/privacidade">Política de privacidade</Link>.</p>

        <h2>7. Contato</h2>
        <p>Dúvidas e reclamações: <a href={`mailto:${site.email}`}>{site.email}</a>.</p>
      </article>
    </section>
  );
}
