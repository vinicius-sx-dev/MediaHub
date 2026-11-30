import { createHash, randomBytes } from "node:crypto";
import path from "node:path";
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Queue } from "bullmq";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { PrismaClient } from "@mediahub/database";
import { z } from "zod";

const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;
const SESSION_COOKIE = "mediahub_session";
const Input = z.object({
  fileName: z.string().trim().min(1).max(240),
  contentType: z.enum(["video/mp4", "video/quicktime", "video/webm", "video/x-matroska", "video/x-msvideo"]),
  sizeBytes: z.number().int().positive().max(MAX_UPLOAD_BYTES),
});
const Complete = z.object({});

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
function redisConnection(redisUrl: string) {
  const url = new URL(redisUrl);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password || undefined,
    db: url.pathname.length > 1 ? Number(url.pathname.slice(1)) : 0,
    ...(url.protocol === "rediss:" ? { tls: {} } : {}),
  };
}
async function authorizeWorkspace(db: PrismaClient, request: FastifyRequest, workspaceId: string) {
  const token = request.cookies[SESSION_COOKIE];
  if (!token || token.length > 128) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: tokenHash(token) },
    select: { userId: true, expiresAt: true, revokedAt: true },
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
  const membership = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: session.userId } },
    select: { role: true },
  });
  return membership ? { userId: session.userId, role: membership.role } : null;
}
function safeFilename(input: string) {
  const base = path.basename(input).replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 180);
  const extension = path.extname(base).toLowerCase();
  if (![".mp4", ".mov", ".webm", ".mkv", ".avi"].includes(extension)) return null;
  return base;
}

export async function registerMediaRoutes(app: FastifyInstance, db: PrismaClient, options: {
  endpoint: string; region: string; bucket: string; accessKeyId: string; secretAccessKey: string; redisUrl: string;
}) {
  const storage = new S3Client({
    endpoint: options.endpoint,
    region: options.region,
    forcePathStyle: true,
    credentials: { accessKeyId: options.accessKeyId, secretAccessKey: options.secretAccessKey },
  });
  const queue = new Queue("media.probe", { connection: redisConnection(options.redisUrl) });
  const writableRoles = new Set(["OWNER", "ADMIN", "EDITOR"]);

  app.get("/api/v1/workspaces/:workspaceId/media", async (request, reply) => {
    const { workspaceId } = request.params as { workspaceId: string };
    const access = await authorizeWorkspace(db, request, workspaceId);
    if (!access) return reply.code(401).send({ code: "WORKSPACE_ACCESS_DENIED", message: "Acesso ao workspace não autorizado." });
    const assets = await db.mediaAsset.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, originalName: true, mimeType: true, sizeBytes: true, durationMs: true, width: true, height: true, status: true, createdAt: true },
    });
    return reply.send({ items: assets.map(item => ({ ...item, sizeBytes: item.sizeBytes.toString() })) });
  });

  app.post("/api/v1/workspaces/:workspaceId/media/upload-intents", async (request, reply) => {
    const { workspaceId } = request.params as { workspaceId: string };
    const access = await authorizeWorkspace(db, request, workspaceId);
    if (!access || !writableRoles.has(access.role)) return reply.code(403).send({ code: "FORBIDDEN", message: "Você não pode enviar arquivos para este workspace." });
    const parsed = Input.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ code: "INVALID_MEDIA", message: "Arquivo ou tipo de mídia não permitido." });
    const fileName = safeFilename(parsed.data.fileName);
    if (!fileName) return reply.code(400).send({ code: "INVALID_EXTENSION", message: "Use MP4, MOV, WebM, MKV ou AVI." });

    const assetId = crypto.randomUUID();
    const objectKey = `workspaces/${workspaceId}/originals/${assetId}/${randomBytes(8).toString("hex")}-${fileName}`;
    await db.mediaAsset.create({
      data: {
        id: assetId,
        workspaceId,
        objectKey,
        originalName: fileName,
        mimeType: parsed.data.contentType,
        sizeBytes: BigInt(parsed.data.sizeBytes),
        status: "upload_pending",
      },
    });
    const command = new PutObjectCommand({
      Bucket: options.bucket,
      Key: objectKey,
      ContentType: parsed.data.contentType,
      ContentLength: parsed.data.sizeBytes,
      Metadata: { "mediahub-asset-id": assetId },
    });
    const uploadUrl = await getSignedUrl(storage, command, { expiresIn: 600 });
    return reply.code(201).send({
      assetId,
      uploadUrl,
      method: "PUT",
      requiredHeaders: { "content-type": parsed.data.contentType },
      expiresInSeconds: 600,
      maximumSizeBytes: MAX_UPLOAD_BYTES,
    });
  });

  app.post("/api/v1/workspaces/:workspaceId/media/:assetId/complete", async (request, reply) => {
    const { workspaceId, assetId } = request.params as { workspaceId: string; assetId: string };
    const access = await authorizeWorkspace(db, request, workspaceId);
    if (!access || !writableRoles.has(access.role)) return reply.code(403).send({ code: "FORBIDDEN", message: "Você não pode concluir uploads neste workspace." });
    const parsed = Complete.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ code: "INVALID_INPUT", message: "Requisição inválida." });
    const asset = await db.mediaAsset.findFirst({ where: { id: assetId, workspaceId } });
    if (!asset) return reply.code(404).send({ code: "MEDIA_NOT_FOUND", message: "Arquivo não encontrado." });
    if (asset.status === "processing" || asset.status === "ready") return reply.send({ assetId, status: asset.status });
    let remote;
    try {
      remote = await storage.send(new HeadObjectCommand({ Bucket: options.bucket, Key: asset.objectKey }));
    } catch {
      return reply.code(409).send({ code: "UPLOAD_NOT_FOUND", message: "O arquivo ainda não chegou ao armazenamento." });
    }
    if (!remote.ContentLength || remote.ContentLength !== Number(asset.sizeBytes)) {
      return reply.code(422).send({ code: "UPLOAD_SIZE_MISMATCH", message: "O tamanho recebido não corresponde ao informado." });
    }
    const jobId = `probe-${asset.id}`;
    await queue.add("probe", { assetId: asset.id }, {
      jobId,
      attempts: 3,
      backoff: { type: "exponential", delay: 2000 },
      removeOnComplete: 500,
      removeOnFail: 1000,
    });
    await db.mediaAsset.update({ where: { id: asset.id }, data: { status: "processing" } });
    return reply.code(202).send({ assetId, status: "processing", jobId });
  });

  app.addHook("onClose", async () => {
    await queue.close();
    storage.destroy();
  });
}
