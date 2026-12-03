import type { Metadata } from "next";
import { site } from "@/lib/config";

export const metadata: Metadata = { title: "Política de privacidade" };

export default function Privacidade() {
  const data = site.versaoPrivacidade.split("-").reverse().join("/");
  return (
    <section className="secao">
      <article className="container estreito texto-legal">
        <h1 className="titulo-pagina">Política de privacidade</h1>
        <p className="atualizado">Versão de {data}</p>

        <p>
          Esta política explica como a Facilita JF trata os dados pessoais de quem usa este site, de acordo com a Lei
          Geral de Proteção de Dados (Lei nº 13.709/2018, a LGPD).
        </p>

        <h2>1. Quem é responsável pelos seus dados</h2>
        <p>
          A Facilita JF, serviço de indicação de profissionais que atua somente em Juiz de Fora/MG. Para qualquer
          assunto sobre os seus dados, inclusive para falar com a pessoa encarregada, escreva para{" "}
          <a href={`mailto:${site.email}`}>{site.email}</a>.
        </p>

        <h2>2. Quais dados coletamos</h2>
        <p><strong>Quem faz um pedido de serviço:</strong> nome, WhatsApp, bairro, tipo de serviço, descrição do serviço e prazo desejado.</p>
        <p>
          <strong>Profissionais que se cadastram:</strong> nome, WhatsApp, e-mail (opcional), serviços que faz, tempo de
          experiência, bairro de onde sai para trabalhar, bairros que atende, dias e horários, um texto opcional sobre o
          trabalho e como conheceu a Facilita JF.
        </p>
        <p>
          Também guardamos a data e a hora em que você concordou com esta política. Não pedimos endereço completo, CPF
          nem documentos neste site. Por favor, não escreva esse tipo de dado nos campos de texto.
        </p>

        <h2>3. Para que usamos</h2>
        <ul>
          <li>Pedido de serviço: encontrar um profissional da nossa rede e falar com você pelo WhatsApp sobre a indicação.</li>
          <li>Cadastro de profissional: avaliar o cadastro, falar com você e indicar você a clientes do seu serviço e da sua região.</li>
          <li>Responder dúvidas e reclamações e manter o registro do atendimento.</li>
        </ul>
        <p>Não vendemos dados. Não usamos os seus dados para anúncios de outras empresas.</p>

        <h2>4. Base legal</h2>
        <p>
          Tratamos os dados com base no seu consentimento (art. 7º, I, da LGPD), dado ao marcar a caixa de concordância
          antes de enviar o formulário, e para realizar os procedimentos ligados ao serviço que você pediu (art. 7º, V).
        </p>

        <h2>5. Com quem compartilhamos</h2>
        <ul>
          <li>
            <strong>Entre cliente e profissional:</strong> ao indicar um profissional, passamos ao cliente o nome e o
            WhatsApp do profissional, e ao profissional o nome, o WhatsApp, o bairro e a descrição do pedido do cliente.
            O endereço completo é combinado diretamente entre vocês.
          </li>
          <li>
            <strong>Serviços de tecnologia:</strong> o site é hospedado pelo GitHub Pages, e os formulários são entregues
            ao e-mail da Facilita JF (Gmail, do Google) pelo serviço FormSubmit. Essas empresas têm servidores fora do
            Brasil; a transferência segue o que a LGPD permite.
          </li>
          <li><strong>Autoridades:</strong> somente quando a lei obrigar.</li>
        </ul>
        <p>Nenhum endereço, telefone ou bairro de profissional é exibido publicamente neste site.</p>

        <h2>6. Por quanto tempo guardamos</h2>
        <p>
          Pedidos de serviço: até 12 meses depois do último contato sobre o pedido. Cadastro de profissional: enquanto
          você fizer parte da rede; se pedir para sair, apagamos os dados em até 30 dias, salvo o que a lei obrigar a
          guardar.
        </p>

        <h2>7. Seus direitos</h2>
        <p>
          Você pode, a qualquer momento e sem custo, pedir para: saber se temos dados seus e ter acesso a eles; corrigir
          dados errados; apagar os dados; retirar o consentimento; saber com quem compartilhamos. Basta escrever para{" "}
          <a href={`mailto:${site.email}`}>{site.email}</a>. Você também pode reclamar na Autoridade Nacional de Proteção
          de Dados (ANPD).
        </p>

        <h2>8. Segurança</h2>
        <p>
          Os dados ficam no e-mail da Facilita JF, com acesso restrito à equipe, e a conexão com o site é
          protegida (HTTPS). Nenhum sistema é 100% seguro: se acontecer um incidente que traga risco a você, avisaremos
          como a lei manda.
        </p>

        <h2>9. Cookies</h2>
        <p>
          Este site não usa cookies de publicidade nem ferramentas de rastreamento. Se isso mudar, esta política será
          atualizada antes.
        </p>

        <h2>10. Menores de idade</h2>
        <p>O cadastro de profissionais é só para maiores de 18 anos.</p>

        <h2>11. Mudanças nesta política</h2>
        <p>Quando esta política mudar, a nova versão e a data aparecerão nesta página.</p>
      </article>
    </section>
  );
}
