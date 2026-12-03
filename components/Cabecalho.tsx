import Link from "next/link";
import { base } from "@/lib/config";

export function Cabecalho() {
  return (
    <header className="cabecalho">
      <div className="container cabecalho-in">
        <Link href="/" className="marca" aria-label="Facilita JF, página inicial">
          <img src={`${base}/logo.svg`} alt="Facilita JF" width={132} height={40} />
        </Link>
        <nav className="menu" aria-label="Principal">
          <Link href="/#como-funciona">Como funciona</Link>
          <Link href="/#servicos">Serviços</Link>
          <Link href="/seja-prestador" className="menu-prestador">Sou profissional</Link>
          <Link href="/pedir" className="botao botao-pequeno">Pedir<span className="so-pc"> serviço</span></Link>
        </nav>
      </div>
    </header>
  );
}
