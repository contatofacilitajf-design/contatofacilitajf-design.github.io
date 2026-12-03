import Link from "next/link";

export default function NaoEncontrada() {
  return (
    <section className="secao">
      <div className="container estreito">
        <h1 className="titulo-pagina">Página não encontrada</h1>
        <p className="intro-pagina">O endereço pode ter mudado.</p>
        <Link href="/" className="botao">Ir para o início</Link>
      </div>
    </section>
  );
}
