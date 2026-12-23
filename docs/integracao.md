# Integração dos ramos

Conferência feita em 22/12/2026, das 17h às 17h10, comparando os ramos, a `main`, o banco e as funções publicadas.

## Regra daqui para frente
- **Ramo de integração:** `feat/lia-completa`. Trabalho novo parte dele.
- **Para a `main`** vão só os arquivos do site. `docs/`, `testes/` e `supabase/` ficam no ramo de integração.
- Antes de publicar: `git fetch`, conferir se a `main` tem commit novo, a última migração aplicada e a versão da função no Supabase. Se algo mudou, juntar primeiro.
- Tudo que for aplicado no banco ou publicado como função é guardado no mesmo dia.

## Ramos de hoje
| Ramo | Situação |
|---|---|
| `feat/lia-assistente`, `feat/lia-central-base`, `clientes-indicacoes` | Todo o conteúdo já está em `feat/lia-completa` |
| `claude/funil-prestadores-nomes` | A mudança já está na `main` (commit dd99fa3). Não juntar de novo: dá conflito com o painel dividido |
| `rastreamento-anuncios` | Já está na `main` e em `feat/lia-completa` |
| `codigo` | Código-fonte original do site, com 8 commits que não existem em outro ramo. Guardar |

Nenhum ramo foi apagado.

## O que divergiu
| Item | Onde está | O que falta |
|---|---|---|
| Aprovar um cartão envia a mensagem | Unificado no ramo (27315ce): a migração 14 fecha o caminho antigo. No ar ainda está a versão de 17h02, que não confere o limite do dia, o horário nem a conversa assumida por uma pessoa | Publicar banco e tela |
| Migrações 12 a 15 | Só no ramo. Testadas por cima do que está no ar | Rodar quando a administração liberar |
| Robô, versão 39 | No ar desde 22/12, com o código na área de arquivos do projeto (`robo/versao-39`) | Guardar cada versão nova em pasta própria |
| Migração `classificacao_contatos_whatsapp` | No banco e na área de arquivos do projeto | Trazer para `supabase/migrations` |
| Código das outras funções | (Feito em 23/12) As 30 funções publicadas têm cópia na área de arquivos do projeto, em `funcoes-supabase/`, com instruções de restauração. Não vão para este repositório, que é público | Atualizar a cópia a cada versão nova |

## Ordem para juntar
1. (Feito) Trazer a `main` (7db60ff), a migração 20261222200245 e a função `lia-enviar` para `feat/lia-completa`, com um caminho de envio só.
2. (Feito) Repetir os testes de banco, funções e telas, com a migração que está no ar aplicada antes.
3. Publicar banco e, em seguida, tela da LIA, com o envio automático desligado.
4. Fazer um envio de teste para um número da administração e conferir a entrega.
5. (Feito às 17h20) Publicar o robô 37, separado da LIA.
6. Ligar o envio automático, começando com 5 por dia.
7. (Feito) Rastreamento dos anúncios na `main`.
