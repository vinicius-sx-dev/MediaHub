# MediaHub

Central para organizar conteúdos e preparar publicações para YouTube, Instagram e TikTok. Integrações sociais ainda não estão conectadas e métricas reais não estão disponíveis.

## Início local

Requisitos: Node.js 24, pnpm 10.26.1, Docker Compose.

    cp .env.example .env
    docker compose up -d
    corepack enable
    pnpm install
    pnpm db:migrate
    pnpm dev

Web: localhost:3000. API: localhost:4000. PostgreSQL: 5432, Redis: 6379, MinIO: 9000 e console 9001. Para iniciar o worker de mídia sozinho: pnpm dev:media-worker.

## Upload

A API cria URL PUT assinada para objetos no S3/MinIO privado, limita o tamanho a 500 MiB e exige membership Owner/Admin/Editor. Após completar o envio, BullMQ agenda um worker que baixa o arquivo temporariamente e valida assinatura/container e metadados via FFprobe. Consulte os três endpoints de mídia no docs/IMPLEMENTATION_STATUS.md. A interface de upload, upload retomável e transcodificação FFmpeg ainda estão pendentes.

## Conta

Registro, login, logout, sessão e criação de workspace disponíveis. Senhas Argon2id; sessão em cookie HttpOnly/SameSite=Lax; token guardado como hash; validade de 14 dias.

Comandos: pnpm db:generate, pnpm db:migrate, pnpm db:deploy, pnpm typecheck, pnpm build, pnpm test.

OAuth, publicação, IA e analytics ainda não implementados. Veja docs/IMPLEMENTATION_STATUS.md e docs/integrations/README.md.
