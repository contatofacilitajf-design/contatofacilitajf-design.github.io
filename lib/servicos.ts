export type Servico = {
  id: string;
  nome: string;
  exemplo: string;
  cor: "azul" | "verde" | "amarelo" | "vermelho" | "laranja";
  icone: "raio" | "gota" | "brilho" | "folha" | "rolo" | "tijolo" | "chave" | "mais";
};

export const servicos: Servico[] = [
  { id: "eletricista", nome: "Eletricista", exemplo: "Tomada, chuveiro, disjuntor, iluminação", cor: "azul", icone: "raio" },
  { id: "encanador", nome: "Encanador", exemplo: "Vazamento, entupimento, torneira, caixa d'água", cor: "vermelho", icone: "gota" },
  { id: "diarista", nome: "Diarista", exemplo: "Limpeza de casa, pós-obra, passar roupa", cor: "amarelo", icone: "brilho" },
  { id: "jardineiro", nome: "Jardineiro", exemplo: "Poda, corte de grama, limpeza de quintal", cor: "verde", icone: "folha" },
  { id: "pintor", nome: "Pintor", exemplo: "Paredes, portões, textura, retoques", cor: "laranja", icone: "rolo" },
  { id: "pedreiro", nome: "Pedreiro", exemplo: "Reforma, reboco, piso, pequenos reparos", cor: "azul", icone: "tijolo" },
  { id: "montador", nome: "Montador de móveis", exemplo: "Guarda-roupa, cozinha, prateleiras", cor: "verde", icone: "chave" },
  { id: "outro", nome: "Outro serviço", exemplo: "Conte o que você precisa", cor: "vermelho", icone: "mais" },
];

export const idsServicos = servicos.map((s) => s.id);
export const nomeServico = (id: string) => servicos.find((s) => s.id === id)?.nome ?? id;
