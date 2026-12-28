// Dados INVENTADOS para abrir o painel sem tocar no banco real. Repositório público:
// nunca cole aqui nome, telefone ou pedido de pessoa de verdade.
const atras = (horas) => new Date(Date.now() - horas * 36e5).toISOString();
const dia = (n) => atras(n * 24).slice(0, 10);

const leads = [
  { id: "p-1", nome: "Prestador Teste Um", categoria: "Casa, obras e reparos", sub: "Eletricista", status: "nosite", tel: "5532900000001", bairro: "Centro", vinculo: "pagante", situacao_cadastral: "aprovado", situacao_operacional: "ativo", situacao_publicacao: "publicado" },
  { id: "p-2", nome: "Prestadora Teste Dois", categoria: "Limpeza e serviços domésticos", sub: "Faxina e diarista", status: "aprovado", tel: "5532900000002", bairro: "Benfica", vinculo: null, situacao_cadastral: "aprovado", situacao_operacional: "pendente", situacao_publicacao: "oculto" },
  { id: "p-3", nome: "Prestador Teste Três", categoria: "Casa, obras e reparos", sub: "Pintura", status: "cadastro", tel: "5532900000003", bairro: "São Pedro", vinculo: null, situacao_cadastral: "novo", situacao_operacional: "pendente", situacao_publicacao: "oculto" },
  { id: "p-4", nome: "Contato Teste Quatro", categoria: "Pets", sub: "Banho e tosa", status: "novo", tel: "5532900000004", bairro: "Centro", vinculo: null, situacao_cadastral: "novo", situacao_operacional: "pendente", situacao_publicacao: "oculto" },
].map((l, i) => ({ email: null, ficha: {}, notas: "", apagado_em: null, cortesia_ate: null, criado: atras(200 + i), atualizado: atras(5 + i), ...l }));

const pedido = (id, servico, bairro, etapa, horas, extra = {}) => ({
  id, tipo: "pedido", criado: atras(horas), assunto: "Novo pedido: " + servico, situacao: "nova", etapa, etapa_quando: atras(horas),
  prestador_id: null, lead_id: null, pela_facilita: null, avaliacao: null, resultado: null, apagado_em: null,
  dados: { "Serviço": servico, "Descrição": "Pedido inventado para teste.", Bairro: bairro, "Para quando": "O quanto antes", Nome: "Cliente Teste " + id, WhatsApp: "(32) 90000-01" + id }, ...extra,
});

export const tabelas = {
  perfis: [{ id: "00000000-0000-4000-8000-000000000001", nome: "Admin Teste", email: "admin@teste.invalid", papel: "admin", criado: atras(900) }],
  leads,
  prestador_perfil: [{ lead_id: "p-1", nome_exibicao: "Prestador Teste Um", servicos: "Eletricista", bairros: "Centro", publicado: true, fotos: [] }],
  envios: [
    pedido(11, "Eletricista", "Centro", "novo", 2),
    pedido(12, "Pintura", "Benfica", "avisado", 26),
    pedido(13, "Faxina e diarista", "São Pedro", "feito", 90, { pela_facilita: true, avaliacao: 5 }),
    { ...pedido(14, "", "", null, 8), tipo: "profissional", assunto: "Novo profissional", lead_id: "p-3", dados: { Nome: "Prestador Teste Três", "Serviços": "Pintura", WhatsApp: "(32) 90000-0003", Bairro: "São Pedro" } },
  ],
  config: [{ chave: "robo_ligado", valor: "nao" }],
};

const mensagens = [
  { id: 3, lead_id: "p-1", telefone: "5532900000001", direcao: "recebida", tipo: "text", texto: "Oi, chegou pedido novo?", situacao: "recebida", criado: atras(1) },
  { id: 2, lead_id: "p-1", telefone: "5532900000001", direcao: "enviada", tipo: "text", texto: "Olá! Aqui é a LIA, assistente virtual da Facilita JF.", situacao: "lida", criado: atras(2) },
  { id: 1, lead_id: "p-3", telefone: "5532900000003", direcao: "enviada", tipo: "template", texto: "Mensagem de teste", situacao: "entregue", criado: atras(30) },
].map((m) => ({ erro: null, texto_enviado: null, modelo: null, bruto: {}, ...m }));
tabelas.mensagens = mensagens;

export const rpcs = {
  painel_resumo: () => ({
    gerado_em: new Date().toISOString(),
    indicadores: { clientes: 3, prestadores_cadastrados: 3, prestadores_ativos: 1, prestadores_publicados: 1, prestadores_gratuitos: 0, prestadores_pagantes: 1, profissionais_fundadores: 0, cortesias_vigentes: 0, pedidos_recebidos: 3, pedidos_andamento: 1, pedidos_concluidos: 1, pedidos_sem_profissional: 1, cadastros_aguardando: 1, cobrancas_pendentes: 1, receita_recebida: 9.9, mensagens_aguardando: 1 },
    series: Array.from({ length: 7 }, (_, i) => ({ dia: dia(6 - i), pedidos: i % 3, cadastros: i % 2, msg_recebidas: i, msg_enviadas: i + 1, receita: i === 5 ? 9.9 : 0 })),
    pendencias: [{ chave: "cadastros", n: 1, texto: "cadastro aguardando análise" }],
    alertas: [], atividades: [{ tipo: "pedido", ref: "11", texto: "Pedido de Eletricista (teste)", quando: atras(2) }],
  }),
  conversas_whatsapp: () => mensagens,
  resumo_status: () => [{ status: "nosite", n: 1 }, { status: "aprovado", n: 1 }, { status: "cadastro", n: 1 }, { status: "novo", n: 1 }],
  analise_prospeccao: () => ({
    mensagens: { tentativas: 10, aceitas: 9, entregues: 8, lidas: 6, falhas: 1, respostas: 3, contatos_alcancados: 8, contatos_responderam: 3 },
    funil: { novos: 1, enviados_status: 1, responderam_status: 1, interessados: 1, cadastros: 1, quase_fechados: 0, aprovados: 1, assinantes: 0, publicados: 1 },
    taxas: { resposta: 37.5, entrega: 88.9, falha: 10 }, projecao: { por_100: 38, por_500: 188 },
    serie: Array.from({ length: 7 }, (_, i) => ({ dia: dia(6 - i), enviadas: i, entregues: i, falhas: i % 2, respostas: i % 3 })),
  }),
  valida_resumo: () => ({
    total: 4, ultima: atras(3), aprovado: 2, ressalva: 1, pendente: 0, reprovado: 1, bloqueado: 0, duplicado: 0, tel_ok: 3, tel_ruim: 1, wa_nao: 0, wa_erro: 0,
    email_formato: 0, email_mx: 0, email_ruim: 0, trava: "sim", dominios_pendentes: 0, fila: 0, causas: [{ motivo: "Telefone incompleto (teste)", n: 1 }],
    envios: { falhas: 1, total: 10, falhas7: 0, total7: 4 }, emails: { voltaram: 0, total: 0, spam: 0 }, rejeicoes: [{ codigo: 131026, n: 1, contatos: 1, n7: 0, ultima: atras(300) }],
    filtros: { todos: 4, aprovados: 2, ressalva: 1, pendentes: 0, invalidos: 1, wa_falha: 0, email_ruim: 0, duplicados: 0, bloqueados: 0 },
  }),
  valida_lista: () => ({ total: leads.length, linhas: leads.map((l) => ({ nome: l.nome, lead_id: l.id, tel: l.tel, tel_status: "VALIDO", email: null, email_status: "AUSENTE", geral: "APROVADO", motivo: "", fonte: "leads", verificado_em: atras(3) })) }),
  lia_central: () => ({ sugestoes: [], regras: [], semana: [{ nome: "Pedidos", agora: 2, antes: 1 }] }),
  lia_painel: () => ({
    ajustes: { pausada: false, chave: false, gasto_hoje: 0, limite: 1 }, tarefas: [{ id: 1, titulo: "Tarefa de teste", situacao: "aberta", prioridade: 2, dono: "voce", criado: atras(9) }],
    achados: [], aprovacoes: [], relatorios: [], conversa: [], metas: [], memoria: [], integracoes: [], rascunhos: null,
  }),
  lia_auto_painel: () => ({ ligada: false, limite: 10, total: 50, hoje: 0, fila: [], envios: [], cartoes: {}, conferir: {}, perguntas: [] }),
  aud_painel: () => ({
    execucao: { fim: atras(4), ok: 5, sem_dados: 1, erros: 0 }, ajustes: { ligada: true }, ocorrencias: [], historico: [], modulos: [], regras: [], itens: {}, mudancas: [], relatorios: [],
    setores: [{ id: "atendimento", nome: "Atendimento", aplica: true, regras: 5, verificadas: 5, abertas: 0 }, { id: "estoque", nome: "Estoque", aplica: false, regras: 0, verificadas: 0, abertas: 0 }],
  }),
  segmentos_prospeccao: () => [{ sub: "Banho e tosa", whatsapp: 1, email: 0 }],
  painel_busca: ({ q }) => leads.filter((l) => l.nome.toLowerCase().includes(String(q).toLowerCase())).map((l) => ({ tipo: "contato", id: l.id, titulo: l.nome, sub: l.sub })),
  vitrine_prestadores: () => [],
};
