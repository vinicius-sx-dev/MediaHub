# MediaHub

Base do MediaHub para organizar conteúdo e preparar publicações para YouTube, Instagram e TikTok.

> **Estado atual:** integrações sociais ainda não estão conectadas. O dashboard é uma entrada de produto; não exibe métricas inventadas.

## Requisitos e início local

- Node.js 24 LTS
- pnpm 10.26.1
- Docker Compose

    cp .env.example .env
    docker compose up -d
    corepack enable
    pnpm install
    pnpm db:migrate
    pnpm dev

Web: http://localhost:3000. API: http://localhost:4000. PostgreSQL 5432, Redis 6379 e MinIO 9000 (console 9001).

## Comandos

- pnpm db:generate — gerar Prisma Client
- pnpm db:migrate — gerar/aplicar migration de desenvolvimento
- pnpm db:deploy — aplicar migrations versionadas
- pnpm dev:web / pnpm dev:api — executar interfaces
- pnpm typecheck, pnpm build, pnpm test — verificação estática, build e smoke checks da API

As rotas implementadas de conta são POST /api/v1/auth/register, POST /api/v1/auth/login, POST /api/v1/auth/logout e GET /api/v1/auth/me. POST /api/v1/workspaces cria workspace. Senhas são hash Argon2id; a sessão fica em cookie HttpOnly, SameSite=Lax, com token aleatório armazenado como hash e validade de 14 dias.

## Limites atuais

Upload de mídia, filas/workers, OAuth, publicações, sincronização de métricas, IA e analytics ainda estão pendentes. RBAC e isolamento por workspace estão apenas parcialmente estabelecidos; não exponha a instância a usuários sem completar essas proteções.

A API declara as redes desconectadas e publicação ao vivo desabilitada. Fontes oficiais, requisitos e pendências estão em docs/integrations/README.md. Status, decisões e próximos passos: docs/IMPLEMENTATION_STATUS.md.
