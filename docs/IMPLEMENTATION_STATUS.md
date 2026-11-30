# Estado da implementação

Branch feat/mediahub-mvp. Atualizado em 2026-11-30.

| Módulo | Situação | Evidência/pendência |
|---|---|---|
| Workspace, API e interface | Inicial | Monorepo, dashboard sem métricas fictícias |
| Conta e workspaces | Implementado | Sessão Argon2id/cookie HttpOnly, fluxo de registro, login e logout; CI smoke |
| PostgreSQL | Implementado | Schema e migration inicial; aplicada no CI |
| Upload de vídeo | Implementado no backend | URL PUT assinada, validação de membership, tamanho e MIME declarado, MinIO/S3 |
| Inspeção | Worker inicial | BullMQ e FFprobe; verificar limites, fixtures e container real em CI |
| Upload retomável e variantes | Pendente | Multipart/S3 multipart e FFmpeg |
| Publicação social | Pendente | OAuth, revisão de permissões e aprovação oficial; publicação desabilitada |
| Analytics e IA | Pendente | Nenhuma métrica real nem provedor ligado |
| RBAC completo | Pendente | Isolamento em rotas de domínio e papéis completos |

## Rotas de mídia

GET /api/v1/workspaces/:workspaceId/media; POST /api/v1/workspaces/:workspaceId/media/upload-intents; POST /api/v1/workspaces/:workspaceId/media/:assetId/complete. Upload limitado a 500 MiB. Worker verifica assinatura, container e metadados com FFprobe. O front-end ainda não oferece o fluxo completo de cadastro, seleção de workspace e upload.

## CI

Execução anterior: migration PostgreSQL, typecheck, build e smoke auth aprovados após correção do erro TS. O commit com upload precisa de nova execução. Nenhum teste de processamento de arquivo está declarado como aprovado.

## Riscos/pendências prioritários

1. Confirmar upload/worker e armazenamento privado no CI/Compose.
2. Gerar variantes por FFmpeg com recurso de worker limitado.
3. Construir telas de auth, biblioteca e agendamento.
4. Aplicar RBAC multi-tenant a cada rota.
5. Validar separadamente política e capacidade de YouTube, Instagram e TikTok antes de conectar.
6. Implementar filas de publicação, reconciliação e coleta de analytics respeitando limites por origem.
