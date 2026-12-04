import type { Metadata, Viewport } from "next";
import { Barlow } from "next/font/google";
import { Cabecalho } from "@/components/Cabecalho";
import { Rodape } from "@/components/Rodape";
import { BotaoWhatsApp } from "@/components/BotaoWhatsApp";
import { site } from "@/lib/config";
import "./globals.css";

const barlow = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: "Facilita JF | Profissionais de serviços em Juiz de Fora", template: "%s | Facilita JF" },
  description:
    "Precisa de eletricista, encanador, diarista, jardineiro ou pintor em Juiz de Fora? Conte o que precisa e a Facilita JF indica um profissional da cidade.",
  openGraph: {
    title: "Facilita JF",
    description: "Profissionais de serviços para casa em Juiz de Fora/MG.",
    locale: "pt_BR",
    type: "website",
  },
};

export const viewport: Viewport = { themeColor: "#1652F0" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={barlow.className}>
      <body>
        <a href="#conteudo" className="pular">Pular para o conteúdo</a>
        <Cabecalho />
        <main id="conteudo">{children}</main>
        <Rodape />
        <BotaoWhatsApp />
      </body>
    </html>
  );
}
