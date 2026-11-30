import { createHash, randomBytes } from "node:crypto";
import argon2 from "argon2";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";

const Register = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(128),
  displayName: z.string().trim().min(1).max(80),
});
const Login = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});
const CreateWorkspace = z.object({
  name: z.string().trim().min(2).max(80),
  timezone: z.string().trim().min(1).max(80).default("America/Sao_Paulo"),
});
const COOKIE = "mediahub_session";
const SESSION_DAYS = 14;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

function rejectForeignOrigin(request: FastifyRequest, reply: FastifyReply, appUrl: string, production: boolean) {
  const origin = request.headers.origin;
  if ((production && !origin) || (origin && origin !== appUrl)) {
    reply.code(403).send({ code: "ORIGIN_NOT_ALLOWED", message: "Origem não autorizada." });
    return false;
  }
  return true;
}

function setSessionCookie(reply: FastifyReply, token: string, production: boolean) {
  reply.setCookie(COOKIE, token, {
    httpOnly: true,
    secure: production,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

async function createSession(db: PrismaClient, userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.session.create({ data: { userId, tokenHash: hashToken(token), expiresAt } });
  return { token, expiresAt };
}

async function getSessionUser(db: PrismaClient, request: FastifyRequest) {
  const token = request.cookies[COOKIE];
  if (!token || token.length > 128) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { expiresAt: true, revokedAt: true, user: { select: { id: true, email: true, displayName: true } } },
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
  return session.user;
}

export async function registerAuthRoutes(
  app: FastifyInstance,
  db: PrismaClient,
  options: { appUrl: string; production: boolean },
) {
  app.post("/api/v1/auth/register", async (request, reply) => {
    if (!rejectForeignOrigin(request, reply, options.appUrl, options.production)) return;
    const input = Register.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ code: "INVALID_INPUT", message: "Confira nome, e-mail e senha." });
    const email = input.data.email.toLowerCase();
    const passwordHash = await argon2.hash(input.data.password, { type: argon2.argon2id });
    const userId = crypto.randomUUID();
    const workspaceId = crypto.randomUUID();
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
    try {
      await db.$transaction(async tx => {
        await tx.user.create({ data: { id: userId, email, passwordHash, displayName: input.data.displayName } });
        await tx.workspace.create({
          data: {
            id: workspaceId,
            name: "Workspace de " + input.data.displayName,
            members: { create: { userId, role: "OWNER" } },
          },
        });
        await tx.session.create({ data: { userId, tokenHash: hashToken(token), expiresAt } });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return reply.code(409).send({ code: "EMAIL_ALREADY_REGISTERED", message: "Não foi possível criar a conta com esses dados." });
      }
      throw error;
    }
    setSessionCookie(reply, token, options.production);
    return reply.code(201).send({
      user: { id: userId, email, displayName: input.data.displayName },
      workspace: { id: workspaceId, name: "Workspace de " + input.data.displayName, role: "OWNER" },
    });
  });

  app.post("/api/v1/auth/login", { config: { rateLimit: { max: 8, timeWindow: "1 minute" } } }, async (request, reply) => {
    if (!rejectForeignOrigin(request, reply, options.appUrl, options.production)) return;
    const input = Login.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ code: "INVALID_INPUT", message: "E-mail ou senha inválidos." });
    const user = await db.user.findUnique({ where: { email: input.data.email.toLowerCase() } });
    const valid = user ? await argon2.verify(user.passwordHash, input.data.password).catch(() => false) : false;
    if (!user || !valid) return reply.code(401).send({ code: "INVALID_CREDENTIALS", message: "E-mail ou senha inválidos." });
    const { token } = await createSession(db, user.id);
    setSessionCookie(reply, token, options.production);
    return reply.send({ user: { id: user.id, email: user.email, displayName: user.displayName } });
  });

  app.post("/api/v1/auth/logout", async (request, reply) => {
    if (!rejectForeignOrigin(request, reply, options.appUrl, options.production)) return;
    const token = request.cookies[COOKIE];
    if (token && token.length <= 128) {
      await db.session.updateMany({
        where: { tokenHash: hashToken(token), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    reply.clearCookie(COOKIE, { path: "/" });
    return reply.code(204).send();
  });

  app.get("/api/v1/auth/me", async (request, reply) => {
    const user = await getSessionUser(db, request);
    if (!user) return reply.code(401).send({ code: "UNAUTHENTICATED", message: "Entre na sua conta para continuar." });
    const memberships = await db.workspaceMember.findMany({
      where: { userId: user.id },
      select: { role: true, workspace: { select: { id: true, name: true, timezone: true } } },
      orderBy: { createdAt: "asc" },
    });
    return reply.send({ user, workspaces: memberships.map(item => ({ ...item.workspace, role: item.role })) });
  });

  app.post("/api/v1/workspaces", async (request, reply) => {
    if (!rejectForeignOrigin(request, reply, options.appUrl, options.production)) return;
    const user = await getSessionUser(db, request);
    if (!user) return reply.code(401).send({ code: "UNAUTHENTICATED", message: "Entre na sua conta para continuar." });
    const input = CreateWorkspace.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ code: "INVALID_INPUT", message: "Confira o nome e o fuso horário." });
    try {
      new Intl.DateTimeFormat("pt-BR", { timeZone: input.data.timezone });
    } catch {
      return reply.code(400).send({ code: "INVALID_TIMEZONE", message: "Informe um fuso horário IANA válido." });
    }
    const workspace = await db.workspace.create({
      data: {
        name: input.data.name,
        timezone: input.data.timezone,
        members: { create: { userId: user.id, role: "OWNER" } },
      },
      select: { id: true, name: true, timezone: true },
    });
    return reply.code(201).send({ ...workspace, role: "OWNER" });
  });
}
