import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildApp } from "../src/app.ts";
import { hashPassword, signJwt, verifyJwt, verifyPassword } from "../src/security.ts";
import { computeSlaDueAt, evaluateSla } from "../src/sla.ts";

describe("Security & SLA Core Primitives", () => {
  it("hashes and verifies passwords with scrypt timing-safe check", () => {
    const hash = hashPassword("StrongPass#2026");
    assert.equal(verifyPassword("StrongPass#2026", hash), true);
    assert.equal(verifyPassword("WrongPass", hash), false);
  });

  it("signs and verifies HS256 JWT tokens and rejects tampered tokens", () => {
    const secret = "unit-test-secret";
    const token = signJwt(
      { sub: "u1", email: "rafael@test.dev", name: "Rafael", role: "admin" },
      secret,
      300
    );
    const decoded = verifyJwt(token, secret);
    assert.ok(decoded);
    assert.equal(decoded.role, "admin");
    assert.equal(verifyJwt(`${token}tampered`, secret), null);
    assert.equal(verifyJwt(token, "wrong-secret"), null);
  });

  it("evaluates SLA states accurately across lifecycle", () => {
    const created = new Date("2026-11-27T10:00:00.000Z");
    const due = computeSlaDueAt("critical", created); // +2h -> 12:00

    const onTrack = evaluateSla(
      {
        priority: "critical",
        status: "open",
        createdAt: created.toISOString(),
        slaDueAt: due,
        resolvedAt: null,
      },
      new Date("2026-11-27T10:30:00.000Z")
    );
    assert.equal(onTrack.slaState, "on_track");

    const atRisk = evaluateSla(
      {
        priority: "critical",
        status: "in_progress",
        createdAt: created.toISOString(),
        slaDueAt: due,
        resolvedAt: null,
      },
      new Date("2026-11-27T11:40:00.000Z") // 20m remaining out of 120m (<25%)
    );
    assert.equal(atRisk.slaState, "at_risk");

    const breached = evaluateSla(
      {
        priority: "critical",
        status: "open",
        createdAt: created.toISOString(),
        slaDueAt: due,
        resolvedAt: null,
      },
      new Date("2026-11-27T12:15:00.000Z")
    );
    assert.equal(breached.slaState, "breached");
  });
});

describe("InfraDesk Fastify API, RBAC, Users, Telemetry & AD Sync", () => {
  it("initializes clean production database with only 1 admin account and zero fake data", async () => {
    const { app, store } = await buildApp({
      dbPath: ":memory:",
      jwtSecret: "test-jwt",
      agentApiKey: "test-agent-key",
      seed: "admin_only",
    });

    assert.equal(store.listUsers().length, 1);
    assert.equal(store.listAssets().length, 0);
    assert.equal(store.listTickets().length, 0);

    const adminLogin = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "admin@infradesk.dev", password: "Admin@2026" },
    });
    assert.equal(adminLogin.statusCode, 200);
    const { user } = adminLogin.json<{ user: { role: string; lastLoginAt: string | null } }>();
    assert.equal(user.role, "admin");
    assert.ok(user.lastLoginAt);

    await app.close();
  });

  it("enforces JWT authentication and RBAC write restrictions for viewer role", async () => {
    const { app } = await buildApp({
      dbPath: ":memory:",
      jwtSecret: "test-jwt",
      agentApiKey: "test-agent-key",
      seed: true,
    });

    // Unauthenticated request -> 401
    const unauth = await app.inject({ method: "GET", url: "/api/assets" });
    assert.equal(unauth.statusCode, 401);

    // Login as viewer (auditor)
    const viewerLogin = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "auditor@infradesk.dev", password: "Audit@2026" },
    });
    assert.equal(viewerLogin.statusCode, 200);
    const { token: viewerToken } = viewerLogin.json<{ token: string }>();

    // Viewer can read summary & assets
    const readSummary = await app.inject({
      method: "GET",
      url: "/api/dashboard/summary",
      headers: { authorization: `Bearer ${viewerToken}` },
    });
    assert.equal(readSummary.statusCode, 200);

    // Viewer CANNOT create tickets -> 403 FORBIDDEN
    const forbiddenCreate = await app.inject({
      method: "POST",
      url: "/api/tickets",
      headers: { authorization: `Bearer ${viewerToken}` },
      payload: {
        title: "Teste sem permissao",
        description: "Tentativa bloqueada pelo RBAC",
        category: "security",
        priority: "medium",
        requesterName: "Auditor",
        requesterDepartment: "Compliance",
      },
    });
    assert.equal(forbiddenCreate.statusCode, 403);

    await app.close();
  });

  it("supports full user lifecycle, password management, requester isolation, and DB reset", async () => {
    const { app } = await buildApp({
      dbPath: ":memory:",
      jwtSecret: "test-jwt",
      agentApiKey: "test-agent-key",
      seed: "admin_only",
    });

    const adminAuth = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "admin@infradesk.dev", password: "Admin@2026" },
    });
    const { token: adminToken, user: adminUser } = adminAuth.json<{
      token: string;
      user: { id: string };
    }>();

    // Prevent deactivating last active admin / own account
    const selfDisable = await app.inject({
      method: "PATCH",
      url: `/api/users/${adminUser.id}`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { active: false },
    });
    assert.equal(selfDisable.statusCode, 400);

    // Admin creates a requester (colaborador) and a technician
    const createReqRes = await app.inject({
      method: "POST",
      url: "/api/users",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        name: "João Colaborador",
        email: "joao@empresa.com.br",
        password: "Senha@123",
        role: "requester",
        department: "Comercial",
        jobTitle: "Executivo de Contas",
      },
    });
    assert.equal(createReqRes.statusCode, 201);
    const requesterUser = createReqRes.json<{ user: { id: string; role: string } }>().user;
    assert.equal(requesterUser.role, "requester");

    // Duplicate email -> 409
    const dupRes = await app.inject({
      method: "POST",
      url: "/api/users",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        name: "Outro João",
        email: "joao@empresa.com.br",
        password: "Senha@123",
        role: "viewer",
        department: "TI",
      },
    });
    assert.equal(dupRes.statusCode, 409);

    // Login as requester
    const reqLogin = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "joao@empresa.com.br", password: "Senha@123" },
    });
    assert.equal(reqLogin.statusCode, 200);
    const { token: reqToken } = reqLogin.json<{ token: string }>();

    // Requester opens their own ticket
    const reqTicketCreate = await app.inject({
      method: "POST",
      url: "/api/tickets",
      headers: { authorization: `Bearer ${reqToken}` },
      payload: {
        title: "Erro ao conectar na VPN corporativa",
        description: "Cliente VPN apresenta falha de certificado ao iniciar sessão.",
        category: "network",
        priority: "high",
      },
    });
    assert.equal(reqTicketCreate.statusCode, 201);
    const ownTicketId = reqTicketCreate.json<{ ticket: { id: string } }>().ticket.id;

    // Admin opens an internal ticket for another sector
    const otherTicketCreate = await app.inject({
      method: "POST",
      url: "/api/tickets",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        title: "Manutenção de switch core",
        description: "Atualização de firmware agendada para sábado.",
        category: "network",
        priority: "low",
        requesterName: "Infra TI",
        requesterDepartment: "TI",
      },
    });
    const otherTicketId = otherTicketCreate.json<{ ticket: { id: string } }>().ticket.id;

    // Admin posts an internal comment on requester's ticket
    await app.inject({
      method: "POST",
      url: `/api/tickets/${ownTicketId}/comments`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { body: "Nota interna: checar logs do firewall.", internal: true },
    });

    // Requester only sees their own ticket (1, not 2) and does NOT see internal comments
    const reqTickets = await app.inject({
      method: "GET",
      url: "/api/tickets",
      headers: { authorization: `Bearer ${reqToken}` },
    });
    assert.equal(reqTickets.json<{ tickets: unknown[] }>().tickets.length, 1);

    const reqDetailOwn = await app.inject({
      method: "GET",
      url: `/api/tickets/${ownTicketId}`,
      headers: { authorization: `Bearer ${reqToken}` },
    });
    assert.equal(reqDetailOwn.statusCode, 200);
    assert.equal(reqDetailOwn.json<{ comments: unknown[] }>().comments.length, 0);

    const reqDetailOther = await app.inject({
      method: "GET",
      url: `/api/tickets/${otherTicketId}`,
      headers: { authorization: `Bearer ${reqToken}` },
    });
    assert.equal(reqDetailOther.statusCode, 403);

    // Requester changes their own password
    const changePass = await app.inject({
      method: "POST",
      url: "/api/auth/change-password",
      headers: { authorization: `Bearer ${reqToken}` },
      payload: { currentPassword: "Senha@123", newPassword: "NovaSenha@456" },
    });
    assert.equal(changePass.statusCode, 200);

    // Admin deactivates requester -> existing JWT token is immediately blocked
    const disableRes = await app.inject({
      method: "PATCH",
      url: `/api/users/${requesterUser.id}`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { active: false },
    });
    assert.equal(disableRes.statusCode, 200);

    const blockedReqCall = await app.inject({
      method: "GET",
      url: "/api/tickets",
      headers: { authorization: `Bearer ${reqToken}` },
    });
    assert.equal(blockedReqCall.statusCode, 403);

    // Admin resets database to clean state
    const resetRes = await app.inject({
      method: "POST",
      url: "/api/admin/reset-database",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { mode: "clean" },
    });
    assert.equal(resetRes.statusCode, 200);
    const { token: freshToken } = resetRes.json<{ token: string }>();

    const usersAfterReset = await app.inject({
      method: "GET",
      url: "/api/users",
      headers: { authorization: `Bearer ${freshToken}` },
    });
    assert.equal(usersAfterReset.json<{ users: unknown[] }>().users.length, 1);

    await app.close();
  });

  it("ingests agent telemetry with X-Agent-Key and triggers automatic SLA ticket on critical load", async () => {
    const { app } = await buildApp({
      dbPath: ":memory:",
      jwtSecret: "test-jwt",
      agentApiKey: "test-agent-key",
      seed: false,
    });

    const ingestRes = await app.inject({
      method: "POST",
      url: "/api/telemetry/ingest",
      headers: { "x-agent-key": "test-agent-key" },
      payload: {
        hostname: "wks-test-99",
        adOu: "OU=TI,DC=corp,DC=local",
        department: "TI",
        ipAddress: "10.0.0.99",
        cpuPercent: 96.4,
        ramPercent: 88.0,
        diskPercent: 95.2,
        idleMinutes: 0,
        uptimeHours: 12.5,
        loggedUser: "rafael.merlo",
        topProcesses: ["node", "docker"],
      },
    });

    assert.equal(ingestRes.statusCode, 201);
    const body = ingestRes.json<{
      asset: { hostname: string; status: string };
      autoTicket: { code: string; priority: string } | null;
    }>();

    assert.equal(body.asset.hostname, "WKS-TEST-99");
    assert.equal(body.asset.status, "warning");
    assert.ok(body.autoTicket, "Expected automatic critical SLA ticket to be created");
    assert.equal(body.autoTicket.priority, "critical");

    const metricsRes = await app.inject({ method: "GET", url: "/metrics" });
    assert.equal(metricsRes.statusCode, 200);
    assert.match(metricsRes.body, /infradesk_endpoints_total\{status="warning"\} 1/);

    await app.close();
  });

  it("performs idempotent Active Directory OU batch synchronization", async () => {
    const { app } = await buildApp({
      dbPath: ":memory:",
      jwtSecret: "test-jwt",
      agentApiKey: "test-agent-key",
      seed: false,
    });

    const batchPayload = {
      domain: "corp.infradesk.local",
      computers: [
        {
          hostname: "WKS-AD-01",
          adOu: "OU=Financeiro,DC=corp,DC=local",
          department: "Financeiro",
          ipAddress: "10.20.0.10",
          osName: "Windows 11 Pro",
          osVersion: "24H2",
          cpuModel: "Intel Core i5",
          ramTotalGb: 16,
          diskTotalGb: 512,
          loggedUser: "ana.silva",
        },
      ],
    };

    const firstSync = await app.inject({
      method: "POST",
      url: "/api/assets/sync-ad",
      headers: { "x-agent-key": "test-agent-key" },
      payload: batchPayload,
    });
    assert.equal(firstSync.statusCode, 200);
    assert.equal(firstSync.json<{ created: number; updated: number }>().created, 1);

    const secondSync = await app.inject({
      method: "POST",
      url: "/api/assets/sync-ad",
      headers: { "x-agent-key": "test-agent-key" },
      payload: batchPayload,
    });
    assert.equal(secondSync.statusCode, 200);
    assert.equal(secondSync.json<{ created: number; updated: number }>().updated, 1);

    await app.close();
  });
});
