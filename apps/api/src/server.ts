import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { z } from "zod";

const Env = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  MEDIAHUB_MODE: z.enum(["demo", "live"]).default("demo"),
  LIVE_PUBLISHING_ENABLED: z.enum(["true", "false"]).default("false").transform(value => value === "true"),
});
const env = Env.parse(process.env);

export async function buildServer(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { redact: ["req.headers.authorization", "req.headers.cookie"] },
    trustProxy: false,
    bodyLimit: 1_048_576,
    requestIdHeader: "x-request-id",
  });

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: env.APP_URL,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  });
  await app.register(rateLimit, { max: 120, timeWindow: "1 minute" });

  app.setErrorHandler((error, request, reply) => {
    request.log.error({ err: error, requestId: request.id }, "request failed");
    const statusCode = error.statusCode && error.statusCode < 500 ? error.statusCode : 500;
    return reply.status(statusCode).send({
      code: statusCode === 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR",
      message: statusCode === 500 ? "Ocorreu um erro interno." : error.message,
      requestId: request.id,
    });
  });

  app.get("/health/live", async () => ({ status: "ok" }));
  app.get("/health/ready", async () => ({
    status: "degraded",
    dependencies: { database: "not_configured", redis: "not_configured", storage: "not_configured" },
  }));
  app.get("/api/v1/status", async () => ({
    product: "MediaHub",
    mode: env.MEDIAHUB_MODE,
    livePublishingEnabled: env.LIVE_PUBLISHING_ENABLED,
    integrations: {
      youtube: { status: "not_connected", capabilities: [], reason: "OAuth ainda não configurado." },
      instagram: { status: "not_connected", capabilities: [], reason: "OAuth ainda não configurado." },
      tiktok: { status: "not_connected", capabilities: [], reason: "OAuth ainda não configurado." },
    },
  }));

  return app;
}

const app = await buildServer();
try {
  await app.listen({ host: process.env.HOST ?? "0.0.0.0", port: Number(process.env.PORT ?? 4000) });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
