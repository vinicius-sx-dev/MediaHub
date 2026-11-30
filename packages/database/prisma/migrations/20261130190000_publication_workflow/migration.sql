ALTER TABLE "contents" ADD COLUMN "description" TEXT;
ALTER TABLE "publications"
  ADD COLUMN "title" TEXT,
  ADD COLUMN "privacy" TEXT NOT NULL DEFAULT 'private',
  ADD COLUMN "platform_options" JSONB,
  ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "approved_revision" INTEGER,
  ADD COLUMN "approved_by_id" TEXT;

CREATE TABLE "outbox_events" (
  "id" UUID NOT NULL,
  "workspace_id" UUID NOT NULL,
  "publication_id" UUID NOT NULL,
  "event_type" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "dedupe_key" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "available_at" TIMESTAMPTZ(6) NOT NULL,
  "claimed_at" TIMESTAMPTZ(6),
  "delivered_at" TIMESTAMPTZ(6),
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "last_error_code" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "outbox_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "outbox_events_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "outbox_events_publication_id_fkey" FOREIGN KEY ("publication_id") REFERENCES "publications"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "outbox_events_dedupe_key_key" ON "outbox_events"("dedupe_key");
CREATE INDEX "outbox_events_status_available_at_idx" ON "outbox_events"("status", "available_at");
CREATE INDEX "outbox_events_workspace_id_created_at_idx" ON "outbox_events"("workspace_id", "created_at");
