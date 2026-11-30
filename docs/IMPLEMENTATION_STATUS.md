# Estado da implementação

Atualizado em 2026-11-30. Branch de trabalho: feat/mediahub-mvp.

## Situação

O repositório estava praticamente vazio (README de 10 bytes). Esta entrega cria o monorepo e a experiência de demonstração; ainda não é o MVP funcional completo.

| Área | Estado | Evidência / pendência |
|---|---|---|
| Workspace pnpm e apps | Implementado | Pacotes web, API e database |
| Web | Demo implementada | Dashboard responsivo; não apresenta métricas como reais |
| API | Base implementada | Health checks e status demo; sem persistência de negócio |
| PostgreSQL / Redis / MinIO | Compose configurado | Não executado neste ambiente |
| Modelo inicial | Implementado | Schema Prisma sem migration gerada |
| Autenticação / RBAC | Não implementado | Próxima prioridade |
| Upload / FFmpeg / storage | Não implementado | Próxima prioridade |
| Filas e publicação confiável | Não implementado | Próxima prioridade |
| YouTube / Instagram / TikTok | Não conectados | OAuth, permissões, auditoria e revisão pendentes |
| IA / Analytics / Insights | Não implementado | Métricas reais indisponíveis |
| Testes e CI | Não configurado | Próxima etapa após dependências e contratos |
| Build / typecheck | Não executados | pnpm não estava disponível no ambiente |

## Comportamento da interface

A interface não inventa contagens. Sem fonte conectada, mostra dados indisponíveis e zero publicações locais. O resumo é explicitamente identificado como demonstração. GET /api/v1/status declara as integrações desconectadas; publicação ao vivo começa desabilitada.

## Próximas etapas

1. Gerar lockfile, verificar dependências e incluir typecheck/build no CI.
2. Implementar autenticação por sessão, recuperação segura, workspace/RBAC e isolamento multi-tenant com testes negativos.
3. Conectar Prisma/PostgreSQL à API e criar migrations, seed sintético e auditoria.
4. Implementar upload assinado, validação de arquivo e worker isolado FFprobe/FFmpeg.
5. Validar políticas/capacidades oficiais antes de qualquer fluxo OAuth.
6. Construir fila/outbox, revisão aprovada, idempotência e reconciliação de publicação.
7. Habilitar conectores autorizados, sincronização de dados e analytics com proveniência.

## Validação de versões

Documentação oficial consultada em 2026-11-30: Node.js 26 está em Active LTS; Next.js requer Node.js 20.9+; Prisma ORM requer Node 20.19+, 22.12+ ou 24+. O projeto seleciona Node 24 LTS para atender à interseção. Isso não valida permissões ou APIs sociais.

Fontes: https://nodejs.org/en/about/previous-releases, https://nextjs.org/docs/app/getting-started/installation, https://fastify.dev/docs/latest/Guides/Migration-Guide-V5/, https://docs.prisma.io/docs/orm/reference/system-requirements.

Nenhum teste, build, migration ou validação com conta real é declarado como concluído nesta revisão.
