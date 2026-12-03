import type { Servico } from "@/lib/servicos";

// Os quatro primeiros desenhos vêm do símbolo da marca (raio, gota, brilho, folha).
const desenhos: Record<Servico["icone"], React.ReactNode> = {
  raio: <path d="M23 4 9 23h10l-3 13 15-20H21Z" />,
  gota: <path d="M20 4c6 8 11 14 11 20a11 11 0 0 1-22 0c0-6 5-12 11-20Z" />,
  brilho: (
    <>
      <path d="M18 4 21 15 32 18 21 21 18 32 15 21 4 18 15 15Z" />
      <path d="M31 24l1.6 4.4L37 30l-4.4 1.6L31 36l-1.6-4.4L25 30l4.4-1.6Z" />
    </>
  ),
  folha: <path d="M33 6C17 6 7 13 7 26c0 3 1 6 2 8 2-9 8-15 16-19-6 5-10 11-12 19 15 1 20-12 20-28Z" />,
  rolo: (
    <>
      <rect x="6" y="6" width="24" height="10" rx="2" />
      <path d="M30 10h3v10H20v5h-3v-8h13Z" />
      <rect x="16" y="25" width="5" height="11" rx="1.5" />
    </>
  ),
  tijolo: (
    <>
      <rect x="4" y="8" width="15" height="7" rx="1" />
      <rect x="21" y="8" width="15" height="7" rx="1" />
      <rect x="4" y="17" width="7" height="7" rx="1" />
      <rect x="13" y="17" width="15" height="7" rx="1" />
      <rect x="30" y="17" width="6" height="7" rx="1" />
      <rect x="4" y="26" width="15" height="7" rx="1" />
      <rect x="21" y="26" width="15" height="7" rx="1" />
    </>
  ),
  chave: (
    <path d="M27 5a8 8 0 0 0-7.6 10.4L6 28.8a3 3 0 0 0 4.2 4.2l13.4-13.4A8 8 0 0 0 34 12l-5 5-5-1-1-5 5-5a8 8 0 0 0-1-1Z" />
  ),
  mais: <path d="M17 6h6v11h11v6H23v11h-6V23H6v-6h11Z" />,
};

export function Icone({ nome, className }: { nome: Servico["icone"]; className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="currentColor" aria-hidden="true" className={className}>
      {desenhos[nome]}
    </svg>
  );
}
