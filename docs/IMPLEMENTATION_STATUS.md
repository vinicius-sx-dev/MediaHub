# Estado da implementação

Atualizado em 2026-11-30. Branch: feat/mediahub-mvp.

## Funcionalidades verificadas

| Módulo | Situação | Evidência/pendência |
|---|---|---|
| Monorepo | Implementado | Next.js, Fastify, Prisma, worker e Compose |
| Conta e sessão | Implementado e verificado | Argon2id; cookie HttpOnly/SameSite; sessão persistida como hash |
| Workspaces | Parcialmente implementado | membership Owner; papéis completos e convites pendentes |
| Interface web | Implementada parcialmente | Dashboard, registro, login e biblioteca de mídia |
| Upload para storage | Implementado no backend e conectado à tela | URL PUT assinada, valida membership, tipo/extensão e limite de 500 MiB |
| Inspeção de mídia | Worker implementado | BullMQ, FFprobe, assinatura/container, dimensão, duração e SHA-256 |
| CI | Passou no commit c9457d1 | Run 46476544062: migration PostgreSQL, instalação congelada, typecheck, build, start API e smoke tests |
| Lockfile | Implementado | pnpm-lock.yaml gerado e CI usa instalação com --frozen-lockfile |

## Rotas

- POST /api/v1/auth/register; POST /api/v1/auth/login; POST /api/v1/auth/logout; GET /api/v1/auth/me
- POST /api/v1/workspaces
- GET /api/v1/workspaces/:workspaceId/media
- POST /api/v1/workspaces/:workspaceId/media/upload-intents
- POST /api/v1/workspaces/:workspaceId/media/:assetId/complete
- GET /health/live; GET /health/ready; GET /api/v1/status

Upload ainda requer a criação inicial do bucket privado mediahub pelo console MinIO local. O app envia o original; o worker não gera variantes nem transcodifica. Upload multipart/resumível não está incluído.

## Decisões técnicas

- Monólito modular em pnpm; workers independentes para trabalho de mídia. PostgreSQL mantém estado de negócio; Redis/BullMQ executa jobs.
- Modo demo está separado de live. Nenhum dado sintético é apresentado como métrica real, nenhum adaptador social está conectado e LIVE_PUBLISHING_ENABLED começa false.
- Upload direto ao bucket via URL assinada curta. Arquivo original é imutável; inspeção ocorre em processo separado.
- Token de sessão aleatório não é guardado em texto. Senhas são hash Argon2id.
- Configuração de produção falha se faltar URL de banco, Redis TLS, HTTPS de app/storage ou credenciais de storage não default.
- Documentação social não presume capacidade ou aprovação. Cada API depende de revisão oficial e credenciais.

## Funcionalidades pendentes para o escopo da especificação

- Recuperação de conta, MFA, convites, RBAC e isolamento tenant aplicados em todos os recursos.
- Upload multipart/resumível, licenças, variantes, thumbnails/crop, normalização e transcoding FFmpeg.
- Biblioteca completa, criação de conteúdo, revisões, editor multiplataforma, aprovação, calendário e agendamentos persistidos/outbox.
- OAuth, publicação e sincronização de métricas nas três plataformas; falta validar APIs/políticas atuais e configurar credenciais/aprovações.
- Studio IA (transcrição, análise, texto, capas, legendas) com fornecedores configuráveis e limites.
- Analytics autorizados, dicionário de métricas, filtros, importação, insights estatísticos, experimentos e exports.
- Auditoria de segurança, testes de upload/worker, testes cross-tenant para todos endpoints, backups e observabilidade.

Smoke atual verifica autenticação e sessão, email duplicado, rejeição de origem externa, isolamento cross-tenant para upload-intent, geração de intenção PUT assinada e rejeição de extensão executável. Não faz PUT real no MinIO nem executa a fila/FFprobe em integração.

Nenhuma publicação real foi realizada; nenhum canal social está conectado. O produto ainda não satisfaz integralmente os critérios de aceite do MVP descrito na especificação.

## Atualização parcial — correções prioritárias

Base `c5a5b23`. Esta atualização não finaliza o MVP. A página inicial foi simplificada temporariamente: carrega sessão real e permite logout, mostra indisponibilidade da API e não exibe métricas ou contagens fictícias. A biblioteca distingue carregamento, ausência de sessão/workspace e falha, com opção de tentar novamente. Login e cadastro usam cliente HTTP compartilhado. O primeiro workspace continua sendo usado pela biblioteca; seleção e criação na interface ainda não foram implementadas.

Os scripts da API, worker, web e Prisma carregam o `.env` da raiz sem sobrescrever variáveis existentes. Readiness consulta banco, Redis e bucket (HEAD) e sinaliza 503 quando qualquer um estiver indisponível. Existe `pnpm storage:init` para criar o bucket se o servidor S3 estiver acessível; ainda não foi verificado com S3 real. Status de publicação inválido retorna 400.

**Pendências:** imagem MinIO do Compose ainda não foi substituída nem validada, não há bootstrap completo com Docker, nem validação de upload, sessões e worker ponta a ponta. A interface compartilhada original, seleção de workspace, editor, calendário, páginas adicionais, contas de planejamento, dispatcher/outbox, FFmpeg, multipart, analytics, importação, recuperação e MFA continuam pendentes. A API de publicação existente não equivale a publicação real e não há worker de despacho. Integrações sociais e IA não estão ativas. Consulte `docs/VALIDATION_REPORT.md`.
