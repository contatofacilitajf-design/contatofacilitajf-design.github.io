export const site = {
  nome: "Facilita JF",
  cidade: "Juiz de Fora",
  uf: "MG",
  email: "contatofacilitajf@gmail.com",
  instagram: "facilitajf",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  // WhatsApp da empresa, só dígitos com 55 + DDD.
  whatsapp: (process.env.NEXT_PUBLIC_WHATSAPP || "5532988062217").replace(/\D/g, ""),
  whatsappExibicao: "(32) 98806-2217",
  // Mude a data sempre que alterar a Política de Privacidade.
  versaoPrivacidade: "2026-12-02",
};

export const linkDirect = `https://ig.me/m/${site.instagram}`;

// Para onde os formulários vão. Hoje: e-mail da Facilita, pelo serviço gratuito FormSubmit.
export const destinoFormularios =
  process.env.NEXT_PUBLIC_FORM_ENDPOINT || `https://formsubmit.co/ajax/${site.email}`;

// Prefixo do endereço quando o site não fica na raiz do domínio (ex.: GitHub Pages de projeto).
export const base = process.env.NEXT_PUBLIC_BASE_PATH || "";

export function linkWhatsApp(mensagem: string): string | null {
  if (!site.whatsapp) return null;
  return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(mensagem)}`;
}
