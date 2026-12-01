import { createHash } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { PrismaClient } from "@mediahub/database";
import { PublicationStatus } from "@prisma/client";
import { z } from "zod";

const COOKIE = "mediahub_session";
const WriteRoles = new Set(["OWNER", "ADMIN", "EDITOR"]);
const ApproverRoles = new Set(["OWNER", "ADMIN", "REVIEWER"]);
const uuid = z.string().uuid();
const ContentInput = z.object({
  title: z.string().trim().min(1).max(200),
  topic: z.string().trim().max(100).optional().nullable(),
  description: z.string().trim().max(5000).optional().nullable(),
  assetId: uuid.optional().nullable(),
});
const PublicationBatch = z.object({
  contentId: uuid,
  targets: z.array(z.object({
    accountId: uuid,
    title: z.string().trim().min(1).max(100).optional(),
    caption: z.string().max(2200).optional().nullable(),
    privacy: z.enum(["private", "unlisted", "public"]).default("private"),
    scheduledAt: z.string().datetime({ offset: true }).optional().nullable(),
  })).min(1).max(10),
});

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
async function accessWorkspace(db: PrismaClient, request: FastifyRequest, workspaceId: string) {
  const token = request.cookies[COOKIE];
  if (!token || token.length > 128) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { userId: true, expiresAt: true, revokedAt: true },
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
  const member = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: session.userId } },
    select: { role: true },
  });
  return member ? { userId: session.userId, role: member.role } : null;
}
function checkOrigin(request: FastifyRequest, reply: FastifyReply, options: { appUrl: string; production: boolean }) {
  const origin = request.headers.origin;
  if ((options.production && !origin) || (origin && origin !== options.appUrl)) {
    reply.code(403).send({ code: "ORIGIN_NOT_ALLOWED", message: "Origem não autorizada." });
    return false;
  }
  return true;
}
function fail(reply: FastifyReply, status: number, code: string, message: string) {
  return reply.code(status).send({ code, message });
}

export async function registerPublicationRoutes(app: FastifyInstance, db: PrismaClient, options: { appUrl: string; production: boolean }) {
  app.get("/api/v1/workspaces/:workspaceId/contents", async (request, reply) => {
    const { workspaceId } = request.params as { workspaceId: string };
    if (!uuid.safeParse(workspaceId).success) return fail(reply, 400, "INVALID_WORKSPACE", "Workspace inválido.");
    const access = await accessWorkspace(db, request, workspaceId);
    if (!access) return fail(reply, 403, "FORBIDDEN", "Acesso ao workspace não autorizado.");
    const items = await db.content.findMany({
      where: { workspaceId }, orderBy: { updatedAt: "desc" }, take: 100,
      select: { id: true, title: true, topic: true, description: true, assetId: true, createdAt: true, updatedAt: true, asset: { select: { status: true, durationMs: true, width: true, height: true } } },
    });
    return reply.send({ items });
  });

  app.post("/api/v1/workspaces/:workspaceId/contents", async (request, reply) => {
    if (!checkOrigin(request, reply, options)) return;
    const { workspaceId } = request.params as { workspaceId: string };
    if (!uuid.safeParse(workspaceId).success) return fail(reply, 400, "INVALID_WORKSPACE", "Workspace inválido.");
    const access = await accessWorkspace(db, request, workspaceId);
    if (!access || !WriteRoles.has(access.role)) return fail(reply, 403, "FORBIDDEN", "Você não pode criar conteúdo neste workspace.");
    const input = ContentInput.safeParse(request.body);
    if (!input.success) return fail(reply, 400, "INVALID_CONTENT", "Confira os campos do conteúdo.");
    if (input.data.assetId) {
      const asset = await db.mediaAsset.findFirst({ where: { id: input.data.assetId, workspaceId } });
      if (!asset) return fail(reply, 404, "MEDIA_NOT_FOUND", "Mídia não encontrada neste workspace.");
      if (asset.status !== "ready") return fail(reply, 409, "MEDIA_NOT_READY", "A mídia precisa terminar o processamento antes de ser vinculada.");
    }
    const content = await db.content.create({
      data: { workspaceId, title: input.data.title, topic: input.data.topic ?? null, description: input.data.description ?? null, assetId: input.data.assetId ?? null },
      select: { id: true, title: true, topic: true, description: true, assetId: true, createdAt: true, updatedAt: true },
    });
    return reply.code(201).send(content);
  });

  app.patch("/api/v1/workspaces/:workspaceId/contents/:contentId", async (request, reply) => {
    if (!checkOrigin(request, reply, options)) return;
    const { workspaceId, contentId } = request.params as { workspaceId: string; contentId: string };
    if (!uuid.safeParse(workspaceId).success || !uuid.safeParse(contentId).success) return fail(reply, 400, "INVALID_ID", "Identificador inválido.");
    const access = await accessWorkspace(db, request, workspaceId);
    if (!access || !WriteRoles.has(access.role)) return fail(reply, 403, "FORBIDDEN", "Você não pode editar conteúdo neste workspace.");
    const input = ContentInput.partial().safeParse(request.body);
    if (!input.success || Object.keys(input.data ?? {}).length === 0) return fail(reply, 400, "INVALID_CONTENT", "Informe ao menos um campo válido.");
    if (input.data.assetId) {
      const asset = await db.mediaAsset.findFirst({ where: { id: input.data.assetId, workspaceId, status: "ready" } });
      if (!asset) return fail(reply, 409, "MEDIA_NOT_READY", "A mídia não existe neste workspace ou ainda não terminou o processamento.");
    }
    const updated = await db.content.updateMany({
      where: { id: contentId, workspaceId },
      data: { ...input.data, topic: input.data.topic, description: input.data.description },
    });
    if (!updated.count) return fail(reply, 404, "CONTENT_NOT_FOUND", "Conteúdo não encontrado.");
    return reply.send(await db.content.findFirst({ where: { id: contentId, workspaceId }, select: { id: true, title: true, topic: true, description: true, assetId: true, updatedAt: true } }));
  });

  app.post("/api/v1/workspaces/:workspaceId/publications", async (request, reply) => {
    if (!checkOrigin(request, reply, options)) return;
    const { workspaceId } = request.params as { workspaceId: string };
    if (!uuid.safeParse(workspaceId).success) return fail(reply, 400, "INVALID_WORKSPACE", "Workspace inválido.");
    const access = await accessWorkspace(db, request, workspaceId);
    if (!access || !WriteRoles.has(access.role)) return fail(reply, 403, "FORBIDDEN", "Você não pode criar publicações neste workspace.");
    const input = PublicationBatch.safeParse(request.body);
    if (!input.success) return fail(reply, 400, "INVALID_PUBLICATION", "Confira conteúdo, contas e configurações.");
    const content = await db.content.findFirst({ where: { id: input.data.contentId, workspaceId } });
    if (!content) return fail(reply, 404, "CONTENT_NOT_FOUND", "Conteúdo não encontrado neste workspace.");
    const accountIds = input.data.targets.map(target => target.accountId);
    if (new Set(accountIds).size !== accountIds.length) return fail(reply, 400, "DUPLICATE_TARGET", "A mesma conta não pode aparecer duas vezes.");
    const accounts = await db.socialAccount.findMany({ where: { workspaceId, id: { in: accountIds } }, select: { id: true } });
    if (accounts.length !== accountIds.length) return fail(reply, 404, "ACCOUNT_NOT_FOUND", "Uma ou mais contas não pertencem a este workspace.");
    const rows = await db.$transaction(input.data.targets.map(target => db.publication.create({
      data: {
        contentId: content.id, accountId: target.accountId, title: target.title ?? content.title,
        caption: target.caption ?? content.description, privacy: target.privacy,
        scheduledAt: target.scheduledAt ? new Date(target.scheduledAt) : null,
      },
      include: { account: { select: { id: true, platform: true, displayName: true } } },
    })));
    return reply.code(201).send({ items: rows });
  });

  app.get("/api/v1/workspaces/:workspaceId/publications", async (request, reply) => {
    const { workspaceId } = request.params as { workspaceId: string };
    if (!uuid.safeParse(workspaceId).success) return fail(reply, 400, "INVALID_WORKSPACE", "Workspace inválido.");
    const access = await accessWorkspace(db, request, workspaceId);
    if (!access) return fail(reply, 403, "FORBIDDEN", "Acesso ao workspace não autorizado.");
    const query = request.query as { status?: string };
    if (query.status && !Object.values(PublicationStatus).includes(query.status as PublicationStatus)) return fail(reply, 400, "INVALID_STATUS", "Status de publicação inválido.");
    const items = await db.publication.findMany({
      where: { content: { workspaceId }, ...(query.status ? { status: query.status as never } : {}) },
      include: { account: { select: { id: true, platform: true, displayName: true, connectionMode: true, connectedAt: true } }, content: { select: { id: true, title: true, assetId: true } } },
      orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }], take: 100,
    });
    return reply.send({ items });
  });

  app.post("/api/v1/workspaces/:workspaceId/contents/:contentId/submit", async (request, reply) => {
    if (!checkOrigin(request, reply, options)) return;
    const { workspaceId, contentId } = request.params as { workspaceId: string; contentId: string };
    if (!uuid.safeParse(workspaceId).success || !uuid.safeParse(contentId).success) return fail(reply, 400, "INVALID_ID", "Identificador inválido.");
    const access = await accessWorkspace(db, request, workspaceId);
    if (!access || !WriteRoles.has(access.role)) return fail(reply, 403, "FORBIDDEN", "Você não pode enviar este conteúdo para aprovação.");
    const content = await db.content.findFirst({ where: { id: contentId, workspaceId }, include: { asset: true } });
    if (!content) return fail(reply, 404, "CONTENT_NOT_FOUND", "Conteúdo não encontrado.");
    if (!content.assetId || content.asset?.status !== "ready") return fail(reply, 409, "MEDIA_REQUIRED", "Vincule uma mídia processada antes de solicitar aprovação.");
    const count = await db.publication.updateMany({
      where: { contentId, status: "DRAFT", account: { workspaceId } },
      data: { status: "AWAITING_APPROVAL" },
    });
    if (!count.count) return fail(reply, 409, "NO_DRAFT_PUBLICATIONS", "Crie ao menos uma publicação em rascunho para solicitar aprovação.");
    return reply.code(202).send({ contentId, status: "AWAITING_APPROVAL", publicationCount: count.count });
  });

  app.post("/api/v1/workspaces/:workspaceId/publications/:publicationId/approve", async (request, reply) => {
    if (!checkOrigin(request, reply, options)) return;
    const { workspaceId, publicationId } = request.params as { workspaceId: string; publicationId: string };
    if (!uuid.safeParse(workspaceId).success || !uuid.safeParse(publicationId).success) return fail(reply, 400, "INVALID_ID", "Identificador inválido.");
    const access = await accessWorkspace(db, request, workspaceId);
    if (!access || !ApproverRoles.has(access.role)) return fail(reply, 403, "FORBIDDEN", "Você não pode aprovar publicações neste workspace.");
    const publication = await db.publication.findFirst({
      where: { id: publicationId, status: "AWAITING_APPROVAL", content: { workspaceId } },
      include: { account: true, content: { include: { asset: true } } },
    });
    if (!publication) return fail(reply, 404, "PUBLICATION_NOT_FOUND", "Publicação aguardando aprovação não encontrada.");
    if (!publication.content.assetId || publication.content.asset?.status !== "ready") return fail(reply, 409, "MEDIA_NOT_READY", "A mídia da publicação ainda não está pronta.");
    const scheduledAt = publication.scheduledAt;
    const availableAt = scheduledAt && scheduledAt > new Date() ? scheduledAt : new Date();
    const nextStatus = availableAt.getTime() > Date.now() + 1000 ? "SCHEDULED" : "QUEUED";
    const dedupeKey = "publish:" + publication.id + ":revision:" + publication.revision;
    const updated = await db.$transaction(async tx => {
      const changed = await tx.publication.updateMany({
        where: { id: publication.id, status: "AWAITING_APPROVAL", revision: publication.revision },
        data: { status: nextStatus, approvedAt: new Date(), approvedById: access.userId, approvedRevision: publication.revision },
      });
      if (!changed.count) return false;
      await tx.outboxEvent.create({
        data: {
          workspaceId, publicationId: publication.id, eventType: "publish.dispatch",
          payload: { publicationId: publication.id, workspaceId, platform: publication.account.platform },
          dedupeKey, availableAt,
        },
      });
      return true;
    });
    if (!updated) return fail(reply, 409, "PUBLICATION_CHANGED", "A publicação mudou durante a aprovação. Atualize a página.");
    return reply.code(202).send({ publicationId, status: nextStatus, scheduledAt, dispatchState: "pending" });
  });

  app.post("/api/v1/workspaces/:workspaceId/publications/:publicationId/cancel", async (request, reply) => {
    if (!checkOrigin(request, reply, options)) return;
    const { workspaceId, publicationId } = request.params as { workspaceId: string; publicationId: string };
    if (!uuid.safeParse(workspaceId).success || !uuid.safeParse(publicationId).success) return fail(reply, 400, "INVALID_ID", "Identificador inválido.");
    const access = await accessWorkspace(db, request, workspaceId);
    if (!access || !WriteRoles.has(access.role)) return fail(reply, 403, "FORBIDDEN", "Você não pode cancelar esta publicação.");
    const result = await db.$transaction(async tx => {
      const changed = await tx.publication.updateMany({
        where: { id: publicationId, status: { in: ["DRAFT", "AWAITING_APPROVAL", "SCHEDULED", "QUEUED"] }, content: { workspaceId } },
        data: { status: "CANCELED" },
      });
      if (!changed.count) return false;
      await tx.outboxEvent.updateMany({ where: { publicationId, status: "pending" }, data: { status: "canceled" } });
      return true;
    });
    if (!result) return fail(reply, 409, "CANNOT_CANCEL", "A publicação já começou ou não existe neste workspace.");
    return reply.send({ publicationId, status: "CANCELED" });
  });
}
