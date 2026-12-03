import { idsServicos } from "./servicos";

export type Erros = Record<string, string>;

export const soDigitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");

export function texto(v: unknown, max: number): string {
  return String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function textoLongo(v: unknown, max: number): string {
  return String(v ?? "").trim().slice(0, max);
}

// Celular/fixo brasileiro: DDD + número (10 ou 11 dígitos). Aceita com 55 na frente.
export function normalizarTelefone(v: unknown): string | null {
  let d = soDigitos(v);
  if (d.length >= 12 && d.startsWith("55")) d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return null;
  if (d.length === 11 && d[2] !== "9") return null;
  return d;
}

export function emailValido(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
}

export const quandoOpcoes = [
  { id: "urgente", nome: "O quanto antes (urgente)" },
  { id: "semana", nome: "Nesta semana" },
  { id: "flexivel", nome: "Tenho flexibilidade de data" },
];

export const turnos = [
  { id: "manha", nome: "Manhã" },
  { id: "tarde", nome: "Tarde" },
  { id: "noite", nome: "Noite" },
];

export const dias = [
  { id: "seg", nome: "Seg" },
  { id: "ter", nome: "Ter" },
  { id: "qua", nome: "Qua" },
  { id: "qui", nome: "Qui" },
  { id: "sex", nome: "Sex" },
  { id: "sab", nome: "Sáb" },
  { id: "dom", nome: "Dom" },
];

export const experienciaOpcoes = [
  { id: "menos1", nome: "Menos de 1 ano" },
  { id: "1a3", nome: "De 1 a 3 anos" },
  { id: "3a10", nome: "De 3 a 10 anos" },
  { id: "mais10", nome: "Mais de 10 anos" },
];

export const filtrar = (lista: unknown, permitidos: string[]) =>
  Array.isArray(lista) ? [...new Set(lista.map(String))].filter((x) => permitidos.includes(x)) : [];

export function validarPedido(b: Record<string, unknown>) {
  const erros: Erros = {};
  const servico = String(b.servico ?? "");
  const dados = {
    servico,
    descricao: textoLongo(b.descricao, 1000),
    bairro: texto(b.bairro, 80),
    quando: String(b.quando ?? ""),
    nome: texto(b.nome, 80),
    whatsapp: normalizarTelefone(b.whatsapp),
  };
  if (!idsServicos.includes(servico)) erros.servico = "Escolha o tipo de serviço.";
  if (dados.descricao.length < 10) erros.descricao = "Conte um pouco mais sobre o serviço (pelo menos 10 letras).";
  if (dados.bairro.length < 2) erros.bairro = "Informe o seu bairro.";
  if (!quandoOpcoes.some((q) => q.id === dados.quando)) erros.quando = "Diga para quando você precisa.";
  if (dados.nome.length < 2) erros.nome = "Informe o seu nome.";
  if (!dados.whatsapp) erros.whatsapp = "Informe um WhatsApp com DDD, por exemplo (32) 99999-9999.";
  if (b.consentimento !== true) erros.consentimento = "É preciso concordar para enviar o pedido.";
  return { dados, erros };
}

export function validarPrestador(b: Record<string, unknown>) {
  const erros: Erros = {};
  const email = texto(b.email, 120).toLowerCase();
  const dados = {
    nome: texto(b.nome, 80),
    whatsapp: normalizarTelefone(b.whatsapp),
    email: email || null,
    servicos: filtrar(b.servicos, idsServicos),
    outro_servico: texto(b.outro_servico, 120) || null,
    bairro_base: texto(b.bairro_base, 80),
    cidade_toda: b.cidade_toda === true,
    bairros_atendidos: texto(b.bairros_atendidos, 400) || null,
    dias: filtrar(b.dias, dias.map((d) => d.id)),
    turnos: filtrar(b.turnos, turnos.map((t) => t.id)),
    experiencia: String(b.experiencia ?? ""),
    sobre: textoLongo(b.sobre, 800) || null,
    como_conheceu: texto(b.como_conheceu, 120) || null,
  };
  if (dados.nome.length < 2) erros.nome = "Informe o seu nome.";
  if (!dados.whatsapp) erros.whatsapp = "Informe um WhatsApp com DDD, por exemplo (32) 99999-9999.";
  if (email && !emailValido(email)) erros.email = "Este e-mail parece incompleto.";
  if (dados.servicos.length === 0) erros.servicos = "Marque pelo menos um serviço.";
  if (dados.servicos.includes("outro") && !dados.outro_servico) erros.outro_servico = "Diga qual é o outro serviço.";
  if (dados.bairro_base.length < 2) erros.bairro_base = "Informe o bairro de onde você sai para trabalhar.";
  if (!dados.cidade_toda && !dados.bairros_atendidos) erros.bairros_atendidos = "Diga quais bairros ou regiões você atende.";
  if (dados.dias.length === 0) erros.dias = "Marque os dias em que você trabalha.";
  if (dados.turnos.length === 0) erros.turnos = "Marque os horários em que você trabalha.";
  if (!experienciaOpcoes.some((x) => x.id === dados.experiencia)) erros.experiencia = "Escolha o seu tempo de experiência.";
  if (b.maior_idade !== true) erros.maior_idade = "O cadastro é só para maiores de 18 anos.";
  if (b.consentimento !== true) erros.consentimento = "É preciso concordar para enviar o cadastro.";
  return { dados, erros };
}
