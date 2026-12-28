---
name: run-facilitajf-site
description: Abre, roda, testa e fotografa o site e o painel da Facilita JF neste computador, sem tocar no banco real. Use para run/start/test/screenshot do site, do painel, do portal ou do formulário de pedido, ou para conferir uma mudança antes de publicar.
---

Site estático (GitHub Pages, sem build) com o painel em `painel/` e os dados no Supabase.
Quem dirige é `.claude/skills/run-facilitajf-site/driver.mjs`: sobe um servidor local, abre o Chromium
sem tela e obedece a comandos pela entrada padrão. Caminhos relativos à raiz do repositório.

**O código aponta para o banco de PRODUÇÃO, mesmo rodando local.** Não abra as páginas com outro servidor e
outro navegador para testar formulário ou botão: grava pedido de verdade, manda e-mail e pode mandar WhatsApp.
O driver responde pelo Supabase com `dados-ficticios.mjs`, só anota os envios e bloqueia o resto da internet.

## Pré-requisitos

Node 22, `npm`, `tar` e o Playwright global com Chromium (já vêm no ambiente do Claude na nuvem).
Na primeira vez o driver baixa do npm o `supabase-js`, na versão que `painel/app.html` usa, para `/tmp/facilitajf-cache`.

## Rodar (agente)

Painel, já como administradora fictícia. `telas` abre as 24 telas e diz quais falharam:

```bash
node .claude/skills/run-facilitajf-site/driver.mjs <<'EOF'
telas
painel pedidos
espera .ped
foto pedidos
painel whatsapp
clica text=Prestador Teste Um
espera text=Robô respondendo
foto conversa
simulado
EOF
```

Pedido de cliente do começo ao fim. `envios` mostra o que iria para o banco e para o e-mail:

```bash
node .claude/skills/run-facilitajf-site/driver.mjs <<'EOF'
celular
abre /pedir/
clica button:text-is("Recusar")
escolhe #servico = Eletricista
preenche #descricao = Trocar uma tomada (teste)
preenche #bairro = Centro
clica input[value=urgente]
preenche #nome = Cliente Teste
preenche #whatsapp = (32) 90000-0101
clica form input[type=checkbox]
clica button:has-text("Enviar pedido")
espera text=/recebido|recebemos/i
foto pedido-enviado
envios
erros
EOF
```

Fotos em `/tmp/facilitajf-fotos/` (muda com `FOTOS=`). Olhe a foto: `ok` só diz que a tela abriu.
Sai com código 1 se algum comando falhou.

| comando | o que faz |
|---|---|
| `abre /caminho/` | abre uma página pública |
| `painel <tela>` | entra e abre a tela: `visao`, `pedidos`, `prestadores`, `whatsapp`, `lia`... |
| `telas` | abre todas as telas do painel |
| `celular` / `computador` | recomeça em 390x844 ou 1366x900, sem login |
| `espera` / `clica` / `texto <seletor>` | seletores do Playwright |
| `preenche` / `escolhe <seletor> = <valor>` | campo de texto / lista, pelo texto da opção |
| `tecla Enter`, `js <expressão>` | teclado, avaliar na página |
| `foto [nome] [inteira]` | captura; `inteira` pega a página toda |
| `envios` | mostra e limpa o que a página tentou gravar ou enviar |
| `erros` | falha se houve erro de JavaScript desde a última vez |
| `simulado` | o que foi respondido vazio e o que foi bloqueado |

## Armadilhas

- **Dado fictício não prova o banco.** Regras de acesso, funções SQL e o robô não são testados aqui.
- **Tela nova ou consulta nova falha com `reading '...' of null`.** A função do banco não tem resposta fictícia.
  Veja o nome em `simulado` e acrescente em `rpcs` ou `tabelas` de `dados-ficticios.mjs`. O repositório é público:
  só dados inventados.
- **`envios` também lista função do banco sem resposta fictícia**, mesmo que ela só leia, porque ler e gravar usam POST.
- **O filtro `or=` e os campos `->` do Supabase são ignorados** pelo simulador, então a lista pode vir maior que a real.
- **O service worker fica desligado**: ele responderia no lugar do simulador. `sw.js` e o aviso de versão nova não são testados.
- **O aviso de cookies cobre metade da tela no celular**: `clica button:text-is("Recusar")` antes da foto.
- **Fonte do painel é a do sistema**, porque o Google Fonts é bloqueado. Quebra de linha pode variar um pouco.
- **`erros` acusa `<path> attribute d` na tela `visao`**: já existe no site (`ic("message")` em `painel/modulos/visao.js`
  pede um ícone que não existe; o nome é `msg`). Se for corrigido, apague esta linha.

## Problemas

- **`Playwright não encontrado`**: instale com o comando que aparece no próprio erro.
- **`ERRO locator.click: Timeout`**: o elemento não está nesta tela. Rode `foto` antes e confira onde está.
