import type { Metadata } from "next";
import { FormPrestador } from "./FormPrestador";

export const metadata: Metadata = {
  title: "Cadastro de profissionais",
  description: "Trabalha com serviços em Juiz de Fora? Cadastre-se na rede de profissionais da Facilita JF.",
};

export default function SejaPrestador() {
  return (
    <section className="secao">
      <div className="container estreito">
        <h1 className="titulo-pagina">Cadastro de profissionais</h1>
        <p className="intro-pagina">
          Você é eletricista, encanador, diarista, jardineiro, pintor, pedreiro ou faz outro serviço em Juiz de Fora?
          Preencha o cadastro. A equipe lê cada um e fala com você pelo número que você informar. Quando chegar um pedido que combina
          com o seu serviço e a sua região, a gente te avisa.
        </p>
        <div className="aviso aviso-preco">
          <h2>Quanto custa</h2>
          <p>
            Mensalidade de <strong>R$ 29,90</strong> para receber pedidos. Os <strong>100 primeiros</strong> cadastrados
            pagam só <strong>R$ 9,90 no primeiro mês</strong>. A cobrança começa quando o seu cadastro é aprovado, depois
            da nossa conversa. Preencher o formulário não tem custo.
          </p>
        </div>
        <ul className="lista-check">
          <li>Seu endereço não aparece no site. Pedimos só o bairro, para saber de onde você sai.</li>
          <li>Você escolhe os bairros, os dias e os horários em que trabalha.</li>
          <li>Pode pedir para sair do cadastro quando quiser.</li>
        </ul>
        <FormPrestador />
      </div>
    </section>
  );
}
