# MediaHub

Base inicial do MediaHub: central para organizar conteúdo e preparar publicações para YouTube, Instagram e TikTok.

> **Estado atual:** demonstração local. Nenhuma rede está conectada, nenhuma publicação real é enviada e métricas reais não estão disponíveis.

## Requisitos

- Node.js 24 LTS (versão indicada em .nvmrc)
- pnpm 10.26.1
- Docker Compose

## Executar localmente

    cp .env.example .env
    docker compose up -d
    corepack enable
    pnpm install
    pnpm dev

Abra http://localhost:3000. A API fica em http://localhost:4000; consulte /health/live, /health/ready e /api/v1/status.

Serviços locais: PostgreSQL (5432), Redis (6379) e MinIO (9000; console em 9001). Credenciais do Compose servem apenas para desenvolvimento.

## Comandos

- pnpm dev:web — interface Next.js
- pnpm dev:api — API Fastify
- pnpm db:generate — gerar Prisma Client
- pnpm db:migrate — aplicar migrations em desenvolvimento
- pnpm typecheck — verificar os pacotes
- pnpm build — compilar os pacotes

O schema inicial está em packages/database/prisma/schema.prisma. O banco ainda não é consumido pelas rotas; readiness informa explicitamente que as dependências da aplicação não foram conectadas.

## Segurança e escopo

MEDIAHUB_MODE=demo e LIVE_PUBLISHING_ENABLED=false são os padrões. O modo demo não representa integração com plataformas. O endpoint /api/v1/status indica as contas como desconectadas e não oferece operação de publicação.

Incluídos: monorepo pnpm, interface inicial responsiva, API com headers de segurança, CORS restrito à origem configurada, limite de requisições, serviços locais e schema inicial multi-workspace.

Ainda não implementados: autenticação, upload, filas/workers, OAuth, publicações, sincronização de métricas, IA e analytics. Consulte docs/IMPLEMENTATION_STATUS.md antes de tratar esta base como MVP funcional.

## Documentação

- Estado da implementação: docs/IMPLEMENTATION_STATUS.md
- Validação das integrações: docs/integrations/README.md
