import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { PrismaClient } from "@mediahub/database";
import { z } from "zod";
import { HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";
import { Redis } from "ioredis";
import { registerAuthRoutes } from "./auth.js";
import { registerMediaRoutes } from "./media.js";
import { registerPublicationRoutes } from "./publications.js";

const Env = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url().default("redis://localhost:6379"),
  S3_ENDPOINT: z.string().url().default("http://localhost:9000"),
  S3_REGION: z.string().default("us-east-1"),
  S3_BUCKET: z.string().default("mediahub"),
  S3_ACCESS_KEY_ID: z.string().default("mediahub"),
  S3_SECRET_ACCESS_KEY: z.string().default("mediahub_dev_secret"),
  MEDIAHUB_MODE: z.enum(["demo", "live"]).default("demo"),
  LIVE_PUBLISHING_ENABLED: z.enum(["true", "false"]).default("false").transform(value => value === "true"),
});
const env = Env.parse(process.env);
if (env.NODE_ENV === "production") {
  const required = ["APP_URL", "DATABASE_URL", "REDIS_URL", "S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"];
  const missing = required.filter(name => !process.env[name]);
  if (missing.length) throw new Error("Missing production configuration: " + missing.join(", "));
  if (!env.APP_URL.startsWith("https://") || !env.S3_ENDPOINT.startsWith("https://") || !env.REDIS_URL.startsWith("rediss://")) {
    throw new Error("Production requires HTTPS for APP_URL and S3_ENDPOINT, and TLS for REDIS_URL.");
  }
  if (env.S3_ACCESS_KEY_ID === "mediahub" || env.S3_SECRET_ACCESS_KEY === "mediahub_dev_secret") {
    throw new Error("Development storage credentials are forbidden in production.");
  }
}
const db = new PrismaClient();

export async function buildServer(): Promise<FastifyInstance> {
  const app = Fastify({ logger: { redact: ["req.headers.authorization", "req.headers.cookie"] }, trustProxy: false, bodyLimit: 1_048_576, requestIdHeader: "x-request-id" });
  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, { origin: env.APP_URL, credentials: true, methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"] });
  await app.register(cookie);
  await app.register(rateLimit, { max: 120, timeWindow: "1 minute" });
  app.setErrorHandler((error, request, reply) => {
    const safeError = error instanceof Error ? error : new Error("Unknown request error");
    request.log.error({ err: safeError, requestId: request.id }, "request failed");
    const candidate = "statusCode" in safeError ? safeError.statusCode : undefined;
    const statusCode = typeof candidate === "number" && candidate >= 400 && candidate < 500 ? candidate : 500;
    return reply.status(statusCode).send({ code: statusCode === 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR", message: statusCode === 500 ? "Ocorreu um erro interno." : safeError.message, requestId: request.id });
  });
  app.get("/health/live", async () => ({ status: "ok" }));
  app.get("/health/ready", async (_request, reply) => {
    const deadline = <T>(promise: Promise<T>) => Promise.race([
      promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 3000)),
    ]);
    const redis = new Redis(env.REDIS_URL, { lazyConnect: true, connectTimeout: 2500, maxRetriesPerRequest: 0, enableOfflineQueue: false, retryStrategy: () => null });
    redis.on("error", () => {});
    const storage = new S3Client({ endpoint: env.S3_ENDPOINT, region: env.S3_REGION, forcePathStyle: true, maxAttempts: 1,
      credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY } });
    const checks = await Promise.allSettled([
      deadline(db.$queryRaw`SELECT 1`),
      deadline(redis.connect().then(() => redis.ping())),
      storage.send(new HeadBucketCommand({ Bucket: env.S3_BUCKET }), { abortSignal: AbortSignal.timeout(3000) }),
    ]);
    redis.disconnect(); storage.destroy();
    const dependencies = Object.fromEntries(["database", "redis", "storage"].map((name, i) => [name, checks[i]?.status === "fulfilled" ? "ok" : "unavailable"]));
    const ready = checks.every(result => result.status === "fulfilled");
    return reply.code(ready ? 200 : 503).send({ status: ready ? "ready" : "degraded", dependencies });
  });
  app.get("/api/v1/status", async () => ({ product: "MediaHub", mode: env.MEDIAHUB_MODE, livePublishingEnabled: env.LIVE_PUBLISHING_ENABLED, integrations: {
    youtube: { status: "not_connected", capabilities: [], reason: "OAuth ainda não configurado." },
    instagram: { status: "not_connected", capabilities: [], reason: "OAuth ainda não configurado." },
    tiktok: { status: "not_connected", capabilities: [], reason: "OAuth ainda não configurado." },
  } }));
  await registerAuthRoutes(app, db, { appUrl: env.APP_URL, production: env.NODE_ENV === "production" });
  await registerPublicationRoutes(app, db, { appUrl: env.APP_URL, production: env.NODE_ENV === "production" });
  await registerMediaRoutes(app, db, { endpoint: env.S3_ENDPOINT, region: env.S3_REGION, bucket: env.S3_BUCKET, accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY, redisUrl: env.REDIS_URL });
  app.addHook("onClose", async () => { await db.$disconnect(); });
  return app;
}
const app = await buildServer();
try {
  await app.listen({ host: process.env.HOST ?? "0.0.0.0", port: Number(process.env.PORT ?? 4000) });
} catch (error) {
  app.log.error({ err: error });
  await db.$disconnect();
  process.exit(1);
}
