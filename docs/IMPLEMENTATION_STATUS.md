# Estado da implementação

Atualizado em 2026-11-30. Branch: feat/mediahub-mvp.

## Situação

| Área | Estado | Evidência / pendência |
|---|---|---|
| Workspace pnpm e apps | Implementado | Web, API e pacote de banco |
| Web | Inicial | Dashboard responsivo, sem métricas falsas |
| API | Parcialmente funcional | Health/status, registro, login, logout, sessão e criação de workspace |
| Sessões | Implementadas | Argon2id, cookie HttpOnly/SameSite, hash do token, expiração de 14 dias |
| PostgreSQL | Schema e migration inicial | Validar execução em ambiente limpo |
| Redis / MinIO | Serviços Compose configurados | Ainda não usados pelas rotas |
| RBAC/tenant isolation | Parcial | Membership e papel Owner existem; autorização por workspace em rotas de domínio pendente |
| Upload / FFmpeg / storage | Pendente | Próxima fase |
| Filas/publicação | Pendente | Próxima fase |
| YouTube / Instagram / TikTok | Desconectados | OAuth, políticas, permissões e revisão pendentes |
| IA / Analytics / Insights | Pendente | Não há métricas reais |
| CI e smoke de autenticação | Configurados | Aguardando primeira execução pelo GitHub Actions |
| Build/typecheck/teste | Não executados localmente | pnpm não disponível neste ambiente |

## Contratos atuais

- POST /api/v1/auth/register cria user, workspace inicial, membership Owner e sessão em uma transação.
- POST /api/v1/auth/login rate-limited; erros de credencial são genéricos.
- POST /api/v1/auth/logout revoga sessão e limpa cookie; GET /api/v1/auth/me resolve sessão e workspaces.
- POST /api/v1/workspaces exige sessão e valida fuso horário IANA.
- GET /api/v1/status declara as redes desconectadas; publicação ao vivo começa desabilitada.
- /health/ready verifica PostgreSQL e reporta Redis/storage como não configurados.

## Pendências e próximos passos

1. Confirmar CI, migrations, build e smoke test; corrigir erros observados.
2. Finalizar seleção/autorização de workspace, RBAC completo, recuperação de conta, MFA, convites e testes cross-tenant.
3. Criar storage assinado, validação de mídia e workers de processamento.
4. Implementar outbox, filas, calendário, revisão aprovada e reconciliação de publicações.
5. Revisar políticas atuais de cada plataforma e registrar endpoints, escopos, quotas, métricas, retenção e auditoria antes de ligar OAuth real.
6. Implementar analytics com proveniência, ausência diferenciada de zero e políticas de armazenamento.
7. Implementar pipeline IA com provedores opcionais e controles de custo/privacidade.

## Validação técnica inicial

Documentação oficial consultada em 2026-11-30: Node.js 26 está em Active LTS; Next.js requer Node.js 20.9+; Prisma ORM requer Node 20.19+, 22.12+ ou 24+. Selecionado Node 24 LTS.

Fontes: https://nodejs.org/en/about/previous-releases, https://nextjs.org/docs/app/getting-started/installation, https://fastify.dev/docs/latest/Guides/Migration-Guide-V5/, https://docs.prisma.io/docs/orm/reference/system-requirements.

Nenhum teste, build ou conexão com conta real é declarado como executado nesta revisão.
