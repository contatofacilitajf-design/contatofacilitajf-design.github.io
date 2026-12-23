/* Lista única de serviços da Facilita JF (segmento -> serviços).
   Usada no cadastro do prestador, no pedido do cliente e no painel.
   "cat" é a categoria antiga do site (mantida para compatibilidade). */
window.FJ_SERVICOS = [
 { seg: "Casa, obras e reparos", cat: "eletricista", itens: ["Montagem de móveis", "Instalação de TV e suportes", "Eletricista", "Encanador", "Pedreiro e reformas", "Pintura", "Gesso e drywall", "Azulejo e revestimento", "Marcenaria e móveis sob medida", "Serralheria", "Vidraçaria e box", "Telhados e calhas", "Impermeabilização", "Ar-condicionado", "Pequenos reparos (marido de aluguel)", "Chaveiro", "Jardinagem e poda"] },
 { seg: "Limpeza e serviços domésticos", cat: "encanador", itens: ["Faxina e diarista", "Limpeza pós-obra", "Limpeza de estofados e tapetes", "Limpeza de caixa d'água", "Limpeza de vidros e fachadas", "Dedetização", "Passadeira", "Cozinheira", "Babá", "Cuidador(a) de idosos"] },
 { seg: "Fretes, mudanças e entregas", cat: "montador", itens: ["Frete e carreto", "Mudança residencial", "Mudança comercial", "Motoboy e entregas rápidas", "Transporte de passageiros", "Motorista particular", "Transporte escolar", "Guarda-móveis"] },
 { seg: "Beleza e estética", cat: "diarista", itens: ["Cabeleireiro(a)", "Manicure e pedicure", "Escova e progressiva", "Coloração e mechas", "Barbeiro", "Design de sobrancelhas", "Cílios", "Maquiagem", "Depilação", "Estética facial", "Massagem", "Beleza em domicílio"] },
 { seg: "Consertos", cat: "eletricista", itens: ["Conserto de eletrodomésticos", "Conserto de celulares", "Conserto de computadores e notebooks", "Conserto de TV e eletrônicos", "Conserto de bicicletas", "Conserto de relógios e joias", "Conserto de calçados"] },
 { seg: "Automotivo", cat: "montador", itens: ["Mecânica", "Elétrica automotiva", "Funilaria e pintura", "Lavagem e higienização de veículos", "Borracharia", "Alinhamento e balanceamento", "Mecânica de motos", "Som e acessórios automotivos"] },
 { seg: "Costura e lavanderia", cat: "encanador", itens: ["Ajustes e consertos de roupa", "Costura sob medida", "Lavanderia", "Lavagem de edredom e cortinas"] },
 { seg: "Festas, eventos e buffet", cat: "pintor", itens: ["Buffet e salgados", "Bolos e doces", "Marmitas e comida caseira", "Decoração de festas", "Som e iluminação", "DJ", "Garçom", "Aluguel de mesas e cadeiras", "Organização de eventos"] },
 { seg: "Saúde, bem-estar e cuidados", cat: "jardineiro", itens: ["Personal trainer", "Fisioterapia", "Nutrição", "Psicologia", "Fonoaudiologia", "Enfermagem e cuidados em casa"] },
 { seg: "Aulas e cursos", cat: "jardineiro", itens: ["Reforço escolar", "Aulas de idiomas", "Aulas de música", "Aulas de informática", "Aulas de artes", "Aulas de esportes", "Preparatório para concursos"] },
 { seg: "Pets", cat: "jardineiro", itens: ["Banho e tosa", "Veterinário", "Hospedagem de pets", "Passeador de cães", "Adestramento"] },
 { seg: "Tecnologia", cat: "pintor", itens: ["Suporte técnico em informática", "Criação de sites", "Sistemas", "Redes e Wi-Fi"] },
 { seg: "Fotografia e vídeo", cat: "pintor", itens: ["Fotografia de eventos", "Ensaios fotográficos", "Filmagem", "Fotos com drone"] },
 { seg: "Gráfica, design e publicidade", cat: "pintor", itens: ["Design gráfico", "Impressão e gráfica", "Publicidade e redes sociais", "Design de interiores"] },
 { seg: "Segurança", cat: "eletricista", itens: ["Câmeras e alarmes", "Cerca elétrica", "Portão eletrônico", "Interfone"] },
 { seg: "Serviços profissionais", cat: "pintor", itens: ["Contabilidade", "Advocacia", "Arquitetura", "Engenharia", "Despachante e documentos"] },
 { seg: "Outros serviços pessoais", cat: "jardineiro", itens: ["Tatuagem e piercing", "Recreação infantil"] },
 { seg: "Outros", cat: "outro", itens: ["Outro serviço"] }
];
window.FJ_SEG_DE = function (item) { var g = (window.FJ_SERVICOS || []).find(function (g) { return g.itens.indexOf(item) >= 0; }); return g ? g.seg : ""; };
/* nomes antigos (lista anterior do cadastro) -> nome novo */
window.FJ_ALIAS = { "Montador de móveis": "Montagem de móveis", "Marido de aluguel": "Pequenos reparos (marido de aluguel)", "Técnico de ar-condicionado": "Ar-condicionado", "Técnico de geladeira": "Conserto de eletrodomésticos", "Técnico de máquina de lavar": "Conserto de eletrodomésticos", "Instalação de câmeras e alarmes": "Câmeras e alarmes", "Jardineiro": "Jardinagem e poda", "Técnico de informática": "Suporte técnico em informática", "Conserto de celular": "Conserto de celulares", "Pedreiro": "Pedreiro e reformas", "Pintor": "Pintura", "Gesseiro e drywall": "Gesso e drywall", "Serralheiro": "Serralheria", "Marceneiro": "Marcenaria e móveis sob medida", "Carpinteiro": "Marcenaria e móveis sob medida", "Azulejista e porcelanato": "Azulejo e revestimento", "Instalador de pisos": "Azulejo e revestimento", "Telhadista": "Telhados e calhas", "Calheiro": "Telhados e calhas", "Vidraceiro": "Vidraçaria e box", "Diarista": "Faxina e diarista", "Faxina pós-obra": "Limpeza pós-obra", "Lavagem de sofá e estofados": "Limpeza de estofados e tapetes", "Lavagem de tapetes e cortinas": "Limpeza de estofados e tapetes", "Maquiador(a)": "Maquiagem", "Extensão de cílios": "Cílios", "Esteticista": "Estética facial", "Massagista": "Massagem", "Técnico(a) de enfermagem": "Enfermagem e cuidados em casa", "Fisioterapeuta": "Fisioterapia", "Nutricionista": "Nutrição", "Psicólogo(a)": "Psicologia", "Passeador de cães e pet sitter": "Passeador de cães", "Adestrador": "Adestramento", "Carreto e frete": "Frete e carreto", "Mudança": "Mudança residencial", "Motoboy e entregas": "Motoboy e entregas rápidas", "Mecânico": "Mecânica", "Eletricista de autos": "Elétrica automotiva", "Lava-jato e estética automotiva": "Lavagem e higienização de veículos", "Borracheiro": "Borracharia", "Gráfica e impressos": "Impressão e gráfica", "Designer gráfico": "Design gráfico", "Fotógrafo": "Fotografia de eventos", "Social media": "Publicidade e redes sociais", "Professor(a) particular": "Reforço escolar", "Buffet e salgadeira": "Buffet e salgados", "Confeiteiro(a) e bolos": "Bolos e doces", "DJ e som": "DJ", "Garçom e copeira": "Garçom", "Costureira": "Ajustes e consertos de roupa", "Sapateiro": "Conserto de calçados" };
/* lista de serviços de um texto livre ("A, B · C") já com os nomes novos */
window.FJ_LISTA = function (txt) { var A = window.FJ_ALIAS || {}; return String(txt || "").split(/\s*[,·;\n]\s*/).map(function (s) { s = s.trim(); return A[s] || s; }).filter(Boolean).filter(function (s, i, a) { return a.indexOf(s) === i; }); };
/* botões da página inicial (/pedir/?servico=código) -> grupos que o formulário de pedido mostra primeiro */
window.FJ_BOTOES = {
 eletricista: { nome: "Casa e reparos", segs: ["Casa, obras e reparos", "Consertos", "Segurança"] },
 encanador: { nome: "Limpeza", segs: ["Limpeza e serviços domésticos", "Costura e lavanderia"] },
 diarista: { nome: "Beleza e estética", segs: ["Beleza e estética"] },
 jardineiro: { nome: "Saúde e bem-estar", segs: ["Saúde, bem-estar e cuidados", "Pets"], mais: { seg: "Cuidados", itens: ["Cuidador(a) de idosos"] } },
 pintor: { nome: "Gráfica e design", segs: ["Gráfica, design e publicidade", "Fotografia e vídeo", "Tecnologia"] },
 pedreiro: { nome: "Obras e reformas", segs: ["Casa, obras e reparos"] },
 montador: { nome: "Fretes e veículos", segs: ["Fretes, mudanças e entregas", "Automotivo"], mais: { seg: "Montagem", itens: ["Montagem de móveis"] } },
 outro: { nome: "Outro serviço", segs: ["Aulas e cursos", "Festas, eventos e buffet", "Serviços profissionais", "Outros serviços pessoais", "Outros"] }
};
window.FJ_GRUPO_BOTAO = function (codigo) {
 var b = Object.prototype.hasOwnProperty.call(window.FJ_BOTOES, codigo) ? window.FJ_BOTOES[codigo] : null; if (!b) return null;
 var grupos = b.segs.map(function (n) { return window.FJ_SERVICOS.find(function (g) { return g.seg === n; }); }).filter(Boolean);
 return { nome: b.nome, grupos: b.mais ? grupos.concat(b.mais) : grupos };
};
