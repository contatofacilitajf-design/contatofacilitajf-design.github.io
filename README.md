# Site da Facilita JF (versão 1)

Site institucional + formulários reais de **pedido de serviço** e **cadastro de profissionais**,
gravando num banco de dados Supabase. Feito em Next.js. Custo: R$ 0 nos planos gratuitos.

## O que tem
- Início: busca rápida por serviço, como funciona, serviços, chamada para profissionais, dúvidas.
- `/pedir`: pedido de serviço (serviço, descrição, bairro, prazo, nome, WhatsApp, consentimento LGPD).
- `/seja-prestador`: cadastro de profissional (serviços, experiência, bairro de saída, bairros atendidos, dias, horários, 18+, consentimento).
- `/privacidade` e `/termos`.
- Proteções: chave do banco só no servidor; banco sem acesso público (RLS); campo anti-robô; validação de WhatsApp.
- Endereço de prestador nunca aparece: só o bairro, e só para uso interno.
- Sem número de WhatsApp configurado, os botões de WhatsApp simplesmente não aparecem.

## Versão atual: site estático + formulários por e-mail (custo zero)
- Hospedagem: GitHub Pages (grátis, repositório público `<usuario>.github.io`).
- Formulários: enviados pelo FormSubmit (grátis, sem conta) para comercial@facilitajf.com.br (antes: contatofacilitajf@gmail.com).
  No primeiro envio chega um e-mail "Activate Form": é preciso clicar em ativar uma vez.
- Contato: Direct do Instagram (ig.me/m/facilitajf) e e-mail. WhatsApp aparece quando houver número (`NEXT_PUBLIC_WHATSAPP` no build).
- Publicar: `npm run build` gera a pasta `out/`; o conteúdo de `out/` (mais um arquivo vazio `.nojekyll`) vai para a branch principal do repositório.
- O banco Supabase (`supabase/schema.sql`) fica para uma próxima etapa.

## (Futuro) Versão com banco de dados Supabase

### 1. GitHub (guarda o código)
1. Crie uma conta grátis em https://github.com/signup
2. Conecte o GitHub ao Claude em https://claude.ai/connect-github e avise no chat: o Claude cria o repositório e envia o código.

### 2. Supabase (banco de dados)
1. Crie uma conta grátis em https://supabase.com (pode entrar com o GitHub).
2. **New project** → nome `facilita-jf`, crie uma senha forte (guarde), região **South America (São Paulo)**, plano Free.
3. Menu **SQL Editor** → **New query** → cole todo o arquivo `supabase/schema.sql` → **Run**.
4. Menu **Project Settings → API Keys** (ou "Data API"): copie a **Project URL** e a **secret key** (`sb_secret_...`, ou a antiga `service_role`).
   A secret key é como uma senha: não mande em print nem poste em lugar nenhum. Ela vai só no passo 3.

Observação: no plano grátis, o Supabase pausa o projeto depois de 7 dias sem nenhum uso. É só entrar no painel e clicar em "Restore". Com o site recebendo pedidos, isso não acontece.

### 3. Netlify (hospedagem grátis, permite uso comercial)
1. Crie uma conta em https://app.netlify.com/signup entrando com o GitHub.
2. **Add new site → Import an existing project → GitHub** → escolha o repositório do site.
3. Antes de publicar, em **Environment variables**, adicione:
   - `SUPABASE_URL` = a Project URL
   - `SUPABASE_SECRET_KEY` = a secret key
   - `NEXT_PUBLIC_WHATSAPP` = vazio por enquanto (depois: 55 + DDD + número, só dígitos)
   - `NEXT_PUBLIC_SITE_URL` = o endereço que o Netlify der (ex.: https://facilitajf.netlify.app)
4. **Deploy**. Em 2 a 3 minutos o site está no ar. Mude o nome do site em *Site configuration → Change site name* para `facilitajf`.

> Por que não a Vercel? O plano grátis dela (Hobby) é só para uso pessoal e não comercial.

### 4. Ver os pedidos e cadastros
Supabase → **Table Editor** → tabelas `pedidos` e `prestadores`. A coluna `status` serve para acompanhar
(`novo`, `em_contato`, `indicado`, `concluido`...) e `observacoes` para anotações.

### Depois
- **WhatsApp**: quando tiver o número, preencha `NEXT_PUBLIC_WHATSAPP` no Netlify e clique em *Deploys → Trigger deploy*.
- **Domínio** facilitajf.com.br (Registro.br, cerca de R$ 40/ano): registre e aponte para o Netlify (*Domain management*).
- **Política de privacidade**: quando tiver CNPJ, inclua na seção 1. Revisão por advogado é recomendada.

## Para quem for programar
```
npm install
cp .env.example .env.local   # preencha
npm run dev                  # http://localhost:3000
```
Estrutura: `app/` (páginas e API em `app/api/*`), `components/`, `lib/` (configuração, serviços, validação, banco), `supabase/schema.sql`.
Lista de serviços: `lib/servicos.ts`. Contatos: `lib/config.ts`.
