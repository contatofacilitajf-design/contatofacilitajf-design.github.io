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
          A Facilita JF recebe pedidos de serviços para casa em Juiz de Fora/MG e indica profissionais da sua rede. As
          condições de cada serviço (data, valor e forma de pagamento) são informadas no atendimento, antes de você
          confirmar.
        </p>

        <h2>2. Onde atendemos</h2>
        <p>Somente na cidade de Juiz de Fora/MG.</p>

        <h2>3. Pedidos de serviço</h2>
        <ul>
          <li>Enviar um pedido pelo site não tem custo e não obriga a contratar.</li>
          <li>Fazemos o possível para encontrar um profissional, mas não garantimos que sempre haverá alguém disponível para o serviço, o bairro ou o prazo pedido.</li>
          <li>Informe dados verdadeiros e um WhatsApp em que possamos falar com você.</li>
        </ul>

        <h2>4. Profissionais</h2>
        <ul>
          <li>O cadastro é para maiores de 18 anos e não garante o recebimento de pedidos.</li>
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
