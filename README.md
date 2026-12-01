# MediaHub

Central para organizar conteúdos e preparar publicações para YouTube, Instagram e TikTok. Integrações sociais ainda não estão conectadas e métricas reais não estão disponíveis.

## Início local

Requisitos: Node.js 24, pnpm 10.26.1, Docker Compose. No PowerShell, use `Copy-Item .env.example .env` para criar o arquivo somente quando ainda não existir; preserve o `.env` existente. Os scripts carregam esse arquivo automaticamente. Para atualizar um clone, troque para a branch de trabalho com `git fetch` e `git switch`, e execute os comandos abaixo sem recriar `.env` ou apagar volumes. Veja `docs/VALIDATION_REPORT.md` para as limitações atuais.

    cp .env.example .env
    docker compose up -d
    pnpm install --frozen-lockfile
    pnpm db:generate
    pnpm db:deploy
    pnpm storage:init
    pnpm dev

Web: http://localhost:3000. API: http://localhost:4000. PostgreSQL: 5432, Redis: 6379, MinIO: 9000 e console 9001. Para iniciar o worker isoladamente: pnpm dev:media-worker.

A imagem MinIO configurada no Compose pode não estar disponível; a substituição ainda precisa de validação e o comando `docker compose up -d` pode falhar. Com um servidor S3 compatível acessível e credenciais de desenvolvimento configuradas, `pnpm storage:init` tenta criar o bucket `mediahub` quando ele não existe; o comando ainda não foi validado com servidor real. Confira que o bucket é privado e que o CORS está configurado. O MinIO local limita CORS à origem http://localhost:3000. Em produção, configure bucket, política CORS e credenciais de serviço separadas; não use as credenciais de desenvolvimento/root.

## Fluxo de mídia

1. POST /api/v1/workspaces/:workspaceId/media/upload-intents valida membership/papel, extensão, MIME e tamanho (até 500 MiB), cria asset e emite URL PUT assinada de 10 minutos.
2. A interface envia o vídeo ao bucket pelo URL assinado.
3. POST /api/v1/workspaces/:workspaceId/media/:assetId/complete confere o tamanho remoto e enfileira media.probe no Redis/BullMQ.
4. Worker baixa para diretório temporário, confere assinatura/container com FFprobe, limita duração a 8 horas e registra dimensões, duração e SHA-256.

O original não é sobrescrito. Arquivos inválidos ficam em estado failed. Upload retomável/multipart e versões/transcodes com FFmpeg ainda estão pendentes.

## Conta e interface

A interface tem registro, login e página de biblioteca. A API oferece as mesmas rotas, criação de workspace e upload. Senhas usam Argon2id; sessão em cookie HttpOnly, SameSite=Lax; token guardado como hash; validade de 14 dias.

Comandos: pnpm db:generate, pnpm db:migrate, pnpm db:deploy, pnpm typecheck, pnpm build e pnpm test. O CI usa PostgreSQL real e executa smoke checks de conta.

RBAC completo, recovery/MFA, publicação, OAuth social, IA e analytics seguem pendentes. Consulte docs/IMPLEMENTATION_STATUS.md e docs/integrations/README.md.
