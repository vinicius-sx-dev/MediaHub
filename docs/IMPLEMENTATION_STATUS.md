# Estado da implementação

Atualizado em 2026-11-30. Branch feat/mediahub-mvp.

| Módulo | Situação | Evidência/pendência |
|---|---|---|
| Monorepo e infraestrutura | Base pronta | pnpm, PostgreSQL, Redis, MinIO e GitHub Actions |
| Conta e workspaces | Implementado | Sessão Argon2id/cookie, migration e smoke test no CI |
| Web | Parcialmente funcional | Dashboard, registro, login e biblioteca de mídia |
| Upload S3/MinIO | Backend e tela implementados | URL assinada, membership, limite de 500 MiB; bucket local requer criação inicial |
| Worker de mídia | Implementado inicial | BullMQ, FFprobe, assinatura de container, dimensões/duração e SHA-256 |
| Upload multipart/resumível | Pendente | PUT único até 500 MiB nesta etapa |
| Variantes/FFmpeg | Pendente | Ainda não há transcode nem crop/preview |
| RBAC/isolamento tenant | Parcial | Upload valida membership e papel; outras rotas de domínio ainda não existem |
| Publicação/OAuth social | Pendente | Políticas/aprovações e credenciais ainda não validadas |
| Analytics/IA | Pendente | Nenhuma métrica social real disponível |
| Testes de integração de mídia | Pendente | CI atual cobre auth e build; precisa MinIO/Redis e fixture de vídeo |

## Rotas implementadas

- POST /api/v1/auth/register; POST /api/v1/auth/login; POST /api/v1/auth/logout; GET /api/v1/auth/me
- POST /api/v1/workspaces
- GET /api/v1/workspaces/:workspaceId/media
- POST /api/v1/workspaces/:workspaceId/media/upload-intents
- POST /api/v1/workspaces/:workspaceId/media/:assetId/complete
- GET /health/live; GET /health/ready; GET /api/v1/status

As redes permanecem desconectadas, sem publicações ao vivo. O fluxo de upload depende de bucket privado e CORS de origem explícita. A URL assinada tem curta duração.

## Próximas etapas prioritárias

1. Verificar novo CI após alterações de mídia/web.
2. Criar testes reais para upload, arquivo inválido, tenant e worker, com Redis/MinIO.
3. Implementar upload multipart e FFmpeg com limites por worker.
4. Completar papéis/convites/MFA/recovery e autorização por recurso.
5. Avaliar documentação oficial e políticas atuais de cada plataforma antes de integrar OAuth.
6. Construir workflow de publicação, calendários, outbox, retries e reconciliação.
7. Implementar analytics, proveniência, IA com provedores configuráveis e controles de custo.

Nenhum serviço externo foi conectado e nenhuma publicação pública ocorreu.
