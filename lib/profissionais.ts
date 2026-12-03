// Profissionais REAIS que aparecem no site. Só adicione alguém aqui com:
// 1) cadastro aprovado, 2) autorização por escrito para usar nome e foto.
// Foto: coloque o arquivo em public/profissionais/ (ex.: joao.jpg).
// Enquanto a lista estiver vazia, a seção não aparece no site.
export type Profissional = {
  nome: string;        // como a pessoa autorizou (ex.: "João S.")
  servico: string;     // ex.: "Eletricista"
  regiao: string;      // ex.: "Zona Norte" (nunca endereço)
  foto?: string;       // ex.: "/profissionais/joao.jpg"
  fundador?: boolean;  // selo de Profissional Fundador
};

export const profissionais: Profissional[] = [];
