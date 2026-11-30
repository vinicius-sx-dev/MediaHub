# ADR-0001: Base modular para o MediaHub

- Estado: aceito para a fundação
- Data: 2026-11-30

## Contexto

O repositório estava vazio. A especificação pede web, API, banco, workers, filas e integrações que podem evoluir sem introduzir microsserviços prematuramente.

## Decisão

Começar com workspace pnpm e módulos separados para web (Next.js), API (Fastify), banco (Prisma) e worker de mídia. PostgreSQL é a fonte de verdade; Redis/BullMQ serve para tarefas assíncronas; storage usa API S3 compatível. Upload envia diretamente ao bucket por URL assinada e metadados são persistidos no PostgreSQL.

Modo demo e modo live são explícitos. Conexões sociais permanecem desligadas até validar permissões, políticas e credenciais. O sistema nunca apresenta fixture como dado real.

## Consequências

- API mantém operações curtas; inspeção de vídeo é job assíncrono.
- Isolamento por workspace começa no modelo e é verificado nas rotas que já existem; precisa ser aplicado em cada módulo futuro.
- Infra local inicia PostgreSQL, Redis e MinIO. Credenciais Compose são apenas de desenvolvimento.
- A capacidade completa (workers de publicação/analytics, políticas por fonte, outbox e OAuth) ainda depende de implementação e não pode ser inferida desta decisão.
