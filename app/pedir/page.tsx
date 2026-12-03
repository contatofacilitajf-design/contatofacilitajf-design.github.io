import type { Metadata } from "next";
import { FormPedido } from "./FormPedido";

export const metadata: Metadata = {
  title: "Pedir serviço",
  description: "Conte o serviço que você precisa em Juiz de Fora e receba a indicação de um profissional pelo WhatsApp.",
};

export default function Pedir() {
  return (
    <section className="secao">
      <div className="container estreito">
        <h1 className="titulo-pagina">Pedir um serviço</h1>
        <p className="intro-pagina">
          Preencha abaixo. A equipe da Facilita JF procura um profissional que atenda o seu bairro e fala com você pelo
          número que você informar. Atendemos somente Juiz de Fora/MG.
        </p>
        <FormPedido />
      </div>
    </section>
  );
}
