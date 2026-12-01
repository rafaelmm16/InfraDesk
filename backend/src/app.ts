import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import type { WebSocket } from "ws";
import { ZodError } from "zod";
import { DomainRuleError, InfraDeskStore, type SeedMode } from "./db.ts";
import {
  AdminResetPasswordSchema,
  AdSyncBatchSchema,
  AssetCreateSchema,
  AssetUpdateSchema,
  ChangePasswordSchema,
  DatabaseResetSchema,
  LoginSchema,
  TelemetryIngestSchema,
  TicketCommentCreateSchema,
  TicketCreateSchema,
  TicketUpdateSchema,
  UserCreateSchema,
  UserUpdateSchema,
} from "./schemas.ts";
import { signJwt, verifyJwt, type JwtClaims } from "./security.ts";
import type { Role, User, WsEvent } from "./types.ts";

declare module "fastify" {
  interface FastifyRequest {
    authUser?: JwtClaims;
    currentUserRecord?: User;
  }
}

export interface AppConfig {
  dbPath?: string;
  jwtSecret?: string;
  agentApiKey?: string;
  seed?: SeedMode;
  logger?: boolean;
}

export async function buildApp(config: AppConfig = {}): Promise<{
  app: FastifyInstance;
  store: InfraDeskStore;
}> {
  const jwtSecret =
    config.jwtSecret || process.env.JWT_SECRET || "infradesk-dev-jwt-secret-change-in-prod";
  const agentApiKey =
    config.agentApiKey || process.env.AGENT_API_KEY || "idk_live_agent_9f8e7d6c5b4a";

  const store = new InfraDeskStore(config.dbPath ?? ":memory:", {
    seed: config.seed ?? true,
  });

  const app = Fastify({ logger: config.logger ?? false });
  await app.register(cors, { origin: true, credentials: true });
  await app.register(websocket);

  const wsClients = new Set<WebSocket>();

  function broadcast(event: WsEvent): void {
    const raw = JSON.stringify(event);
    for (const client of wsClients) {
      if (client.readyState === 1) {
        client.send(raw);
      }
    }
  }

  app.addHook("onClose", async () => {
    for (const client of wsClients) {
      client.close();
    }
    wsClients.clear();
    store.close();
  });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: "VALIDATION_ERROR",
        message: error.issues[0]?.message || "Dados inválidos na requisição.",
        issues: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      });
    }
    if (error instanceof DomainRuleError) {
      return reply.status(error.statusCode).send({
        error: error.code,
        message: error.message,
      });
    }
    const statusCode =
      typeof (error as { statusCode?: number }).statusCode === "number"
        ? (error as { statusCode: number }).statusCode
        : 500;
    const message = error instanceof Error ? error.message : "Erro interno no servidor.";
    return reply.status(statusCode).send({ error: "SERVER_ERROR", message });
  });

  function extractBearerClaims(request: FastifyRequest): JwtClaims | null {
    const header = request.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) return null;
    const token = header.slice("Bearer ".length).trim();
    return verifyJwt(token, jwtSecret);
  }

  async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const claims = extractBearerClaims(request);
    if (!claims) {
      reply.status(401).send({
        error: "UNAUTHORIZED",
        message: "Token JWT ausente, inválido ou expirado.",
      });
      return;
    }

    const dbUser = store.getUserById(claims.sub);
    if (!dbUser) {
      reply.status(401).send({
        error: "UNAUTHORIZED",
        message: "Sessão inválida: conta de usuário não encontrada.",
      });
      return;
    }
    if (!dbUser.active) {
      reply.status(403).send({
        error: "ACCOUNT_DISABLED",
        message: "Sua conta foi desativada pelo administrador.",
      });
      return;
    }

    request.currentUserRecord = dbUser;
    request.authUser = {
      ...claims,
      email: dbUser.email,
      name: dbUser.name,
      role: dbUser.role,
    };
  }

  function requireRoles(allowed: Role[]) {
    return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
      await requireAuth(request, reply);
      if (reply.sent || !request.authUser) return;
      if (!allowed.includes(request.authUser.role)) {
        reply.status(403).send({
          error: "FORBIDDEN",
          message: `Permissão insuficiente. Requer perfil: ${allowed.join(" ou ")}.`,
        });
      }
    };
  }

  async function requireAgentOrTech(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const providedAgentKey = request.headers["x-agent-key"];
    if (typeof providedAgentKey === "string" && providedAgentKey === agentApiKey) {
      request.authUser = {
        sub: "agent",
        email: "agent@infradesk.local",
        name: "InfraDesk Endpoint Agent",
        role: "technician",
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 60,
      };
      return;
    }

    const claims = extractBearerClaims(request);
    if (claims) {
      const dbUser = store.getUserById(claims.sub);
      if (dbUser && dbUser.active && (dbUser.role === "admin" || dbUser.role === "technician")) {
        request.currentUserRecord = dbUser;
        request.authUser = {
          ...claims,
          email: dbUser.email,
          name: dbUser.name,
          role: dbUser.role,
        };
        return;
      }
    }

    reply.status(401).send({
      error: "UNAUTHORIZED_AGENT",
      message: "Forneça um header X-Agent-Key válido ou Bearer token com perfil técnico/admin.",
    });
  }

  // Health & Observability (Prometheus OpenMetrics)
  app.get("/api/health", async () => ({
    status: "ok",
    service: "infradesk-backend",
    timestamp: new Date().toISOString(),
  }));

  app.get("/metrics", async (_req, reply) => {
    const summary = store.getDashboardSummary();
    const lines = [
      "# HELP infradesk_endpoints_total Total managed endpoints by status",
      "# TYPE infradesk_endpoints_total gauge",
      `infradesk_endpoints_total{status="online"} ${summary.fleet.online}`,
      `infradesk_endpoints_total{status="idle"} ${summary.fleet.idle}`,
      `infradesk_endpoints_total{status="warning"} ${summary.fleet.warning}`,
      `infradesk_endpoints_total{status="offline"} ${summary.fleet.offline}`,
      `infradesk_endpoints_total{status="maintenance"} ${summary.fleet.maintenance}`,
      "# HELP infradesk_fleet_cpu_avg_percent Average CPU usage across endpoints",
      "# TYPE infradesk_fleet_cpu_avg_percent gauge",
      `infradesk_fleet_cpu_avg_percent ${summary.fleet.avgCpuPercent}`,
      "# HELP infradesk_tickets_active_total Active ITSM tickets",
      "# TYPE infradesk_tickets_active_total gauge",
      `infradesk_tickets_active_total ${summary.tickets.totalActive}`,
      "# HELP infradesk_sla_compliance_percent SLA compliance percentage",
      "# TYPE infradesk_sla_compliance_percent gauge",
      `infradesk_sla_compliance_percent ${summary.tickets.slaCompliancePercent}`,
    ];
    reply.header("content-type", "text/plain; version=0.0.4; charset=utf-8");
    return lines.join("\n") + "\n";
  });

  // Real-Time WebSocket Stream
  app.get("/api/ws", { websocket: true }, (socket) => {
    wsClients.add(socket);
    socket.on("close", () => {
      wsClients.delete(socket);
    });
  });

  // Authentication & Session Management
  app.get("/api/auth/quick-accounts", async () => ({
    accounts: store.listQuickLoginAccounts(),
  }));

  app.post("/api/auth/login", async (request, reply) => {
    const body = LoginSchema.parse(request.body);
    const result = store.authenticateUserResult(body.email, body.password);

    if (result.status === "disabled") {
      return reply.status(403).send({
        error: "ACCOUNT_DISABLED",
        message: "Esta conta de usuário está desativada. Contate o administrador.",
      });
    }

    if (result.status === "invalid") {
      return reply.status(401).send({
        error: "INVALID_CREDENTIALS",
        message: "E-mail ou senha inválidos.",
      });
    }

    const { user } = result;
    const token = signJwt(
      { sub: user.id, email: user.email, name: user.name, role: user.role },
      jwtSecret
    );

    store.recordAudit({
      actorName: user.name,
      actorEmail: user.email,
      actorRole: user.role,
      action: "USER_LOGIN",
      entityType: "auth",
      entityId: user.id,
      summary: `Sessão autenticada via JWT (${user.role}).`,
      ipAddress: request.ip,
    });

    return { token, user };
  });

  app.get("/api/auth/me", { preHandler: [requireAuth] }, async (request) => ({
    user: request.currentUserRecord!,
  }));

  app.post("/api/auth/change-password", { preHandler: [requireAuth] }, async (request) => {
    const body = ChangePasswordSchema.parse(request.body);
    const actor = request.currentUserRecord!;
    store.changeUserPassword(actor.id, body.currentPassword, body.newPassword);

    store.recordAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "USER_PASSWORD_CHANGED",
      entityType: "auth",
      entityId: actor.id,
      summary: "Usuário alterou a própria senha de acesso.",
      ipAddress: request.ip,
    });

    return { ok: true, message: "Senha atualizada com sucesso." };
  });

  // Users & RBAC Administration
  app.get("/api/users", { preHandler: [requireAuth] }, async (request) => {
    const actor = request.currentUserRecord!;
    if (actor.role === "requester") {
      return { users: [actor] };
    }
    const query = request.query as { role?: string; active?: string; search?: string };
    return { users: store.listUsers(query) };
  });

  app.post(
    "/api/users",
    { preHandler: [requireRoles(["admin"])] },
    async (request, reply) => {
      const input = UserCreateSchema.parse(request.body);
      const created = store.createUser(input);
      const actor = request.authUser!;

      store.recordAudit({
        actorName: actor.name,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "USER_CREATED",
        entityType: "user",
        entityId: created.id,
        summary: `Usuário ${created.name} (${created.email}) criado com perfil ${created.role}.`,
        ipAddress: request.ip,
      });

      broadcast({
        type: "user.updated",
        timestamp: new Date().toISOString(),
        payload: { userId: created.id },
      });

      return reply.status(201).send({ user: created });
    }
  );

  app.patch(
    "/api/users/:id",
    { preHandler: [requireRoles(["admin"])] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const patch = UserUpdateSchema.parse(request.body);
      const actor = request.authUser!;
      const before = store.getUserById(id);
      if (!before) {
        return reply.status(404).send({ error: "NOT_FOUND", message: "Usuário não encontrado." });
      }

      const updated = store.updateUser(id, patch, actor.sub);
      if (!updated) {
        return reply.status(404).send({ error: "NOT_FOUND", message: "Usuário não encontrado." });
      }

      let action = "USER_UPDATED";
      let summary = `Cadastro de ${updated.name} atualizado (perfil: ${updated.role}, setor: ${updated.department}).`;
      if (before.active !== updated.active) {
        action = updated.active ? "USER_ACTIVATED" : "USER_DEACTIVATED";
        summary = updated.active
          ? `Conta de ${updated.name} (${updated.email}) reativada.`
          : `Conta de ${updated.name} (${updated.email}) desativada.`;
      }

      store.recordAudit({
        actorName: actor.name,
        actorEmail: actor.email,
        actorRole: actor.role,
        action,
        entityType: "user",
        entityId: updated.id,
        summary,
        ipAddress: request.ip,
      });

      broadcast({
        type: "user.updated",
        timestamp: new Date().toISOString(),
        payload: { userId: updated.id },
      });

      return { user: updated };
    }
  );

  app.post(
    "/api/users/:id/reset-password",
    { preHandler: [requireRoles(["admin"])] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = AdminResetPasswordSchema.parse(request.body);
      const updated = store.adminResetUserPassword(id, body.newPassword);
      if (!updated) {
        return reply.status(404).send({ error: "NOT_FOUND", message: "Usuário não encontrado." });
      }

      const actor = request.authUser!;
      store.recordAudit({
        actorName: actor.name,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "USER_PASSWORD_RESET",
        entityType: "user",
        entityId: updated.id,
        summary: `Senha de acesso redefinida pelo administrador para ${updated.name} (${updated.email}).`,
        ipAddress: request.ip,
      });

      return { ok: true, user: updated };
    }
  );

  app.delete(
    "/api/users/:id",
    { preHandler: [requireRoles(["admin"])] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const actor = request.authUser!;
      const removed = store.deleteUser(id, actor.sub);
      if (!removed) {
        return reply.status(404).send({ error: "NOT_FOUND", message: "Usuário não encontrado." });
      }

      store.recordAudit({
        actorName: actor.name,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "USER_DELETED",
        entityType: "user",
        entityId: id,
        summary: `Usuário ${removed.name} (${removed.email}) removido do sistema.`,
        ipAddress: request.ip,
      });

      broadcast({
        type: "user.updated",
        timestamp: new Date().toISOString(),
        payload: { userId: id },
      });

      return reply.status(204).send();
    }
  );

  // Database Reset Endpoint (Admin Only)
  app.post(
    "/api/admin/reset-database",
    { preHandler: [requireRoles(["admin"])] },
    async (request) => {
      const body = DatabaseResetSchema.parse(request.body ?? {});
      const actor = request.authUser!;
      const { mode, adminUser } = store.resetDatabase(body.mode);

      store.recordAudit({
        actorName: actor.name,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "DATABASE_RESET",
        entityType: "system",
        entityId: mode,
        summary:
          mode === "clean"
            ? "Banco de dados resetado (dados de teste removidos; mantida apenas conta Admin padrão)."
            : "Banco de dados resetado e repopulado com conjunto de demonstração.",
        ipAddress: request.ip,
      });

      const token = signJwt(
        {
          sub: adminUser.id,
          email: adminUser.email,
          name: adminUser.name,
          role: adminUser.role,
        },
        jwtSecret
      );

      broadcast({
        type: "asset.synced",
        timestamp: new Date().toISOString(),
        payload: { reset: true, mode },
      });

      return { mode, user: adminUser, token };
    }
  );

  // Executive & Operational Dashboard Summary
  app.get(
    "/api/dashboard/summary",
    { preHandler: [requireRoles(["admin", "technician", "viewer"])] },
    async () => store.getDashboardSummary()
  );

  // CMDB Assets & Active Directory Sync
  app.get("/api/assets", { preHandler: [requireAuth] }, async (request) => {
    const query = request.query as { status?: string; adOu?: string; search?: string };
    return { assets: store.listAssets(query) };
  });

  app.get(
    "/api/assets/:id",
    { preHandler: [requireRoles(["admin", "technician", "viewer"])] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const asset = store.getAssetById(id);
      if (!asset) {
        return reply.status(404).send({ error: "NOT_FOUND", message: "Ativo não encontrado." });
      }
      const telemetry = store.listAssetTelemetry(id, 24);
      const tickets = store.listTickets({ assetId: id });
      return { asset, telemetry, tickets };
    }
  );

  app.post(
    "/api/assets",
    { preHandler: [requireRoles(["admin", "technician"])] },
    async (request, reply) => {
      const input = AssetCreateSchema.parse(request.body);
      try {
        const asset = store.createAsset(input);
        const actor = request.authUser!;
        store.recordAudit({
          actorName: actor.name,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: "ASSET_CREATED",
          entityType: "asset",
          entityId: asset.id,
          summary: `Ativo ${asset.hostname} (${asset.assetTag}) cadastrado em ${asset.adOu}.`,
          ipAddress: request.ip,
        });
        return reply.status(201).send({ asset });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "";
        if (msg.includes("UNIQUE")) {
          return reply.status(409).send({
            error: "CONFLICT",
            message: "Já existe um ativo com este hostname ou patrimônio.",
          });
        }
        throw err;
      }
    }
  );

  app.patch(
    "/api/assets/:id",
    { preHandler: [requireRoles(["admin", "technician"])] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const patch = AssetUpdateSchema.parse(request.body);
      const asset = store.updateAsset(id, patch);
      if (!asset) {
        return reply.status(404).send({ error: "NOT_FOUND", message: "Ativo não encontrado." });
      }
      const actor = request.authUser!;
      store.recordAudit({
        actorName: actor.name,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "ASSET_UPDATED",
        entityType: "asset",
        entityId: asset.id,
        summary: `Inventário atualizado para ${asset.hostname} (status: ${asset.status}).`,
        ipAddress: request.ip,
      });
      return { asset };
    }
  );

  app.delete(
    "/api/assets/:id",
    { preHandler: [requireRoles(["admin"])] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const existing = store.getAssetById(id);
      if (!existing) {
        return reply.status(404).send({ error: "NOT_FOUND", message: "Ativo não encontrado." });
      }
      store.deleteAsset(id);
      const actor = request.authUser!;
      store.recordAudit({
        actorName: actor.name,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "ASSET_DELETED",
        entityType: "asset",
        entityId: id,
        summary: `Ativo ${existing.hostname} removido do CMDB.`,
        ipAddress: request.ip,
      });
      return reply.status(204).send();
    }
  );

  app.post("/api/assets/sync-ad", { preHandler: [requireAgentOrTech] }, async (request) => {
    const batch = AdSyncBatchSchema.parse(request.body);
    const result = store.syncActiveDirectoryBatch(batch);
    const actor = request.authUser!;
    store.recordAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "AD_OU_SYNC",
      entityType: "ad_sync",
      entityId: batch.domain,
      summary: `Sincronização Active Directory (${batch.domain}): ${result.created} criados, ${result.updated} atualizados.`,
      ipAddress: request.ip,
    });
    broadcast({
      type: "asset.synced",
      timestamp: new Date().toISOString(),
      payload: { created: result.created, updated: result.updated },
    });
    return result;
  });

  // Endpoint Telemetry Ingestion (Idlewatch v2 Engine)
  app.post(
    "/api/telemetry/ingest",
    { preHandler: [requireAgentOrTech] },
    async (request, reply) => {
      const payload = TelemetryIngestSchema.parse(request.body);
      const result = store.ingestTelemetry(payload);

      if (result.autoTicket) {
        store.recordAudit({
          actorName: "InfraDesk Telemetry Engine",
          actorEmail: "telemetry@infradesk.local",
          actorRole: "system",
          action: "AUTO_TICKET_TRIGGERED",
          entityType: "ticket",
          entityId: result.autoTicket.id,
          summary: `Chamado automático ${result.autoTicket.code} aberto por saturação em ${result.asset.hostname}.`,
          ipAddress: request.ip,
        });
        broadcast({
          type: "ticket.created",
          timestamp: new Date().toISOString(),
          payload: result.autoTicket,
        });
      }

      broadcast({
        type: "telemetry.ingested",
        timestamp: new Date().toISOString(),
        payload: { asset: result.asset, sample: result.sample },
      });

      return reply.status(201).send(result);
    }
  );

  // ITSM Service Desk & SLA Engine
  app.get("/api/tickets", { preHandler: [requireAuth] }, async (request) => {
    const actor = request.currentUserRecord!;
    const query = request.query as {
      status?: string;
      priority?: string;
      assetId?: string;
      search?: string;
    };

    const tickets = store.listTickets({
      ...query,
      ...(actor.role === "requester"
        ? { requesterOnly: { userId: actor.id, userName: actor.name } }
        : {}),
    });
    return { tickets };
  });

  app.get("/api/tickets/:id", { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const actor = request.currentUserRecord!;
    const ticket = store.getTicketById(id);
    if (!ticket) {
      return reply.status(404).send({ error: "NOT_FOUND", message: "Chamado não encontrado." });
    }

    if (
      actor.role === "requester" &&
      !store.canRequesterAccessTicket(ticket, { id: actor.id, name: actor.name })
    ) {
      return reply.status(403).send({
        error: "FORBIDDEN",
        message: "Você só pode visualizar chamados abertos pela sua conta.",
      });
    }

    const includeInternal = actor.role !== "requester";
    const comments = store.listTicketComments(id, includeInternal);
    return { ticket, comments };
  });

  app.post(
    "/api/tickets",
    { preHandler: [requireRoles(["admin", "technician", "requester"])] },
    async (request, reply) => {
      const input = TicketCreateSchema.parse(request.body);
      const actor = request.currentUserRecord!;

      const isRequester = actor.role === "requester";
      const requesterName = isRequester
        ? actor.name
        : input.requesterName?.trim() || actor.name;
      const requesterDepartment = isRequester
        ? actor.department
        : input.requesterDepartment?.trim() || actor.department;
      const requesterId =
        isRequester || requesterName.toLowerCase() === actor.name.toLowerCase()
          ? actor.id
          : null;

      const ticket = store.createTicket({
        title: input.title,
        description: input.description,
        category: isRequester && input.category === "telemetry_alert" ? "hardware" : input.category,
        priority: input.priority,
        assetId: input.assetId ?? null,
        requesterId,
        requesterName,
        requesterDepartment,
        assigneeId: isRequester ? null : input.assigneeId ?? null,
      });

      store.recordAudit({
        actorName: actor.name,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "TICKET_CREATED",
        entityType: "ticket",
        entityId: ticket.id,
        summary: `Chamado ${ticket.code} (${ticket.priority}) criado: "${ticket.title}".`,
        ipAddress: request.ip,
      });
      broadcast({
        type: "ticket.created",
        timestamp: new Date().toISOString(),
        payload: ticket,
      });
      return reply.status(201).send({ ticket });
    }
  );

  app.patch(
    "/api/tickets/:id",
    { preHandler: [requireRoles(["admin", "technician"])] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const patch = TicketUpdateSchema.parse(request.body);
      const ticket = store.updateTicket(id, patch);
      if (!ticket) {
        return reply.status(404).send({ error: "NOT_FOUND", message: "Chamado não encontrado." });
      }
      const actor = request.authUser!;
      store.recordAudit({
        actorName: actor.name,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "TICKET_UPDATED",
        entityType: "ticket",
        entityId: ticket.id,
        summary: `Chamado ${ticket.code} atualizado (status: ${ticket.status}, prioridade: ${ticket.priority}).`,
        ipAddress: request.ip,
      });
      broadcast({
        type: "ticket.updated",
        timestamp: new Date().toISOString(),
        payload: ticket,
      });
      return { ticket };
    }
  );

  app.post(
    "/api/tickets/:id/comments",
    { preHandler: [requireRoles(["admin", "technician", "requester"])] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const actor = request.currentUserRecord!;
      const existing = store.getTicketById(id);
      if (!existing) {
        return reply.status(404).send({ error: "NOT_FOUND", message: "Chamado não encontrado." });
      }

      if (
        actor.role === "requester" &&
        !store.canRequesterAccessTicket(existing, { id: actor.id, name: actor.name })
      ) {
        return reply.status(403).send({
          error: "FORBIDDEN",
          message: "Você só pode comentar nos seus próprios chamados.",
        });
      }

      const body = TicketCommentCreateSchema.parse(request.body);
      const comment = store.addTicketComment({
        ticketId: id,
        authorName: actor.name,
        authorRole: actor.role,
        body: body.body,
        internal: actor.role === "requester" ? false : body.internal,
      });
      return reply.status(201).send({ comment });
    }
  );

  // Governance & Audit Trail
  app.get(
    "/api/audit-logs",
    { preHandler: [requireRoles(["admin", "technician", "viewer"])] },
    async (request) => {
      const query = request.query as { limit?: string };
      const limit = Math.min(200, Math.max(10, Number(query.limit) || 60));
      return { logs: store.listAuditLogs(limit) };
    }
  );

  return { app, store };
}
