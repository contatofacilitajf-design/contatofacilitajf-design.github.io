import Link from "next/link";
import { base, linkDirect, linkWhatsApp, site } from "@/lib/config";

export function Rodape() {
  const zap = linkWhatsApp("Olá! Vim pelo site da Facilita JF.");
  return (
    <footer className="rodape">
      <div className="container rodape-in">
        <div>
          <img src={`${base}/logo-escuro.svg`} alt="Facilita JF" width={165} height={50} />
          <p className="rodape-texto">
            Indicação de profissionais de serviços para casa. Atendemos somente {site.cidade}/{site.uf}.
          </p>
        </div>
        <div>
          <h2 className="rodape-titulo">Fale com a gente</h2>
          <ul className="rodape-lista">
            {zap && (
              <li>
                <a href={zap} target="_blank" rel="noopener">WhatsApp {site.whatsappExibicao}</a>
              </li>
            )}
            <li>
              <a href={linkDirect} target="_blank" rel="noopener">Direct do Instagram @{site.instagram}</a>
            </li>
            <li>
              <a href={`mailto:${site.email}`}>{site.email}</a>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="rodape-titulo">Site</h2>
          <ul className="rodape-lista">
            <li><Link href="/pedir">Pedir serviço</Link></li>
            <li><Link href="/seja-prestador">Cadastro de profissionais</Link></li>
            <li><Link href="/privacidade">Política de privacidade</Link></li>
            <li><Link href="/termos">Termos de uso</Link></li>
          </ul>
        </div>
      </div>
      <div className="container rodape-base">© {new Date().getFullYear()} {site.nome}</div>
    </footer>
  );
}
