"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  Database,
  Download,
  KeyRound,
  LogOut,
  Menu,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  Sun,
  Terminal,
  TicketCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AssetDetailModal } from "@/components/AssetDetailModal";
import { LoginScreen } from "@/components/LoginScreen";
import { CreateTicketModal, TicketDetailModal } from "@/components/TicketModal";
import {
  AdminResetPasswordModal,
  ChangePasswordModal,
  DatabaseResetModal,
  UserFormModal,
} from "@/components/UserModal";
import { apiClient } from "@/lib/api";
import type {
  Asset,
  AssetStatus,
  AuditLog,
  DashboardSummary,
  Role,
  SlaState,
  TelemetrySample,
  Ticket,
  TicketComment,
  TicketPriority,
  TicketStatus,
  User,
} from "@/lib/types";

type NavSection = "overview" | "endpoints" | "tickets" | "users" | "governance";

const SECTION_TITLE: Record<NavSection, string> = {
  overview: "NOC_OVERVIEW // TELEMETRIA & TOPOLOGIA AD",
  endpoints: "CMDB_NODES // INVENTÁRIO & ACTIVE DIRECTORY",
  tickets: "ITSM_QUEUE // INCIDENTES & MOTOR DE SLA",
  users: "IAM_DIRECTORY // USUÁRIOS & CONTROLE RBAC",
  governance: "SYSLOG_STREAM // AUDITORIA & AGENTES DE COLETA",
};

const STATUS_META: Record<AssetStatus, { label: string; tag: string; dot: string; badge: string }> = {
  online: {
    label: "ONLINE",
    tag: "UP",
    dot: "bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.7)]",
    badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
  idle: {
    label: "IDLE",
    tag: "IDLE",
    dot: "bg-amber-500",
    badge: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
  warning: {
    label: "ALERTA",
    tag: "CRIT",
    dot: "bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.85)]",
    badge: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400 font-semibold",
  },
  offline: {
    label: "OFFLINE",
    tag: "DOWN",
    dot: "bg-slate-400",
    badge: "border-slate-500/30 bg-slate-500/10 text-[var(--ink-muted)]",
  },
  maintenance: {
    label: "MANUT.",
    tag: "MAINT",
    dot: "bg-sky-500",
    badge: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400",
  },
};

const ROLE_META: Record<Role, { label: string; tag: string; cls: string }> = {
  admin: {
    label: "Administrador",
    tag: "ROOT / ADMIN",
    cls: "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-400",
  },
  technician: {
    label: "Técnico N2",
    tag: "NOC / TECH N2",
    cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  },
  requester: {
    label: "Solicitante",
    tag: "REQUESTER",
    cls: "border-slate-500/40 bg-slate-500/10 text-[var(--ink-secondary)]",
  },
  viewer: {
    label: "Auditoria",
    tag: "AUDIT / RO",
    cls: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
};

const PRIORITY_META: Record<TicketPriority, { label: string; cls: string; bar: string }> = {
  critical: {
    label: "P1 · CRÍTICA",
    cls: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400 font-semibold",
    bar: "border-l-red-500",
  },
  high: {
    label: "P2 · ALTA",
    cls: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
    bar: "border-l-amber-500",
  },
  medium: {
    label: "P3 · MÉDIA",
    cls: "border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-400",
    bar: "border-l-sky-500",
  },
  low: {
    label: "P4 · BAIXA",
    cls: "border-slate-500/30 bg-slate-500/10 text-[var(--ink-secondary)]",
    bar: "border-l-slate-500",
  },
};

const STATUS_LABEL: Record<TicketStatus, string> = {
  open: "OPEN",
  in_progress: "IN_PROGRESS",
  waiting_user: "WAITING",
  resolved: "RESOLVED",
  closed: "CLOSED",
};

const SLA_STYLE: Record<SlaState, { text: string; badge: string; label: string }> = {
  on_track: {
    text: "text-[var(--ink-secondary)]",
    badge: "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]",
    label: "OK",
  },
  at_risk: {
    text: "text-amber-600 dark:text-amber-400 font-medium",
    badge: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400 font-medium",
    label: "RISCO",
  },
  breached: {
    text: "text-red-600 dark:text-red-400 font-semibold",
    badge: "border-red-500/45 bg-red-500/15 text-red-600 dark:text-red-400 font-semibold",
    label: "BREACH",
  },
  met: {
    text: "text-emerald-600 dark:text-emerald-400",
    badge: "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    label: "MET",
  },
};

const KANBAN_COLUMNS: Array<{ status: TicketStatus; title: string; code: string }> = [
  { status: "open", title: "Fila Aberta", code: "OPEN" },
  { status: "in_progress", title: "Em Atendimento", code: "EXEC" },
  { status: "waiting_user", title: "Aguardando Usuário", code: "WAIT" },
  { status: "resolved", title: "Resolvidos", code: "DONE" },
];

function formatMinutes(mins: number): string {
  const abs = Math.abs(mins);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  const txt = h > 0 ? `${h}h${m > 0 ? `${m}m` : ""}` : `${m}m`;
  return mins < 0 ? `-${txt}` : txt;
}

function shortOu(adOu: string): string {
  const first = adOu.split(",")[0] || adOu;
  return first.replace(/^OU=/i, "");
}

function ResourceMeter({ value, warnAt = 75, critAt = 90 }: { value: number; warnAt?: number; critAt?: number }) {
  const clamped = Math.min(100, Math.max(0, value));
  const barColor =
    clamped >= critAt
      ? "bg-red-500"
      : clamped >= warnAt
        ? "bg-amber-500"
        : "bg-sky-500";
  const textColor =
    clamped >= critAt
      ? "font-semibold text-red-600 dark:text-red-400"
      : clamped >= warnAt
        ? "text-amber-600 dark:text-amber-400"
        : "text-[var(--ink-primary)]";

  return (
    <div className="inline-flex items-center justify-end gap-2">
      <div className="hidden h-1.5 w-14 overflow-hidden bg-slate-500/20 sm:block">
        <div className={`h-full ${barColor}`} style={{ width: `${clamped}%` }} />
      </div>
      <span className={`tabular w-11 text-right font-[family-name:var(--font-mono)] text-[11.5px] ${textColor}`}>
        {value.toFixed(1)}%
      </span>
    </div>
  );
}

export default function InfraDeskConsolePage() {
  const [section, setSection] = useState<NavSection>("overview");
  const [ticketView, setTicketView] = useState<"table" | "kanban">("table");
  const [darkTheme, setDarkTheme] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [clockText, setClockText] = useState("");

  const [booting, setBooting] = useState(true);
  const [apiOnline, setApiOnline] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const [users, setUsers] = useState<User[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [assetSearch, setAssetSearch] = useState("");
  const [assetOuFilter, setAssetOuFilter] = useState("all");
  const [assetStatusFilter, setAssetStatusFilter] = useState("all");

  const [ticketSearch, setTicketSearch] = useState("");
  const [ticketPriorityFilter, setTicketPriorityFilter] = useState("all");
  const [ticketStatusFilter, setTicketStatusFilter] = useState("all");

  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("all");
  const [userActiveFilter, setUserActiveFilter] = useState("all");

  const [selectedAssetBundle, setSelectedAssetBundle] = useState<{
    asset: Asset;
    telemetry: TelemetrySample[];
    tickets: Ticket[];
  } | null>(null);

  const [selectedTicketBundle, setSelectedTicketBundle] = useState<{
    ticket: Ticket;
    comments: TicketComment[];
  } | null>(null);

  const [createTicketOpen, setCreateTicketOpen] = useState(false);
  const [createTicketAssetId, setCreateTicketAssetId] = useState<string | null>(null);

  const [userFormModalState, setUserFormModalState] = useState<{
    open: boolean;
    editingUser: User | null;
  }>({ open: false, editingUser: null });
  const [resetPasswordTarget, setResetPasswordTarget] = useState<User | null>(null);
  const [changeOwnPasswordOpen, setChangeOwnPasswordOpen] = useState(false);
  const [dbResetModalOpen, setDbResetModalOpen] = useState(false);

  const [notice, setNotice] = useState<{ tone: "normal" | "error"; text: string } | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkTheme);
  }, [darkTheme]);

  useEffect(() => {
    const tick = () => {
      setClockText(
        new Date().toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  const loadWorkspaceData = useCallback(async (user: User) => {
    if (user.role === "requester") {
      const [ast, tkt] = await Promise.all([apiClient.listAssets(), apiClient.listTickets()]);
      setAssets(ast);
      setTickets(tkt);
      setUsers([user]);
      setSummary(null);
      setAuditLogs([]);
      return;
    }

    const [sum, ast, tkt, logs, usr] = await Promise.all([
      apiClient.getSummary(),
      apiClient.listAssets(),
      apiClient.listTickets(),
      apiClient.listAuditLogs(),
      apiClient.listUsers(),
    ]);
    setSummary(sum);
    setAssets(ast);
    setTickets(tkt);
    setAuditLogs(logs);
    setUsers(usr);
  }, []);

  const refreshAll = useCallback(async () => {
    const activeUser = apiClient.getCurrentUser() ?? currentUser;
    if (!activeUser) return;
    try {
      await loadWorkspaceData(activeUser);
    } catch (err) {
      if (!apiClient.getCurrentUser()) {
        setCurrentUser(null);
      }
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Erro ao atualizar dados.",
      });
    }
  }, [currentUser, loadWorkspaceData]);

  useEffect(() => {
    let active = true;
    async function boot() {
      setBooting(true);
      try {
        const session = await apiClient.initializeSession();
        if (!active) return;
        setApiOnline(session.apiOnline);
        setDemoMode(session.demoMode);
        if (session.authenticated && session.user) {
          setCurrentUser(session.user);
          setSection(session.user.role === "requester" ? "tickets" : "overview");
          await loadWorkspaceData(session.user);
        } else {
          setCurrentUser(null);
        }
      } catch {
        apiClient.logout();
        if (active) setCurrentUser(null);
      } finally {
        if (active) setBooting(false);
      }
    }
    void boot();
    return () => {
      active = false;
    };
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (!currentUser || demoMode) return;
    const wsUrl = apiClient.getWebSocketUrl();
    if (!wsUrl) return;
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(wsUrl);
      ws.onmessage = () => {
        void refreshAll();
      };
    } catch {
      // silent fallback
    }
    return () => {
      ws?.close();
    };
  }, [currentUser, demoMode, refreshAll]);

  const handleAuthenticated = async (res: { user: User; demoMode: boolean }) => {
    setDemoMode(res.demoMode);
    setCurrentUser(res.user);
    setNotice(null);
    setSection(res.user.role === "requester" ? "tickets" : "overview");
    try {
      await loadWorkspaceData(res.user);
    } catch (err) {
      if (!apiClient.getCurrentUser()) {
        setCurrentUser(null);
      }
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Erro ao carregar dados iniciais.",
      });
    }
  };

  const handleLogout = () => {
    apiClient.logout();
    setCurrentUser(null);
    setSelectedAssetBundle(null);
    setSelectedTicketBundle(null);
    setNotice(null);
  };

  const distinctOus = useMemo(() => Array.from(new Set(assets.map((a) => a.adOu))), [assets]);

  const filteredAssets = useMemo(() => {
    return assets.filter((a) => {
      if (assetStatusFilter !== "all" && a.status !== assetStatusFilter) return false;
      if (assetOuFilter !== "all" && a.adOu !== assetOuFilter) return false;
      if (assetSearch.trim()) {
        const q = assetSearch.toLowerCase();
        const hit =
          a.hostname.toLowerCase().includes(q) ||
          a.assetTag.toLowerCase().includes(q) ||
          a.loggedUser.toLowerCase().includes(q) ||
          a.ipAddress.toLowerCase().includes(q) ||
          a.department.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [assets, assetStatusFilter, assetOuFilter, assetSearch]);

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (ticketPriorityFilter !== "all" && t.priority !== ticketPriorityFilter) return false;
      if (ticketStatusFilter !== "all" && t.status !== ticketStatusFilter) return false;
      if (ticketSearch.trim()) {
        const q = ticketSearch.toLowerCase();
        const hit =
          t.code.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          t.requesterName.toLowerCase().includes(q) ||
          (t.assetHostname || "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [tickets, ticketPriorityFilter, ticketStatusFilter, ticketSearch]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (userRoleFilter !== "all" && u.role !== userRoleFilter) return false;
      if (userActiveFilter === "active" && !u.active) return false;
      if (userActiveFilter === "inactive" && u.active) return false;
      if (userSearch.trim()) {
        const q = userSearch.toLowerCase();
        const hit =
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.department.toLowerCase().includes(q) ||
          u.jobTitle.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [users, userRoleFilter, userActiveFilter, userSearch]);

  const attentionAssets = useMemo(
    () => assets.filter((a) => a.status === "warning" || a.idleMinutes >= 40),
    [assets]
  );

  const urgentTickets = useMemo(
    () =>
      tickets.filter(
        (t) =>
          t.status !== "resolved" &&
          t.status !== "closed" &&
          (t.priority === "critical" || t.slaState === "at_risk" || t.slaState === "breached")
      ),
    [tickets]
  );

  const isAdmin = currentUser?.role === "admin";
  const isRequester = currentUser?.role === "requester";
  const canOperateInfra = currentUser?.role === "admin" || currentUser?.role === "technician";
  const canCreateTicket = canOperateInfra || isRequester;

  const handleInspectAsset = async (id: string) => {
    try {
      const detail = await apiClient.getAssetDetail(id);
      setSelectedAssetBundle(detail);
    } catch (err) {
      setNotice({ tone: "error", text: err instanceof Error ? err.message : "Falha ao ler ativo." });
    }
  };

  const handleSimulatePulse = async (mode: "healthy" | "critical") => {
    if (!selectedAssetBundle) return;
    setBusyAction(true);
    try {
      const res = await apiClient.simulateTelemetryPulse(selectedAssetBundle.asset, mode);
      await refreshAll();
      const updated = await apiClient.getAssetDetail(selectedAssetBundle.asset.id);
      setSelectedAssetBundle(updated);

      if (res.autoTicket) {
        setNotice({
          tone: "error",
          text: `[AUTO_INCIDENT] Saturação em ${res.asset.hostname} -> protocolo ${res.autoTicket.code} aberto.`,
        });
      } else {
        setNotice({
          tone: "normal",
          text: `[TELEMETRY_OK] Heartbeat recebido de ${res.asset.hostname} (CPU ${res.sample.cpuPercent}% · RAM ${res.sample.ramPercent}%).`,
        });
      }
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Falha ao enviar leitura.",
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleAdSync = async () => {
    setBusyAction(true);
    try {
      const res = await apiClient.triggerAdSync();
      await refreshAll();
      setNotice({
        tone: "normal",
        text: `[AD_LDAP_SYNC] Concluído: ${res.created} nodes adicionados, ${res.updated} reconciliados.`,
      });
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Erro ao sincronizar AD.",
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleInspectTicket = async (id: string) => {
    try {
      const detail = await apiClient.getTicketDetail(id);
      setSelectedTicketBundle(detail);
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Erro ao carregar chamado.",
      });
    }
  };

  const handleToggleUserActive = async (target: User) => {
    try {
      const updated = await apiClient.updateUser(target.id, { active: !target.active });
      await refreshAll();
      setNotice({
        tone: "normal",
        text: updated.active
          ? `[IAM] Conta ${updated.email} reativada.`
          : `[IAM] Conta ${updated.email} revogada/bloqueada.`,
      });
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Erro ao alterar status da conta.",
      });
    }
  };

  const handleDeleteUser = async (target: User) => {
    if (!window.confirm(`Remover permanentemente o usuário ${target.name} (${target.email})?`)) {
      return;
    }
    try {
      await apiClient.deleteUser(target.id);
      await refreshAll();
      setNotice({ tone: "normal", text: `[IAM] Usuário ${target.email} removido.` });
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Erro ao remover usuário.",
      });
    }
  };

  const handleExportCsv = () => {
    const header = [
      "Patrimonio",
      "Hostname",
      "OU",
      "Setor",
      "IP",
      "Usuario",
      "Status",
      "CPU_Pct",
      "RAM_Pct",
      "Disco_Pct",
      "Inativo_Min",
    ];
    const rows = assets.map((a) => [
      a.assetTag,
      a.hostname,
      `"${a.adOu}"`,
      `"${a.department}"`,
      a.ipAddress,
      a.loggedUser,
      a.status,
      a.cpuPercent,
      a.ramPercent,
      a.diskPercent,
      a.idleMinutes,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cmdb-nodes-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const copyCommand = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedCmd(id);
    setTimeout(() => setCopiedCmd(null), 1800);
  };

  if (booting) {
    return (
      <div className="infra-grid-bg flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] font-[family-name:var(--font-mono)] text-xs text-[var(--ink-muted)]">
        <div className="flex items-center gap-2.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5">
          <span className="h-2 w-2 animate-pulse rounded-full bg-sky-500" />
          <span>INIT_CONTROL_PLANE :: VALIDANDO SESSÃO JWT...</span>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginScreen
        apiOnline={apiOnline}
        darkTheme={darkTheme}
        onToggleTheme={() => setDarkTheme((d) => !d)}
        onAuthenticated={(res) => void handleAuthenticated(res)}
      />
    );
  }

  const activeMyTicketsCount = tickets.filter(
    (t) => t.status !== "resolved" && t.status !== "closed"
  ).length;

  const opsNav: Array<{
    id: NavSection;
    label: string;
    icon: React.ReactNode;
    count?: number;
    alert?: boolean;
  }> = isRequester
    ? [
        {
          id: "tickets",
          label: "Meus Chamados",
          icon: <TicketCheck className="h-4 w-4" />,
          count: activeMyTicketsCount,
        },
      ]
    : [
        {
          id: "overview",
          label: "Painel NOC",
          icon: <Activity className="h-4 w-4" />,
        },
        {
          id: "endpoints",
          label: "Nodes & Active Dir.",
          icon: <Server className="h-4 w-4" />,
          count: summary?.fleet.total ?? assets.length,
          alert: (summary?.fleet.warning ?? 0) > 0,
        },
        {
          id: "tickets",
          label: "Incidentes & SLA",
          icon: <TicketCheck className="h-4 w-4" />,
          count: summary?.tickets.totalActive ?? activeMyTicketsCount,
          alert: (summary?.tickets.criticalActive ?? 0) > 0,
        },
      ];

  const adminNav: Array<{
    id: NavSection;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = isRequester
    ? []
    : [
        ...(isAdmin
          ? [
              {
                id: "users" as NavSection,
                label: "IAM & Usuários",
                icon: <Users className="h-4 w-4" />,
                count: users.length,
              },
            ]
          : []),
        {
          id: "governance" as NavSection,
          label: "Syslog & Coletores",
          icon: <Terminal className="h-4 w-4" />,
        },
      ];

  const selectSection = (next: NavSection) => {
    setSection(next);
    setMobileNavOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#070b12] text-slate-300">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-slate-800/90 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-6 w-6 items-center justify-center border border-sky-500/40 bg-sky-500/15 font-[family-name:var(--font-mono)] text-[11px] font-bold text-sky-400">
              ID
            </div>
            <div>
              <div className="font-[family-name:var(--font-mono)] text-xs font-bold tracking-wider text-white">
                INFRADESK
              </div>
              <div className="font-[family-name:var(--font-mono)] text-[10px] text-slate-500">
                NOC &amp; AD CMDB v2.1
              </div>
            </div>
          </div>
          <button
            onClick={() => setMobileNavOpen(false)}
            className="p-1 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Domain & Telemetry Heartbeat Pod */}
        <div className="mx-3 mt-3 border border-slate-800 bg-[#0b111d] p-2.5 font-[family-name:var(--font-mono)] text-[10.5px]">
          <div className="flex items-center justify-between text-slate-400">
            <span>AD_FOREST</span>
            <span className="text-slate-200">corp.infradesk.local</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-slate-400">
            <span>TRANSPORT</span>
            <span className="inline-flex items-center gap-1.5 text-slate-200">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  demoMode
                    ? "bg-amber-500"
                    : "bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.8)]"
                }`}
              />
              {demoMode ? "SANDBOX_MEM" : "WSS_CONNECTED"}
            </span>
          </div>
        </div>

        {/* Operations Navigation */}
        <nav className="mt-5 px-2.5">
          <div className="mb-1.5 px-2 font-[family-name:var(--font-mono)] text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            // Operações
          </div>
          <div className="space-y-0.5">
            {opsNav.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => selectSection(item.id)}
                  className={`flex w-full items-center justify-between border-l-2 px-2.5 py-2 text-left text-xs transition ${
                    active
                      ? "border-sky-400 bg-sky-500/10 font-medium text-white"
                      : "border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={active ? "text-sky-400" : "text-slate-500"}>{item.icon}</span>
                    <span>{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`tabular border px-1.5 py-0.2 font-[family-name:var(--font-mono)] text-[10.5px] ${
                        item.alert
                          ? "border-red-500/40 bg-red-500/15 text-red-400"
                          : "border-slate-800 bg-slate-900 text-slate-400"
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {adminNav.length > 0 && (
            <>
              <div className="mt-5 mb-1.5 px-2 font-[family-name:var(--font-mono)] text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                // Governança &amp; IAM
              </div>
              <div className="space-y-0.5">
                {adminNav.map((item) => {
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => selectSection(item.id)}
                      className={`flex w-full items-center justify-between border-l-2 px-2.5 py-2 text-left text-xs transition ${
                        active
                          ? "border-sky-400 bg-sky-500/10 font-medium text-white"
                          : "border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span className={active ? "text-sky-400" : "text-slate-500"}>
                          {item.icon}
                        </span>
                        <span>{item.label}</span>
                      </span>
                      {item.count !== undefined && (
                        <span className="tabular border border-slate-800 bg-slate-900 px-1.5 font-[family-name:var(--font-mono)] text-[10.5px] text-slate-400">
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </nav>
      </div>

      {/* Bottom Operator Session Card */}
      <div className="border-t border-slate-800/90 bg-[#05080e] p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-slate-100">{currentUser.name}</div>
            <div className="truncate font-[family-name:var(--font-mono)] text-[10.5px] text-slate-500">
              {currentUser.email}
            </div>
          </div>
          <span className="shrink-0 border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[9.5px] font-medium text-sky-400">
            {ROLE_META[currentUser.role].tag}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-1.5 font-[family-name:var(--font-mono)] text-[11px]">
          <button
            onClick={() => setChangeOwnPasswordOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 border border-slate-800 bg-slate-900/80 py-1.5 text-slate-300 transition hover:border-slate-700 hover:text-white"
          >
            <KeyRound className="h-3 w-3" />
            <span>SENHA</span>
          </button>
          <button
            onClick={handleLogout}
            className="inline-flex items-center justify-center gap-1.5 border border-slate-800 bg-slate-900/80 py-1.5 text-slate-300 transition hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-400"
          >
            <LogOut className="h-3 w-3" />
            <span>SAIR</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)]">
      {/* Desktop Fixed NOC Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-slate-800 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/60 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        >
          <div className="h-full w-64" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Right Operational Viewport */}
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          {/* Top Command & Telemetry Header Bar */}
          <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setMobileNavOpen(true)}
                  className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1.5 text-[var(--ink-secondary)] lg:hidden"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <div className="font-[family-name:var(--font-mono)] text-xs font-semibold tracking-wide text-[var(--ink-primary)]">
                  {isRequester ? "SERVICE_PORTAL // MEUS CHAMADOS" : SECTION_TITLE[section]}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {/* Live Fleet Status Pills */}
                {!isRequester && summary && (
                  <div className="hidden items-center gap-1.5 font-[family-name:var(--font-mono)] text-[11px] xl:flex">
                    <span className="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      <span className="text-[var(--ink-secondary)]">UP:</span>
                      <strong className="tabular text-[var(--ink-primary)]">
                        {summary.fleet.online}
                      </strong>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 border px-2 py-1 ${
                        summary.fleet.warning > 0
                          ? "border-red-500/40 bg-red-500/10 text-red-500"
                          : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          summary.fleet.warning > 0 ? "animate-pulse bg-red-500" : "bg-slate-500"
                        }`}
                      />
                      <span>WARN:</span>
                      <strong className="tabular">{summary.fleet.warning}</strong>
                    </span>
                  </div>
                )}

                {/* Clock + Manual Refresh */}
                {clockText && (
                  <span className="tabular hidden border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-secondary)] sm:inline-block">
                    {clockText} BRT
                  </span>
                )}

                <button
                  onClick={() => void refreshAll()}
                  title="Atualizar telemetria agora"
                  className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1.5 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>

                <button
                  onClick={() => setDarkTheme((d) => !d)}
                  title="Alternar tema escuro/claro"
                  className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1.5 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                >
                  {darkTheme ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                </button>

                {!isRequester && (
                  <button
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 font-[family-name:var(--font-mono)] text-[11px] font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>CSV</span>
                  </button>
                )}

                <button
                  disabled={!canCreateTicket}
                  onClick={() => {
                    setCreateTicketAssetId(null);
                    setCreateTicketOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 bg-[var(--accent-primary)] px-3 py-1 font-[family-name:var(--font-mono)] text-[11px] font-semibold uppercase tracking-wider text-white transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Novo Chamado</span>
                </button>
              </div>
            </div>
          </header>

          {/* Main Operational Workspace */}
          <main className="infra-grid-bg flex-1 space-y-5 p-5">
            {notice && (
              <div
                className={`flex items-center justify-between border-l-2 px-3.5 py-2 font-[family-name:var(--font-mono)] text-xs ${
                  notice.tone === "error"
                    ? "border-red-500 border-y border-r border-y-red-500/30 border-r-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300"
                    : "border-sky-500 border-y border-r border-y-[var(--border-hairline)] border-r-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
                }`}
              >
                <span>{notice.text}</span>
                <button
                  onClick={() => setNotice(null)}
                  className="ml-4 text-[11px] text-[var(--ink-muted)] underline hover:text-[var(--ink-primary)]"
                >
                  [ACK]
                </button>
              </div>
            )}

            {/* TAB 1: NOC OVERVIEW */}
            {section === "overview" && summary && !isRequester && (
              <div className="space-y-5">
                {/* 5-Panel NOC Telemetry Strip */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <div className="border border-[var(--border-hairline)] border-t-2 border-t-sky-500 bg-[var(--bg-surface)] p-3.5">
                    <div className="font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                      NODES_MANAGED
                    </div>
                    <div className="tabular mt-1 font-[family-name:var(--font-mono)] text-2xl font-semibold">
                      {summary.fleet.total}
                    </div>
                    <div className="mt-1.5 font-[family-name:var(--font-mono)] text-[11px] text-emerald-600 dark:text-emerald-400">
                      {summary.fleet.online} ONLINE · {summary.fleet.offline} DOWN
                    </div>
                  </div>

                  <div
                    className={`border border-[var(--border-hairline)] border-t-2 bg-[var(--bg-surface)] p-3.5 ${
                      summary.fleet.warning > 0 ? "border-t-red-500" : "border-t-emerald-500"
                    }`}
                  >
                    <div className="font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                      CRITICAL_NODES
                    </div>
                    <div
                      className={`tabular mt-1 font-[family-name:var(--font-mono)] text-2xl font-semibold ${
                        summary.fleet.warning > 0 ? "text-red-500" : ""
                      }`}
                    >
                      {summary.fleet.warning}
                    </div>
                    <div className="mt-1.5 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                      CPU {summary.fleet.avgCpuPercent}% · RAM {summary.fleet.avgRamPercent}%
                    </div>
                  </div>

                  <div className="border border-[var(--border-hairline)] border-t-2 border-t-amber-500 bg-[var(--bg-surface)] p-3.5">
                    <div className="font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                      IDLE_SESSIONS
                    </div>
                    <div className="tabular mt-1 font-[family-name:var(--font-mono)] text-2xl font-semibold">
                      {summary.fleet.idle}
                    </div>
                    <div className="mt-1.5 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                      IDLEWATCH &ge; 30 MIN
                    </div>
                  </div>

                  <div className="border border-[var(--border-hairline)] border-t-2 border-t-indigo-500 bg-[var(--bg-surface)] p-3.5">
                    <div className="font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                      INCIDENT_QUEUE
                    </div>
                    <div className="tabular mt-1 font-[family-name:var(--font-mono)] text-2xl font-semibold">
                      {summary.tickets.totalActive}
                    </div>
                    <div className="mt-1.5 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                      {summary.tickets.criticalActive} P1 · {summary.tickets.inProgress} EXEC
                    </div>
                  </div>

                  <div className="col-span-2 border border-[var(--border-hairline)] border-t-2 border-t-emerald-500 bg-[var(--bg-surface)] p-3.5 sm:col-span-1">
                    <div className="font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                      SLA_COMPLIANCE
                    </div>
                    <div className="tabular mt-1 font-[family-name:var(--font-mono)] text-2xl font-semibold">
                      {summary.tickets.slaCompliancePercent}%
                    </div>
                    <div className="mt-1.5 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                      {summary.tickets.slaAtRiskActive} RISCO · {summary.tickets.slaBreachedActive} BREACH
                    </div>
                  </div>
                </div>

                {/* Fleet Aggregate Resource Load Strip */}
                <div className="grid gap-3 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:grid-cols-3">
                  {[
                    { label: "CLUSTER_CPU_LOAD (MÉDIA)", val: summary.fleet.avgCpuPercent },
                    { label: "CLUSTER_RAM_ALLOC (MÉDIA)", val: summary.fleet.avgRamPercent },
                    { label: "STORAGE_VOLUME_USAGE (MÉDIA)", val: summary.fleet.avgDiskPercent },
                  ].map((m) => (
                    <div key={m.label} className="space-y-1.5">
                      <div className="flex items-center justify-between font-[family-name:var(--font-mono)] text-[11px]">
                        <span className="text-[var(--ink-secondary)]">{m.label}</span>
                        <span className="tabular font-semibold text-[var(--ink-primary)]">
                          {m.val.toFixed(1)}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden bg-slate-500/15">
                        <div
                          className={`h-full transition-all ${
                            m.val >= 90
                              ? "bg-red-500"
                              : m.val >= 75
                                ? "bg-amber-500"
                                : "bg-sky-500"
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, m.val))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid gap-5 lg:grid-cols-12">
                  <div className="space-y-5 lg:col-span-8">
                    {/* Priority Alert Feed */}
                    <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5">
                        <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                          <span>ACTIVE_ALERTS // FILA DE ALTA PRIORIDADE &amp; SATURAÇÃO</span>
                        </div>
                        <button
                          onClick={() => setSection("tickets")}
                          className="font-[family-name:var(--font-mono)] text-[11px] text-[var(--accent-primary)] hover:underline"
                        >
                          VER_FILA →
                        </button>
                      </div>

                      {urgentTickets.length === 0 && attentionAssets.length === 0 ? (
                        <div className="px-4 py-8 text-center font-[family-name:var(--font-mono)] text-xs text-[var(--ink-muted)]">
                          [STATUS: NOMINAL] Nenhum alerta crítico de telemetria ou violação de SLA no momento.
                        </div>
                      ) : (
                        <div className="divide-y divide-[var(--border-hairline)]">
                          {urgentTickets.map((t) => (
                            <div
                              key={t.id}
                              onClick={() => void handleInspectTicket(t.id)}
                              className="flex cursor-pointer items-center justify-between gap-4 border-l-2 border-l-red-500 px-4 py-2.5 text-xs transition hover:bg-[var(--bg-subtle)]"
                            >
                              <div className="min-w-0">
                                <span className="mr-2.5 border border-red-500/30 bg-red-500/10 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[10.5px] text-red-500">
                                  {t.code}
                                </span>
                                <span className="font-medium text-[var(--ink-primary)]">
                                  {t.title}
                                </span>
                              </div>
                              <div className="tabular flex shrink-0 items-center gap-2.5 font-[family-name:var(--font-mono)] text-[11px]">
                                {t.assetHostname && (
                                  <span className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[var(--ink-secondary)]">
                                    {t.assetHostname}
                                  </span>
                                )}
                                <span className={`border px-1.5 py-0.5 ${SLA_STYLE[t.slaState].badge}`}>
                                  {SLA_STYLE[t.slaState].label} · {formatMinutes(t.slaRemainingMinutes)}
                                </span>
                              </div>
                            </div>
                          ))}

                          {attentionAssets.map((a) => (
                            <div
                              key={a.id}
                              onClick={() => void handleInspectAsset(a.id)}
                              className={`flex cursor-pointer items-center justify-between gap-4 border-l-2 px-4 py-2.5 text-xs transition hover:bg-[var(--bg-subtle)] ${
                                a.status === "warning" ? "border-l-red-500" : "border-l-amber-500"
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className={`h-2 w-2 shrink-0 rounded-full ${
                                    STATUS_META[a.status].dot
                                  }`}
                                />
                                <span className="font-[family-name:var(--font-mono)] font-semibold text-[var(--ink-primary)]">
                                  {a.hostname}
                                </span>
                                <span className="truncate font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                                  {a.ipAddress} · {a.loggedUser} ({a.department})
                                </span>
                              </div>
                              <span className="tabular shrink-0 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-secondary)]">
                                {a.status === "warning"
                                  ? `CPU ${a.cpuPercent}% | DISK ${a.diskPercent}%`
                                  : `IDLE ${a.idleMinutes}m`}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    {/* Active Directory Topology Table */}
                    <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5">
                        <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
                          <Server className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                          <span>AD_TOPOLOGY // UNIDADES ORGANIZACIONAIS (LDAP / OU)</span>
                        </div>
                        <button
                          onClick={() => setSection("endpoints")}
                          className="font-[family-name:var(--font-mono)] text-[11px] text-[var(--accent-primary)] hover:underline"
                        >
                          EXPLORAR_NODES →
                        </button>
                      </div>

                      {summary.byOu.length === 0 ? (
                        <div className="px-4 py-8 text-center font-[family-name:var(--font-mono)] text-xs text-[var(--ink-muted)]">
                          [CMDB_EMPTY] Nenhum node inventariado. Execute o coletor CLI/WinRM ou sincronize o Active Directory.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse text-left text-xs">
                            <thead>
                              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                                <th className="px-4 py-2">Setor / Escopo</th>
                                <th className="px-4 py-2">Distinguished Name (DN)</th>
                                <th className="px-4 py-2 text-right">Nodes</th>
                                <th className="px-4 py-2 text-right">Idle</th>
                                <th className="px-4 py-2 text-right">Warn</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--border-hairline)]">
                              {summary.byOu.map((ou) => (
                                <tr
                                  key={ou.adOu}
                                  onClick={() => {
                                    setAssetOuFilter(ou.adOu);
                                    setSection("endpoints");
                                  }}
                                  className="cursor-pointer transition hover:bg-[var(--bg-subtle)]"
                                >
                                  <td className="px-4 py-2.5 font-medium text-[var(--ink-primary)]">
                                    {ou.department}
                                  </td>
                                  <td className="max-w-[290px] truncate px-4 py-2.5 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                                    {ou.adOu}
                                  </td>
                                  <td className="tabular px-4 py-2.5 text-right font-[family-name:var(--font-mono)] font-semibold">
                                    {ou.count}
                                  </td>
                                  <td className="tabular px-4 py-2.5 text-right font-[family-name:var(--font-mono)] text-amber-500">
                                    {ou.idleCount || "0"}
                                  </td>
                                  <td
                                    className={`tabular px-4 py-2.5 text-right font-[family-name:var(--font-mono)] ${
                                      ou.warningCount > 0
                                        ? "font-bold text-red-500"
                                        : "text-[var(--ink-muted)]"
                                    }`}
                                  >
                                    {ou.warningCount || "0"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>
                  </div>

                  {/* Right Column: Terminal Syslog Stream */}
                  <aside className="lg:col-span-4">
                    <div className="border border-[var(--border-hairline)] bg-[#070b12] text-slate-300">
                      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
                        <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-[11px] font-semibold uppercase tracking-wider text-slate-200">
                          <Terminal className="h-3.5 w-3.5 text-sky-400" />
                          <span>AUDIT_TAIL // EVENT STREAM</span>
                        </div>
                        <button
                          onClick={() => setSection("governance")}
                          className="font-[family-name:var(--font-mono)] text-[10.5px] text-sky-400 hover:underline"
                        >
                          FULL_LOG
                        </button>
                      </div>

                      <div className="p-3.5 font-[family-name:var(--font-mono)] text-[11px]">
                        {auditLogs.length === 0 ? (
                          <p className="text-slate-500">-- Sem eventos no buffer --</p>
                        ) : (
                          <div className="space-y-3">
                            {auditLogs.slice(0, 7).map((log) => (
                              <div
                                key={log.id}
                                className="border-l border-slate-800 pl-3 leading-relaxed"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-sky-400">{log.action}</span>
                                  <time className="tabular text-[10px] text-slate-500">
                                    {new Date(log.createdAt).toLocaleTimeString("pt-BR", {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                      second: "2-digit",
                                    })}
                                  </time>
                                </div>
                                <p className="mt-0.5 font-[family-name:var(--font-sans)] text-[11.5px] text-slate-300">
                                  {log.summary}
                                </p>
                                <div className="mt-0.5 text-[10px] text-slate-500">
                                  actor={log.actorName} role={log.actorRole}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </aside>
                </div>
              </div>
            )}

            {/* TAB 2: INVENTORY & ENDPOINTS */}
            {section === "endpoints" && !isRequester && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <div className="relative min-w-[240px] max-w-sm flex-1">
                      <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[var(--ink-muted)]" />
                      <input
                        value={assetSearch}
                        onChange={(e) => setAssetSearch(e.target.value)}
                        placeholder="grep hostname, tag, IP, usuário ou setor..."
                        className="w-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pr-3 pl-8 font-[family-name:var(--font-mono)] text-xs outline-none focus:border-[var(--accent-primary)]"
                      />
                    </div>

                    <select
                      value={assetOuFilter}
                      onChange={(e) => setAssetOuFilter(e.target.value)}
                      className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-xs outline-none focus:border-[var(--accent-primary)]"
                    >
                      <option value="all">OU_SCOPE: ALL</option>
                      {distinctOus.map((ou) => (
                        <option key={ou} value={ou}>
                          OU={shortOu(ou)}
                        </option>
                      ))}
                    </select>

                    <select
                      value={assetStatusFilter}
                      onChange={(e) => setAssetStatusFilter(e.target.value)}
                      className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-xs outline-none focus:border-[var(--accent-primary)]"
                    >
                      <option value="all">STATE: ALL</option>
                      <option value="warning">CRIT / WARNING</option>
                      <option value="online">ONLINE</option>
                      <option value="idle">IDLE (&ge;30m)</option>
                      <option value="offline">OFFLINE</option>
                    </select>
                  </div>

                  <button
                    disabled={!canOperateInfra || busyAction}
                    onClick={() => void handleAdSync()}
                    className="inline-flex items-center gap-1.5 border border-[var(--accent-primary)]/50 bg-[var(--accent-soft)] px-3 py-1.5 font-[family-name:var(--font-mono)] text-xs font-medium text-[var(--accent-primary)] transition hover:bg-[var(--accent-primary)] hover:text-white disabled:opacity-40"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${busyAction ? "animate-spin" : ""}`} />
                    <span>SYNC ACTIVE DIRECTORY</span>
                  </button>
                </div>

                {filteredAssets.length === 0 ? (
                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-12 text-center font-[family-name:var(--font-mono)] text-xs text-[var(--ink-muted)]">
                    [0 NODES] Nenhum host registrado para o filtro atual. Inicie o coletor (`npm run agent:once`) ou execute `SYNC ACTIVE DIRECTORY`.
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                          <th className="px-3.5 py-2.5">Node / Tag</th>
                          <th className="px-3.5 py-2.5">IPv4 / SO</th>
                          <th className="px-3.5 py-2.5">OU / Setor</th>
                          <th className="px-3.5 py-2.5">Sessão</th>
                          <th className="px-3.5 py-2.5">State</th>
                          <th className="px-3.5 py-2.5 text-right">CPU</th>
                          <th className="px-3.5 py-2.5 text-right">RAM</th>
                          <th className="px-3.5 py-2.5 text-right">Disk</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-hairline)]">
                        {filteredAssets.map((a) => {
                          const st = STATUS_META[a.status];
                          return (
                            <tr
                              key={a.id}
                              onClick={() => void handleInspectAsset(a.id)}
                              className="cursor-pointer transition hover:bg-[var(--bg-subtle)]"
                            >
                              <td className="whitespace-nowrap px-3.5 py-2.5">
                                <div className="font-[family-name:var(--font-mono)] font-semibold text-[var(--ink-primary)]">
                                  {a.hostname}
                                </div>
                                <div className="font-[family-name:var(--font-mono)] text-[10.5px] text-[var(--ink-muted)]">
                                  {a.assetTag}
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 font-[family-name:var(--font-mono)]">
                                <div className="text-[11.5px] text-[var(--ink-primary)]">
                                  {a.ipAddress}
                                </div>
                                <div className="text-[10.5px] text-[var(--ink-muted)]">
                                  {a.osName} {a.osVersion}
                                </div>
                              </td>
                              <td className="px-3.5 py-2.5">
                                <div className="text-[var(--ink-primary)]">{a.department}</div>
                                <div className="font-[family-name:var(--font-mono)] text-[10.5px] text-[var(--ink-muted)]">
                                  OU={shortOu(a.adOu)}
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 font-[family-name:var(--font-mono)] text-[11.5px] text-[var(--ink-secondary)]">
                                {a.loggedUser}
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-[family-name:var(--font-mono)] text-[10.5px] ${st.badge}`}
                                >
                                  <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                                  <span>{st.label}</span>
                                  {a.idleMinutes > 0 && <span>· {a.idleMinutes}m</span>}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                                <ResourceMeter value={a.cpuPercent} />
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                                <ResourceMeter value={a.ramPercent} warnAt={80} critAt={92} />
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                                <ResourceMeter value={a.diskPercent} />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: SERVICE DESK & SLA */}
            {section === "tickets" && (
              <div className="space-y-4">
                {isRequester && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border border-[var(--border-hairline)] border-l-2 border-l-sky-500 bg-[var(--bg-surface)] px-4 py-3 text-xs">
                    <div>
                      <div className="font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--accent-primary)]">
                        PORTAL DO COLABORADOR // {currentUser.department}
                      </div>
                      <p className="mt-0.5 text-[var(--ink-secondary)]">
                        Acompanhe em tempo real o status técnico e o SLA das solicitações abertas pela sua conta.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setCreateTicketAssetId(null);
                        setCreateTicketOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 bg-[var(--accent-primary)] px-3 py-1.5 font-[family-name:var(--font-mono)] text-[11px] font-semibold uppercase tracking-wider text-white hover:bg-[var(--accent-hover)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Nova Solicitação</span>
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <div className="relative min-w-[220px] max-w-sm flex-1">
                      <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[var(--ink-muted)]" />
                      <input
                        value={ticketSearch}
                        onChange={(e) => setTicketSearch(e.target.value)}
                        placeholder="grep INC-xxxx, assunto, solicitante ou host..."
                        className="w-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pr-3 pl-8 font-[family-name:var(--font-mono)] text-xs outline-none focus:border-[var(--accent-primary)]"
                      />
                    </div>

                    <select
                      value={ticketPriorityFilter}
                      onChange={(e) => setTicketPriorityFilter(e.target.value)}
                      className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-xs outline-none focus:border-[var(--accent-primary)]"
                    >
                      <option value="all">SEVERITY: ALL</option>
                      <option value="critical">P1 · CRÍTICA (2h)</option>
                      <option value="high">P2 · ALTA (8h)</option>
                      <option value="medium">P3 · MÉDIA (24h)</option>
                      <option value="low">P4 · BAIXA (48h)</option>
                    </select>

                    {ticketView === "table" && (
                      <select
                        value={ticketStatusFilter}
                        onChange={(e) => setTicketStatusFilter(e.target.value)}
                        className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-xs outline-none focus:border-[var(--accent-primary)]"
                      >
                        <option value="all">STAGE: ALL</option>
                        <option value="open">OPEN</option>
                        <option value="in_progress">IN_PROGRESS</option>
                        <option value="waiting_user">WAITING</option>
                        <option value="resolved">RESOLVED</option>
                      </select>
                    )}
                  </div>

                  <div className="inline-flex border border-[var(--border-hairline)] bg-[var(--bg-subtle)] font-[family-name:var(--font-mono)] text-[11px]">
                    <button
                      onClick={() => setTicketView("table")}
                      className={`px-3 py-1.5 ${
                        ticketView === "table"
                          ? "bg-[var(--accent-primary)] font-semibold text-white"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      TABLE
                    </button>
                    <button
                      onClick={() => setTicketView("kanban")}
                      className={`border-l border-[var(--border-hairline)] px-3 py-1.5 ${
                        ticketView === "kanban"
                          ? "bg-[var(--accent-primary)] font-semibold text-white"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      BOARD
                    </button>
                  </div>
                </div>

                {filteredTickets.length === 0 ? (
                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-12 text-center font-[family-name:var(--font-mono)] text-xs text-[var(--ink-muted)]">
                    {isRequester
                      ? "[QUEUE_EMPTY] Você não possui chamados registrados no momento."
                      : "[QUEUE_EMPTY] Nenhum incidente encontrado para os parâmetros selecionados."}
                  </div>
                ) : ticketView === "table" ? (
                  <div className="overflow-x-auto border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                          <th className="px-3.5 py-2.5">Protocolo</th>
                          <th className="px-3.5 py-2.5">Incidente / Solicitante</th>
                          <th className="px-3.5 py-2.5">Node</th>
                          <th className="px-3.5 py-2.5">Severidade</th>
                          <th className="px-3.5 py-2.5">Stage</th>
                          <th className="px-3.5 py-2.5">Owner</th>
                          <th className="px-3.5 py-2.5 text-right">SLA Timer</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-hairline)]">
                        {filteredTickets.map((t) => {
                          const sla = SLA_STYLE[t.slaState];
                          const prio = PRIORITY_META[t.priority];
                          return (
                            <tr
                              key={t.id}
                              onClick={() => void handleInspectTicket(t.id)}
                              className="cursor-pointer transition hover:bg-[var(--bg-subtle)]"
                            >
                              <td className="whitespace-nowrap px-3.5 py-2.5 font-[family-name:var(--font-mono)] font-medium text-[var(--accent-primary)]">
                                {t.code}
                              </td>
                              <td className="px-3.5 py-2.5">
                                <div className="font-medium text-[var(--ink-primary)]">
                                  {t.title}
                                </div>
                                <div className="text-[11px] text-[var(--ink-muted)]">
                                  {t.requesterName} · {t.requesterDepartment}
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-secondary)]">
                                {t.assetHostname || "—"}
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5">
                                <span
                                  className={`border px-2 py-0.5 font-[family-name:var(--font-mono)] text-[10.5px] ${prio.cls}`}
                                >
                                  {prio.label}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-secondary)]">
                                {STATUS_LABEL[t.status]}
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 text-[var(--ink-secondary)]">
                                {t.assigneeName || "QUEUE_N1"}
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                                <span
                                  className={`tabular inline-block border px-2 py-0.5 font-[family-name:var(--font-mono)] text-[10.5px] ${sla.badge}`}
                                >
                                  {sla.label} · {formatMinutes(t.slaRemainingMinutes)}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="grid gap-4 lg:grid-cols-4">
                    {KANBAN_COLUMNS.map((col) => {
                      const colTickets = filteredTickets.filter((t) => t.status === col.status);
                      return (
                        <div
                          key={col.status}
                          className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
                        >
                          <div className="mb-3 flex items-center justify-between border-b border-[var(--border-hairline)] pb-2 font-[family-name:var(--font-mono)] text-[11px]">
                            <span className="font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
                              {col.code} // {col.title}
                            </span>
                            <span className="tabular border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 text-[var(--ink-muted)]">
                              {colTickets.length}
                            </span>
                          </div>

                          <div className="space-y-2.5">
                            {colTickets.map((t) => {
                              const sla = SLA_STYLE[t.slaState];
                              const prio = PRIORITY_META[t.priority];
                              return (
                                <div
                                  key={t.id}
                                  onClick={() => void handleInspectTicket(t.id)}
                                  className={`cursor-pointer border border-[var(--border-hairline)] border-l-2 ${prio.bar} bg-[var(--bg-subtle)] p-3 transition hover:border-[var(--border-strong)]`}
                                >
                                  <div className="flex items-center justify-between font-[family-name:var(--font-mono)] text-[10.5px]">
                                    <span className="font-semibold text-[var(--accent-primary)]">
                                      {t.code}
                                    </span>
                                    <span className={sla.text}>
                                      {sla.label} {formatMinutes(t.slaRemainingMinutes)}
                                    </span>
                                  </div>
                                  <p className="mt-1.5 line-clamp-2 text-xs font-medium text-[var(--ink-primary)]">
                                    {t.title}
                                  </p>
                                  <div className="mt-2.5 flex items-center justify-between font-[family-name:var(--font-mono)] text-[10px] text-[var(--ink-muted)]">
                                    <span>{prio.label}</span>
                                    <span>{t.assetHostname || t.assigneeName || "N1"}</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: IAM & USERS MANAGEMENT (ADMIN ONLY) */}
            {section === "users" && isAdmin && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="border border-[var(--border-hairline)] border-t-2 border-t-sky-500 bg-[var(--bg-surface)] p-3.5">
                    <div className="font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                      IAM_IDENTITIES
                    </div>
                    <div className="tabular mt-1 font-[family-name:var(--font-mono)] text-2xl font-semibold">
                      {users.length}
                    </div>
                    <div className="mt-1 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                      CONTAS PROVISIONADAS
                    </div>
                  </div>

                  <div className="border border-[var(--border-hairline)] border-t-2 border-t-emerald-500 bg-[var(--bg-surface)] p-3.5">
                    <div className="font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                      ACTIVE_TOKENS
                    </div>
                    <div className="tabular mt-1 font-[family-name:var(--font-mono)] text-2xl font-semibold">
                      {users.filter((u) => u.active).length}
                    </div>
                    <div className="mt-1 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                      {users.filter((u) => !u.active).length} REVOGADAS
                    </div>
                  </div>

                  <div className="border border-[var(--border-hairline)] border-t-2 border-t-indigo-500 bg-[var(--bg-surface)] p-3.5">
                    <div className="font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                      PRIVILEGED_OPS
                    </div>
                    <div className="tabular mt-1 font-[family-name:var(--font-mono)] text-2xl font-semibold">
                      {users.filter((u) => u.role === "admin" || u.role === "technician").length}
                    </div>
                    <div className="mt-1 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                      ROOT + NOC TECH N2
                    </div>
                  </div>

                  <div className="border border-[var(--border-hairline)] border-t-2 border-t-amber-500 bg-[var(--bg-surface)] p-3.5">
                    <div className="font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                      PORTAL_AND_AUDIT
                    </div>
                    <div className="tabular mt-1 font-[family-name:var(--font-mono)] text-2xl font-semibold">
                      {users.filter((u) => u.role === "requester" || u.role === "viewer").length}
                    </div>
                    <div className="mt-1 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                      SOLICITANTES &amp; RO
                    </div>
                  </div>
                </div>

                {/* IAM Controls Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <div className="relative min-w-[240px] max-w-sm flex-1">
                      <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[var(--ink-muted)]" />
                      <input
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="grep usuário, e-mail, setor ou cargo..."
                        className="w-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pr-3 pl-8 font-[family-name:var(--font-mono)] text-xs outline-none focus:border-[var(--accent-primary)]"
                      />
                    </div>

                    <select
                      value={userRoleFilter}
                      onChange={(e) => setUserRoleFilter(e.target.value)}
                      className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-xs outline-none focus:border-[var(--accent-primary)]"
                    >
                      <option value="all">RBAC_ROLE: ALL</option>
                      <option value="admin">ROOT / ADMIN</option>
                      <option value="technician">NOC / TECH N2</option>
                      <option value="requester">REQUESTER</option>
                      <option value="viewer">AUDIT / RO</option>
                    </select>

                    <select
                      value={userActiveFilter}
                      onChange={(e) => setUserActiveFilter(e.target.value)}
                      className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-xs outline-none focus:border-[var(--accent-primary)]"
                    >
                      <option value="all">STATE: ALL</option>
                      <option value="active">ACTIVE</option>
                      <option value="inactive">REVOKED</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setDbResetModalOpen(true)}
                      className="inline-flex items-center gap-1.5 border border-red-500/40 bg-red-500/10 px-3 py-1.5 font-[family-name:var(--font-mono)] text-xs font-medium text-red-600 transition hover:bg-red-600 hover:text-white dark:text-red-400"
                    >
                      <Database className="h-3.5 w-3.5" />
                      <span>RESET DB</span>
                    </button>

                    <button
                      onClick={() => setUserFormModalState({ open: true, editingUser: null })}
                      className="inline-flex items-center gap-1.5 bg-[var(--accent-primary)] px-3 py-1.5 font-[family-name:var(--font-mono)] text-xs font-semibold uppercase tracking-wider text-white hover:bg-[var(--accent-hover)]"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Provisionar Usuário</span>
                    </button>
                  </div>
                </div>

                {/* IAM Table */}
                <div className="overflow-x-auto border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                        <th className="px-3.5 py-2.5">Identidade / Cargo</th>
                        <th className="px-3.5 py-2.5">E-mail</th>
                        <th className="px-3.5 py-2.5">Unidade / Setor</th>
                        <th className="px-3.5 py-2.5">RBAC Role</th>
                        <th className="px-3.5 py-2.5">Estado</th>
                        <th className="px-3.5 py-2.5">Última Sessão</th>
                        <th className="px-3.5 py-2.5 text-right">Operações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {filteredUsers.map((u) => {
                        const isSelf = u.id === currentUser.id;
                        const roleMeta = ROLE_META[u.role];
                        return (
                          <tr key={u.id} className="transition hover:bg-[var(--bg-subtle)]">
                            <td className="px-3.5 py-2.5">
                              <div className="font-medium text-[var(--ink-primary)]">
                                {u.name}
                                {isSelf && (
                                  <span className="ml-1.5 border border-sky-500/30 bg-sky-500/10 px-1 py-0.2 font-[family-name:var(--font-mono)] text-[9.5px] text-sky-500">
                                    CURRENT
                                  </span>
                                )}
                              </div>
                              {u.jobTitle && (
                                <div className="text-[11px] text-[var(--ink-muted)]">
                                  {u.jobTitle}
                                </div>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2.5 font-[family-name:var(--font-mono)] text-[11.5px] text-[var(--ink-secondary)]">
                              {u.email}
                            </td>
                            <td className="px-3.5 py-2.5 text-[var(--ink-secondary)]">
                              {u.department}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2.5">
                              <span
                                className={`border px-2 py-0.5 font-[family-name:var(--font-mono)] text-[10px] font-medium ${roleMeta.cls}`}
                              >
                                {roleMeta.tag}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2.5 font-[family-name:var(--font-mono)] text-[11px]">
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    u.active ? "bg-emerald-500" : "bg-red-500"
                                  }`}
                                />
                                <span
                                  className={
                                    u.active
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : "text-red-500"
                                  }
                                >
                                  {u.active ? "ACTIVE" : "REVOKED"}
                                </span>
                              </span>
                            </td>
                            <td className="tabular whitespace-nowrap px-3.5 py-2.5 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                              {u.lastLoginAt
                                ? new Date(u.lastLoginAt).toLocaleString("pt-BR", {
                                    dateStyle: "short",
                                    timeStyle: "short",
                                  })
                                : "NEVER"}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-[family-name:var(--font-mono)] text-[11px]">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  onClick={() =>
                                    setUserFormModalState({ open: true, editingUser: u })
                                  }
                                  className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                                >
                                  EDIT
                                </button>
                                <button
                                  onClick={() => setResetPasswordTarget(u)}
                                  className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                                >
                                  KEY
                                </button>
                                {!isSelf && (
                                  <>
                                    <button
                                      onClick={() => void handleToggleUserActive(u)}
                                      className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                                    >
                                      {u.active ? "REVOKE" : "ENABLE"}
                                    </button>
                                    <button
                                      onClick={() => void handleDeleteUser(u)}
                                      className="border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-red-500 hover:bg-red-600 hover:text-white"
                                    >
                                      DEL
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 5: GOVERNANCE, SYSLOG & CLI COLLECTORS */}
            {section === "governance" && !isRequester && (
              <div className="space-y-5">
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="border border-slate-800 bg-[#070b12] p-4 text-slate-200">
                    <div className="flex items-center justify-between font-[family-name:var(--font-mono)] text-[11px]">
                      <span className="font-semibold text-sky-400">
                        AGENT_CLI // NODE.JS (WIN32 &amp; LINUX)
                      </span>
                      <button
                        onClick={() =>
                          void copyCommand(
                            "node-agent",
                            'npm --prefix agent run collect:once -- --url "http://localhost:3333" --ou "OU=Engenharia,DC=corp,DC=local"'
                          )
                        }
                        className="inline-flex items-center gap-1 border border-slate-800 bg-slate-900 px-2 py-0.5 text-slate-300 hover:text-white"
                      >
                        {copiedCmd === "node-agent" ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" /> COPIED
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> COPY
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="mt-3 overflow-x-auto border border-slate-800/90 bg-[#0b111d] p-3 font-[family-name:var(--font-mono)] text-[11.5px] text-emerald-400">
                      {`$ npm --prefix agent run collect:once -- \\
    --url "http://localhost:3333" \\
    --key "idk_live_agent_9f8e7d6c5b4a"`}
                    </pre>
                  </div>

                  <div className="border border-slate-800 bg-[#070b12] p-4 text-slate-200">
                    <div className="flex items-center justify-between font-[family-name:var(--font-mono)] text-[11px]">
                      <span className="font-semibold text-sky-400">
                        AD_DISCOVERY // WINRM &amp; CIM (POWERSHELL)
                      </span>
                      <button
                        onClick={() =>
                          void copyCommand(
                            "ps-agent",
                            '.\\agent\\scripts\\Collect-ADEndpoints.ps1 -ApiUrl "http://localhost:3333" -SearchBaseOU "OU=Workstations,DC=corp,DC=local"'
                          )
                        }
                        className="inline-flex items-center gap-1 border border-slate-800 bg-slate-900 px-2 py-0.5 text-slate-300 hover:text-white"
                      >
                        {copiedCmd === "ps-agent" ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" /> COPIED
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> COPY
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="mt-3 overflow-x-auto border border-slate-800/90 bg-[#0b111d] p-3 font-[family-name:var(--font-mono)] text-[11.5px] text-sky-300">
                      {`PS> .\\agent\\scripts\\Collect-ADEndpoints.ps1 \`
      -ApiUrl "http://localhost:3333" \`
      -SearchBaseOU "OU=Workstations,DC=corp,DC=local"`}
                    </pre>
                  </div>
                </div>

                <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5 font-[family-name:var(--font-mono)] text-[11px]">
                    <div className="flex items-center gap-2 font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
                      <ShieldAlert className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      <span>SECURITY_AUDIT_LOG // {auditLogs.length} EVENTOS REGISTRADOS</span>
                    </div>
                    <span className="text-[var(--ink-muted)]">RETENTION: SQLITE_WAL</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                          <th className="px-3.5 py-2">Timestamp</th>
                          <th className="px-3.5 py-2">Actor</th>
                          <th className="px-3.5 py-2">Role</th>
                          <th className="px-3.5 py-2">Event Code</th>
                          <th className="px-3.5 py-2">Payload / Summary</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-hairline)]">
                        {auditLogs.map((l) => (
                          <tr key={l.id} className="hover:bg-[var(--bg-subtle)]">
                            <td className="tabular whitespace-nowrap px-3.5 py-2 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                              {new Date(l.createdAt).toLocaleString("pt-BR")}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2 font-medium text-[var(--ink-primary)]">
                              {l.actorName}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-secondary)]">
                              {l.actorRole}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2">
                              <span className="border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[10.5px] text-sky-600 dark:text-sky-400">
                                {l.action}
                              </span>
                            </td>
                            <td className="px-3.5 py-2 text-[var(--ink-secondary)]">{l.summary}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>

        {/* Bottom Technical Telemetry Footer Strip */}
        <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-1.5 font-[family-name:var(--font-mono)] text-[10.5px] text-[var(--ink-muted)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-4">
              <span>ENGINE: FASTIFY_v5 + SQLITE_WAL</span>
              <span className="hidden sm:inline">PROMETHEUS: /metrics</span>
              <span className="hidden md:inline">RBAC_SCOPE: {currentUser.role.toUpperCase()}</span>
            </div>
            <div className="tabular flex items-center gap-4">
              <span>NODES: {assets.length}</span>
              <span>ACTIVE_TICKETS: {activeMyTicketsCount}</span>
            </div>
          </div>
        </footer>
      </div>

      {/* Slide-Over Drawers & Modals */}
      {selectedAssetBundle && (
        <AssetDetailModal
          asset={selectedAssetBundle.asset}
          telemetry={selectedAssetBundle.telemetry}
          tickets={selectedAssetBundle.tickets}
          userRole={currentUser.role}
          busy={busyAction}
          onClose={() => setSelectedAssetBundle(null)}
          onSimulatePulse={(mode) => void handleSimulatePulse(mode)}
          onOpenCreateTicketForAsset={(asset) => {
            setSelectedAssetBundle(null);
            setCreateTicketAssetId(asset.id);
            setCreateTicketOpen(true);
          }}
        />
      )}

      {createTicketOpen && (
        <CreateTicketModal
          assets={assets}
          users={users}
          currentUser={currentUser}
          preselectedAssetId={createTicketAssetId}
          onClose={() => setCreateTicketOpen(false)}
          onSubmit={async (payload) => {
            const created = await apiClient.createTicket(payload);
            await refreshAll();
            setNotice({ tone: "normal", text: `[ITSM] Protocolo ${created.code} registrado.` });
          }}
        />
      )}

      {selectedTicketBundle && (
        <TicketDetailModal
          ticket={selectedTicketBundle.ticket}
          comments={selectedTicketBundle.comments}
          users={users}
          userRole={currentUser.role}
          onClose={() => setSelectedTicketBundle(null)}
          onUpdateStatus={async (status) => {
            await apiClient.updateTicket(selectedTicketBundle.ticket.id, { status });
            const refreshed = await apiClient.getTicketDetail(selectedTicketBundle.ticket.id);
            setSelectedTicketBundle(refreshed);
            await refreshAll();
          }}
          onUpdateAssignee={async (assigneeId) => {
            await apiClient.updateTicket(selectedTicketBundle.ticket.id, { assigneeId });
            const refreshed = await apiClient.getTicketDetail(selectedTicketBundle.ticket.id);
            setSelectedTicketBundle(refreshed);
            await refreshAll();
          }}
          onAddComment={async (body, internal) => {
            await apiClient.addTicketComment(selectedTicketBundle.ticket.id, body, internal);
            const refreshed = await apiClient.getTicketDetail(selectedTicketBundle.ticket.id);
            setSelectedTicketBundle(refreshed);
          }}
        />
      )}

      {userFormModalState.open && (
        <UserFormModal
          editingUser={userFormModalState.editingUser}
          currentUserId={currentUser.id}
          onClose={() => setUserFormModalState({ open: false, editingUser: null })}
          onCreate={async (input) => {
            const created = await apiClient.createUser(input);
            await refreshAll();
            setNotice({
              tone: "normal",
              text: `[IAM] Conta ${created.email} (${created.role}) provisionada.`,
            });
          }}
          onUpdate={async (id, patch) => {
            const updated = await apiClient.updateUser(id, patch);
            if (updated.id === currentUser.id) {
              setCurrentUser(updated);
            }
            await refreshAll();
            setNotice({ tone: "normal", text: `[IAM] Cadastro de ${updated.email} atualizado.` });
          }}
        />
      )}

      {resetPasswordTarget && (
        <AdminResetPasswordModal
          targetUser={resetPasswordTarget}
          onClose={() => setResetPasswordTarget(null)}
          onConfirm={async (userId, newPass) => {
            const updated = await apiClient.adminResetUserPassword(userId, newPass);
            setNotice({
              tone: "normal",
              text: `[IAM] Credencial redefinida para ${updated.email}.`,
            });
          }}
        />
      )}

      {changeOwnPasswordOpen && (
        <ChangePasswordModal
          onClose={() => setChangeOwnPasswordOpen(false)}
          onSubmit={async (currentPass, newPass) => {
            await apiClient.changeOwnPassword(currentPass, newPass);
            setNotice({ tone: "normal", text: "[IAM] Sua senha de acesso foi atualizada." });
          }}
        />
      )}

      {dbResetModalOpen && (
        <DatabaseResetModal
          onClose={() => setDbResetModalOpen(false)}
          onConfirm={async (mode) => {
            const res = await apiClient.resetDatabase(mode);
            setCurrentUser(res.user);
            await loadWorkspaceData(res.user);
            setNotice({
              tone: "normal",
              text:
                mode === "clean"
                  ? "[DB_RESET] Banco zerado para produção. Mantida apenas a conta Admin padrão."
                  : "[DB_RESET] Banco reinicializado com dataset de demonstração.",
            });
          }}
        />
      )}
    </div>
  );
}
