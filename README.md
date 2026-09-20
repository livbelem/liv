# LIV Moda Casual — E-commerce

Loja virtual da LIV Moda Casual: catálogo com grade de tamanho e cor, checkout
via Mercado Pago e painel administrativo com controle de estoque, compras e
dashboard. Construído com Next.js (App Router), Supabase e deploy na Vercel.

> Esta é a **fase 1** do projeto (loja + checkout + estoque + dashboard). O
> CRM completo (acessos ao site, carrinho abandonado, disparos de campanha)
> está planejado para a fase 2 — o modelo de dados já foi pensado para não
> travar essa evolução.

## Stack

- Next.js 16 (App Router) + TypeScript + Tailwind CSS v4
- shadcn/ui (Radix UI) para os componentes
- Supabase: Postgres, Auth e Storage
- Mercado Pago (Checkout Pro) para pagamentos
- Zustand para o carrinho, React Hook Form + Zod para formulários
- Recharts para os gráficos do dashboard

## Configuração inicial

### 1. Instalar dependências

```bash
npm install
```

### 2. Criar o projeto no Supabase

1. Crie um projeto em [supabase.com](https://supabase.com).
2. Em **Project Settings > API**, copie a `Project URL`, a `anon public key`
   e a `service_role key`.
3. Rode as migrations em `supabase/migrations/` (em ordem) pelo **SQL
   Editor** do painel Supabase, ou via CLI:

   ```bash
   npx supabase login
   npx supabase link --project-ref <seu-project-ref>
   npx supabase db push
   ```

4. Crie sua conta de administrador: cadastre-se normalmente (vamos criar uma
   tela pública de signup em breve, ou crie o usuário em **Authentication >
   Users > Add user** no painel Supabase) e depois promova o usuário a admin
   rodando no SQL Editor (troque o e-mail):

   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'seu-email@exemplo.com');
   ```

### 3. Configurar o Mercado Pago

1. Crie uma aplicação em [mercadopago.com.br/developers](https://www.mercadopago.com.br/developers/panel).
2. Copie o **Access Token** (use o de teste enquanto desenvolve) para
   `MERCADOPAGO_ACCESS_TOKEN`.
3. Em produção, configure o webhook em **Suas integrações > Webhooks**
   apontando para `https://SEU_DOMINIO/api/webhooks/mercadopago` e copie a
   **chave secreta** para `MERCADOPAGO_WEBHOOK_SECRET` (opcional, mas
   recomendado — sem ela o servidor ainda valida os pagamentos re-consultando
   a API do Mercado Pago, só não confirma a assinatura do webhook).

### 4. Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha com os valores acima:

```bash
cp .env.example .env.local
```

### 5. Rodar localmente

```bash
npm run dev
```

- Loja: [http://localhost:3000](http://localhost:3000)
- Painel admin: [http://localhost:3000/admin](http://localhost:3000/admin)

Para testar o checkout localmente, use o [ngrok](https://ngrok.com) (ou
similar) para expor `localhost:3000` publicamente e defina essa URL em
`NEXT_PUBLIC_SITE_URL` — o Mercado Pago precisa de uma URL pública para
enviar o webhook de confirmação de pagamento.

## Deploy na Vercel

1. Importe o repositório na Vercel.
2. Configure as mesmas variáveis de ambiente de `.env.example` (com
   `NEXT_PUBLIC_SITE_URL` apontando para o domínio de produção).
3. Configure o webhook do Mercado Pago para
   `https://SEU_DOMINIO/api/webhooks/mercadopago`.

## Estrutura do projeto

```
app/(store)/          Loja pública (home, produtos, carrinho, checkout)
app/admin/             Painel administrativo (protegido por login + role admin)
app/api/webhooks/      Webhook do Mercado Pago
components/store/       Componentes da loja
components/admin/       Componentes do painel
components/ui/          Componentes shadcn/ui (base)
lib/data/                Consultas ao Supabase (server-side)
lib/supabase/            Clients Supabase (browser, server, admin, middleware)
lib/validations/         Schemas Zod (checkout, produtos, estoque)
store/cart.ts             Carrinho (Zustand + localStorage)
supabase/migrations/      Schema SQL, RLS e funções de estoque/pedidos
```

## Identidade visual

Paleta e tipografia extraídas de `Identidade visual/IDENTIDADE DE MARAC -
LIV MODA CASUAL..pdf` e aplicadas em `app/globals.css`. A fonte do logotipo
(`Century751 BT`) é comercial e não está disponível publicamente — o projeto
usa **Fraunces** como substituta nos títulos. Para usar a fonte oficial,
adicione os arquivos da fonte e troque a declaração em `app/layout.tsx`.
