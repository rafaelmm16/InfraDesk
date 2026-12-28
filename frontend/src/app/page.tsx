"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Database,
  Download,
  KeyRound,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  PanelLeft,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  Sparkles,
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
  overview: "Monitor ao vivo",
  endpoints: "Inventário & Active Directory",
  tickets: "Incidentes & SLA",
  users: "Usuários & permissões",
  governance: "Auditoria & coletores",
};

const SITE_COLORS = [
  "bg-blue-600 text-white",
  "bg-orange-500 text-white",
  "bg-emerald-500 text-white",
  "bg-violet-500 text-white",
  "bg-pink-500 text-white",
  "bg-cyan-600 text-white",
];

const STATUS_META: Record<
  AssetStatus,
  { label: string; dot: string; pill: string; tile: string }
> = {
  online: {
    label: "OK",
    dot: "bg-emerald-500",
    pill: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
    tile: "border border-(--border-hairline) bg-(--bg-surface) text-(--ink-secondary) hover:border-(--ink-primary)",
  },
  idle: {
    label: "Atenção",
    dot: "bg-amber-500",
    pill: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
    tile: "bg-amber-500 text-white border border-amber-500 hover:bg-amber-600",
  },
  warning: {
    label: "Alerta",
    dot: "bg-red-500 animate-pulse",
    pill: "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400 font-medium",
    tile: "bg-red-500 text-white border border-red-500 hover:bg-red-600",
  },
  offline: {
    label: "Offline",
    dot: "bg-neutral-400",
    pill: "bg-(--bg-subtle) text-(--ink-muted)",
    tile: "bg-(--bg-subtle) text-(--ink-muted) border border-(--border-hairline)",
  },
  maintenance: {
    label: "Manutenção",
    dot: "bg-blue-500",
    pill: "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400",
    tile: "bg-blue-500 text-white border border-blue-500",
  },
};

const ROLE_META: Record<Role, { label: string; cls: string }> = {
  admin: {
    label: "Admin",
    cls: "bg-[#171717] text-white dark:bg-white dark:text-[#171717]",
  },
  technician: {
    label: "Técnico N2",
    cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  },
  requester: {
    label: "Solicitante",
    cls: "bg-(--bg-subtle) text-(--ink-secondary)",
  },
  viewer: {
    label: "Auditoria",
    cls: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  },
};

const PRIORITY_META: Record<TicketPriority, { label: string; cls: string; dot: string }> = {
  critical: {
    label: "P1 · Crítica",
    cls: "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400 font-medium",
    dot: "bg-red-500",
  },
  high: {
    label: "P2 · Alta",
    cls: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
    dot: "bg-amber-500",
  },
  medium: {
    label: "P3 · Média",
    cls: "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400",
    dot: "bg-blue-500",
  },
  low: {
    label: "P4 · Baixa",
    cls: "bg-(--bg-subtle) text-(--ink-secondary)",
    dot: "bg-neutral-400",
  },
};

const STATUS_LABEL: Record<TicketStatus, string> = {
  open: "Aberto",
  in_progress: "Em atendimento",
  waiting_user: "Aguardando",
  resolved: "Resolvido",
  closed: "Encerrado",
};

const SLA_STYLE: Record<SlaState, { text: string; badge: string; label: string }> = {
  on_track: {
    text: "text-(--ink-secondary)",
    badge: "bg-(--bg-subtle) text-(--ink-secondary)",
    label: "No prazo",
  },
  at_risk: {
    text: "text-amber-600 dark:text-amber-400 font-medium",
    badge: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400 font-medium",
    label: "Em risco",
  },
  breached: {
    text: "text-red-600 dark:text-red-400 font-semibold",
    badge: "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400 font-semibold",
    label: "Estourado",
  },
  met: {
    text: "text-emerald-600 dark:text-emerald-400",
    badge: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
    label: "Cumprido",
  },
};

const KANBAN_COLUMNS: Array<{ status: TicketStatus; title: string }> = [
  { status: "open", title: "Fila aberta" },
  { status: "in_progress", title: "Em atendimento" },
  { status: "waiting_user", title: "Aguardando usuário" },
  { status: "resolved", title: "Resolvidos" },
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

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function DeltaPill({ value, baseline = 50 }: { value: number; baseline?: number }) {
  const diff = Math.round(value - baseline);
  if (value >= 85) {
    return (
      <span className="tabular inline-flex items-center gap-0.5 rounded-md bg-red-50 px-1.5 py-0.5 text-[11px] font-medium text-red-600 dark:bg-red-500/15 dark:text-red-400">
        <ArrowUpRight className="h-3 w-3" />+{Math.max(1, diff)}%
      </span>
    );
  }
  if (value >= 68) {
    return (
      <span className="tabular inline-flex items-center gap-0.5 rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
        <ArrowUpRight className="h-3 w-3" />+{Math.max(1, diff)}%
      </span>
    );
  }
  return (
    <span className="tabular inline-flex items-center gap-0.5 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
      <ArrowDownRight className="h-3 w-3" />
      {diff <= 0 ? `${diff}%` : `+${diff}%`}
    </span>
  );
}

function FleetLoadChart({
  assets,
  onSelectAsset,
}: {
  assets: Asset[];
  onSelectAsset: (id: string) => void;
}) {
  if (assets.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-xl bg-(--bg-subtle) text-xs text-(--ink-muted)">
        Sem estações monitoradas para exibir o perfil de carga.
      </div>
    );
  }

  const width = 520;
  const height = 164;
  const padLeft = 32;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const toX = (idx: number) =>
    assets.length === 1 ? padLeft + innerW / 2 : padLeft + (idx / (assets.length - 1)) * innerW;
  const toY = (pct: number) =>
    padTop + innerH - (Math.min(100, Math.max(0, pct)) / 100) * innerH;

  const cpuPoints = assets.map((a, idx) => `${toX(idx)},${toY(a.cpuPercent)}`).join(" ");
  const ramPoints = assets.map((a, idx) => `${toX(idx)},${toY(a.ramPercent)}`).join(" ");
  const critY = toY(85);
  const baseTopY = toY(65);
  const baseBottomY = toY(20);

  const peakAsset = assets.reduce(
    (best, cur) => (cur.cpuPercent > best.cpuPercent ? cur : best),
    assets[0]
  );

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full overflow-visible">
        {/* Baseline range band */}
        <rect
          x={padLeft}
          y={baseTopY}
          width={innerW}
          height={baseBottomY - baseTopY}
          fill="var(--bg-subtle)"
          opacity="0.75"
        />

        {/* Anomaly zone band (>= 85%) */}
        <rect
          x={padLeft}
          y={padTop}
          width={innerW}
          height={critY - padTop}
          fill="#fde8e8"
          className="dark:opacity-20"
          opacity="0.65"
        />

        {[0, 25, 50, 75, 100].map((grid) => {
          const y = toY(grid);
          return (
            <g key={grid}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="var(--border-subtle)"
                strokeWidth="1"
              />
              {grid % 50 === 0 && (
                <text x={0} y={y + 3} fill="var(--ink-muted)" fontSize="9.5">
                  {grid}%
                </text>
              )}
            </g>
          );
        })}

        <line
          x1={padLeft}
          y1={critY}
          x2={width - padRight}
          y2={critY}
          stroke="#e5484d"
          strokeDasharray="3 3"
          strokeOpacity="0.45"
          strokeWidth="1"
        />

        <polyline
          fill="none"
          stroke="#9ca3af"
          strokeWidth="1.4"
          strokeDasharray="3 3"
          points={ramPoints}
        />

        <polyline
          fill="none"
          stroke="var(--accent-blue)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={cpuPoints}
        />

        {assets.map((a, idx) => {
          const cx = toX(idx);
          const cy = toY(a.cpuPercent);
          const isPeak = a.id === peakAsset.id;
          const isCrit = a.cpuPercent >= 85;
          return (
            <g
              key={a.id}
              onClick={() => onSelectAsset(a.id)}
              className="cursor-pointer"
            >
              <circle
                cx={cx}
                cy={cy}
                r={isPeak ? "4.5" : "3"}
                fill={isCrit ? "#dc2626" : "var(--accent-blue)"}
                stroke="var(--bg-surface)"
                strokeWidth="1.5"
              >
                <title>
                  {a.hostname} · CPU {a.cpuPercent}% · RAM {a.ramPercent}%
                </title>
              </circle>
              <text
                x={cx}
                y={height - 6}
                textAnchor="middle"
                fill="var(--ink-muted)"
                fontSize="8.5"
              >
                {a.hostname.length > 11 ? `${a.hostname.slice(0, 10)}…` : a.hostname}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Takar Inverted Charcoal Focal Callout for Peak Node */}
      {peakAsset && (
        <button
          type="button"
          onClick={() => onSelectAsset(peakAsset.id)}
          className="mt-2 flex w-full items-center justify-between rounded-xl bg-[#171717] px-3.5 py-2.5 text-left text-white transition hover:bg-[#262626] dark:bg-white dark:text-[#171717]"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] opacity-75">
              <span>Maior carga atual</span>
              <span>·</span>
              <span className="truncate">{peakAsset.department}</span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-xs font-semibold">
              <span className="font-mono">{peakAsset.hostname}</span>
              <span className="opacity-60">·</span>
              <span className="tabular">{peakAsset.cpuPercent.toFixed(1)}% CPU</span>
            </div>
          </div>
          <span
            className={`tabular shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium ${
              peakAsset.cpuPercent >= 85
                ? "bg-red-500 text-white"
                : "bg-white/15 text-white dark:bg-black/10 dark:text-[#171717]"
            }`}
          >
            RAM {peakAsset.ramPercent.toFixed(0)}%
          </span>
        </button>
      )}
    </div>
  );
}

export default function InfraDeskConsolePage() {
  const [section, setSection] = useState<NavSection>("overview");
  const [ticketView, setTicketView] = useState<"table" | "kanban">("table");
  const [darkTheme, setDarkTheme] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [selectedOuFocus, setSelectedOuFocus] = useState<string>("all");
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
    setUserMenuOpen(false);
    apiClient.logout();
    setCurrentUser(null);
    setSelectedAssetBundle(null);
    setSelectedTicketBundle(null);
    setNotice(null);
  };

  const distinctOus = useMemo(() => Array.from(new Set(assets.map((a) => a.adOu))), [assets]);

  const overviewAssets = useMemo(() => {
    if (selectedOuFocus === "all") return assets;
    return assets.filter((a) => a.adOu === selectedOuFocus);
  }, [assets, selectedOuFocus]);

  const groupedByOu = useMemo(() => {
    const map = new Map<
      string,
      {
        adOu: string;
        department: string;
        items: Asset[];
        avgCpu: number;
        warningCount: number;
        idleCount: number;
      }
    >();
    for (const a of assets) {
      const existing = map.get(a.adOu);
      if (existing) {
        existing.items.push(a);
        if (a.status === "warning") existing.warningCount += 1;
        if (a.status === "idle") existing.idleCount += 1;
      } else {
        map.set(a.adOu, {
          adOu: a.adOu,
          department: a.department,
          items: [a],
          avgCpu: 0,
          warningCount: a.status === "warning" ? 1 : 0,
          idleCount: a.status === "idle" ? 1 : 0,
        });
      }
    }
    return Array.from(map.values()).map((g) => ({
      ...g,
      avgCpu:
        g.items.length > 0
          ? g.items.reduce((sum, item) => sum + item.cpuPercent, 0) / g.items.length
          : 0,
    }));
  }, [assets]);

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
    () => overviewAssets.filter((a) => a.status === "warning" || a.idleMinutes >= 40),
    [overviewAssets]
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
          text: `Saturação detectada em ${res.asset.hostname} · chamado ${res.autoTicket.code} aberto automaticamente.`,
        });
      } else {
        setNotice({
          tone: "normal",
          text: `Leitura recebida de ${res.asset.hostname} (CPU ${res.sample.cpuPercent}% · RAM ${res.sample.ramPercent}%).`,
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
        text: `Sincronização Active Directory concluída: ${res.created} adicionados, ${res.updated} atualizados.`,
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
          ? `Conta ${updated.email} reativada.`
          : `Conta ${updated.email} desativada.`,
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
      setNotice({ tone: "normal", text: `Usuário ${target.email} removido.` });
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
    link.download = `infradesk-nodes-${new Date().toISOString().slice(0, 10)}.csv`;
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
      <div className="takar-canvas-bg flex min-h-screen items-center justify-center text-xs text-(--ink-muted)">
        <div className="takar-mini-card flex items-center gap-2.5 px-4 py-2.5">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
          <span>Conectando ao InfraDesk...</span>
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

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: React.ReactNode;
    count?: number;
    alert?: boolean;
  }> = isRequester
    ? [
        {
          id: "tickets",
          label: "Meus chamados",
          icon: <TicketCheck className="h-4 w-4" />,
          count: activeMyTicketsCount,
        },
      ]
    : [
        {
          id: "overview",
          label: "Monitor ao vivo",
          icon: <LayoutGrid className="h-4 w-4" />,
        },
        {
          id: "endpoints",
          label: "Estações & AD",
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
        ...(isAdmin
          ? [
              {
                id: "users" as NavSection,
                label: "Usuários & RBAC",
                icon: <Users className="h-4 w-4" />,
                count: users.length,
              },
            ]
          : []),
        {
          id: "governance",
          label: "Auditoria & coletores",
          icon: <Terminal className="h-4 w-4" />,
        },
      ];

  const selectSection = (next: NavSection) => {
    setSection(next);
    setMobileNavOpen(false);
  };

  const totalOpenAlerts = urgentTickets.length + attentionAssets.length;
  const avgCpuFocus =
    overviewAssets.length > 0
      ? overviewAssets.reduce((acc, a) => acc + a.cpuPercent, 0) / overviewAssets.length
      : summary?.fleet.avgCpuPercent ?? 0;
  const avgRamFocus =
    overviewAssets.length > 0
      ? overviewAssets.reduce((acc, a) => acc + a.ramPercent, 0) / overviewAssets.length
      : summary?.fleet.avgRamPercent ?? 0;
  const onlineFocusCount = overviewAssets.filter((a) => a.status === "online").length;

  const railContent = (expanded: boolean) => (
    <div className="flex h-full flex-col justify-between bg-(--bg-sidebar) py-3">
      <div className="flex flex-col gap-3 px-2.5">
        {/* Top Utilities */}
        <div className={`flex items-center ${expanded ? "justify-between px-1" : "flex-col gap-2"}`}>
          <button
            type="button"
            onClick={() => setSidebarExpanded((s) => !s)}
            title={expanded ? "Recolher menu" : "Expandir menu"}
            className="hidden h-8 w-8 items-center justify-center rounded-lg text-(--ink-secondary) transition hover:bg-(--bg-subtle) hover:text-(--ink-primary) lg:flex"
          >
            <PanelLeft className="h-4 w-4" />
          </button>

          {!isRequester && (
            <button
              type="button"
              onClick={() => selectSection("endpoints")}
              title="Buscar estações"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-(--border-hairline) bg-(--bg-surface) text-(--ink-secondary) transition hover:border-(--border-strong) hover:text-(--ink-primary)"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Main Navigation */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => selectSection(item.id)}
                title={!expanded ? item.label : undefined}
                className={`relative flex w-full items-center rounded-lg transition ${
                  expanded ? "justify-between px-2.5 py-2" : "h-9 justify-center"
                } ${
                  active
                    ? "bg-(--accent-soft) font-medium text-(--ink-primary)"
                    : "text-(--ink-muted) hover:bg-(--bg-subtle) hover:text-(--ink-primary)"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span className={active ? "text-(--ink-primary)" : ""}>{item.icon}</span>
                  {expanded && <span className="truncate text-xs">{item.label}</span>}
                </span>
                {expanded && item.count !== undefined && (
                  <span
                    className={`tabular rounded-md px-1.5 py-0.5 text-[10.5px] font-medium ${
                      item.alert
                        ? "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400"
                        : "bg-(--bg-subtle) text-(--ink-secondary)"
                    }`}
                  >
                    {item.count}
                  </span>
                )}
                {!expanded && item.alert && (
                  <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-red-500" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Pinned OUs / Sites (Takar Signature Colorful Mini Icons) */}
        {!isRequester && groupedByOu.length > 0 && (
          <>
            <div className="my-1 h-px bg-(--border-subtle)" />
            <div className="space-y-1.5">
              {expanded && (
                <div className="px-2 text-[10.5px] font-medium text-(--ink-muted)">
                  Unidades AD
                </div>
              )}
              {groupedByOu.slice(0, 5).map((ou, idx) => {
                const isSelected = section === "overview" && selectedOuFocus === ou.adOu;
                return (
                  <button
                    key={ou.adOu}
                    type="button"
                    title={`${ou.department} (${ou.items.length} nodes)`}
                    onClick={() => {
                      if (section === "overview") {
                        setSelectedOuFocus((cur) => (cur === ou.adOu ? "all" : ou.adOu));
                      } else {
                        setAssetOuFilter(ou.adOu);
                        selectSection("endpoints");
                      }
                    }}
                    className={`flex w-full items-center rounded-lg transition ${
                      expanded ? "gap-2.5 px-2 py-1.5" : "h-9 justify-center"
                    } ${
                      isSelected
                        ? "bg-(--accent-soft) text-(--ink-primary)"
                        : "text-(--ink-secondary) hover:bg-(--bg-subtle)"
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-semibold shadow-xs ${
                        SITE_COLORS[idx % SITE_COLORS.length]
                      }`}
                    >
                      {ou.department.slice(0, 2).toUpperCase()}
                    </span>
                    {expanded && (
                      <span className="truncate text-xs font-medium">{ou.department}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Bottom Utilities */}
      <div className="space-y-1 border-t border-(--border-subtle) px-2.5 pt-3 pb-14">
        <button
          type="button"
          onClick={() => setChangeOwnPasswordOpen(true)}
          title={!expanded ? "Alterar senha" : undefined}
          className={`flex w-full items-center rounded-lg text-(--ink-muted) transition hover:bg-(--bg-subtle) hover:text-(--ink-primary) ${
            expanded ? "gap-2.5 px-2.5 py-2 text-xs" : "h-9 justify-center"
          }`}
        >
          <KeyRound className="h-4 w-4" />
          {expanded && <span>Alterar senha</span>}
        </button>

        <button
          type="button"
          onClick={handleLogout}
          title={!expanded ? "Sair" : undefined}
          className={`flex w-full items-center rounded-lg text-(--ink-muted) transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 dark:hover:text-red-400 ${
            expanded ? "gap-2.5 px-2.5 py-2 text-xs" : "h-9 justify-center"
          }`}
        >
          <LogOut className="h-4 w-4" />
          {expanded && <span>Sair</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-(--bg-canvas)">
      {/* Takar Top App Bar */}
      <header className="sticky top-0 z-30 h-14 border-b border-(--border-hairline) bg-(--bg-surface)">
        <div className="flex h-full items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-(--border-hairline) text-(--ink-secondary) lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Brand Mark + Wordmark */}
            <button
              type="button"
              onClick={() => selectSection(isRequester ? "tickets" : "overview")}
              className="flex items-center gap-2.5"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#171717] text-white dark:bg-white dark:text-[#171717]">
                <Sparkles className="h-3.5 w-3.5" />
              </div>
              <span className="text-[15px] font-semibold tracking-[-0.02em] text-(--ink-primary)">
                InfraDesk
              </span>
            </button>

            <span className="mx-1 hidden h-4 w-px bg-(--border-hairline) sm:inline-block" />

            {/* Takar Workspace / AD Domain Pill */}
            <div className="hidden items-center gap-2 rounded-lg border border-(--border-hairline) bg-(--bg-surface) px-2.5 py-1 text-xs sm:inline-flex">
              <span className="flex h-4 w-4 items-center justify-center rounded bg-blue-600 text-[9px] font-bold text-white">
                AD
              </span>
              <span className="font-medium text-(--ink-primary)">corp.infradesk.local</span>
              <span className="rounded bg-[#171717] px-1.5 py-0.5 text-[9.5px] font-semibold text-white dark:bg-white dark:text-[#171717]">
                {demoMode ? "Demo" : "Live"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshAll()}
              title="Atualizar dados agora"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-(--border-hairline) bg-(--bg-surface) text-(--ink-secondary) transition hover:border-(--border-strong) hover:text-(--ink-primary)"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setDarkTheme((d) => !d)}
              title="Alternar tema claro/escuro"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-(--border-hairline) bg-(--bg-surface) text-(--ink-secondary) transition hover:border-(--border-strong) hover:text-(--ink-primary)"
            >
              {darkTheme ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            {!isRequester && (
              <button
                type="button"
                onClick={handleExportCsv}
                title="Exportar inventário CSV"
                className="hidden h-8 items-center gap-1.5 rounded-lg border border-(--border-hairline) bg-(--bg-surface) px-2.5 text-xs font-medium text-(--ink-secondary) transition hover:border-(--border-strong) hover:text-(--ink-primary) sm:inline-flex"
              >
                <Download className="h-3.5 w-3.5" />
                <span>CSV</span>
              </button>
            )}

            <button
              type="button"
              disabled={!canCreateTicket}
              onClick={() => {
                setCreateTicketAssetId(null);
                setCreateTicketOpen(true);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#171717] px-3 text-xs font-medium text-white transition hover:bg-[#2d2d2d] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white dark:text-[#171717] dark:hover:bg-neutral-200"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Novo chamado</span>
            </button>

            {/* User Avatar Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((o) => !o)}
                title={`${currentUser.name} · ${currentUser.email}`}
                className="flex h-8 items-center gap-2 rounded-full border border-(--border-hairline) bg-(--bg-surface) py-0.5 pr-2.5 pl-1 transition hover:border-(--border-strong)"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#171717] text-[10px] font-semibold text-white dark:bg-white dark:text-[#171717]">
                  {initials(currentUser.name)}
                </span>
                <span className="hidden max-w-27.5 truncate text-xs font-medium text-(--ink-primary) md:inline">
                  {currentUser.name.split(" ")[0]}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-(--ink-muted)" />
              </button>

              {userMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setUserMenuOpen(false)}
                  />
                  <div className="takar-mini-card absolute right-0 z-50 mt-2 w-60 overflow-hidden p-1.5 text-xs">
                    <div className="border-b border-(--border-subtle) px-2.5 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-(--ink-primary)">
                          {currentUser.name}
                        </span>
                        <span
                          className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${ROLE_META[currentUser.role].cls}`}
                        >
                          {ROLE_META[currentUser.role].label}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-(--ink-muted)">
                        {currentUser.email}
                      </div>
                    </div>

                    <div className="mt-1 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          setChangeOwnPasswordOpen(true);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-(--ink-secondary) transition hover:bg-(--bg-subtle) hover:text-(--ink-primary)"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>Alterar senha</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/15"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Sair da conta</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Body: Slim Left Rail + Main Canvas */}
      <div className="flex min-h-[calc(100vh-3.5rem)] flex-1">
        {/* Desktop Rail */}
        <aside
          className={`hidden shrink-0 border-r border-(--border-hairline) transition-all duration-200 lg:block ${
            sidebarExpanded ? "w-56" : "w-14"
          }`}
        >
          <div className="sticky top-14 h-[calc(100vh-3.5rem)]">{railContent(sidebarExpanded)}</div>
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-50 flex bg-black/35 backdrop-blur-[2px] lg:hidden"
            onClick={() => setMobileNavOpen(false)}
          >
            <div
              className="h-full w-64 border-r border-(--border-hairline) bg-(--bg-sidebar) shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex h-14 items-center justify-between border-b border-(--border-hairline) px-4">
                <span className="text-sm font-semibold text-(--ink-primary)">InfraDesk</span>
                <button
                  onClick={() => setMobileNavOpen(false)}
                  className="p-1 text-(--ink-muted) hover:text-(--ink-primary)"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="h-[calc(100%-3.5rem)]">{railContent(true)}</div>
            </div>
          </div>
        )}

        {/* Operational Workspace */}
        <div className="takar-canvas-bg flex min-w-0 flex-1 flex-col justify-between">
          <main className="mx-auto w-full max-w-380 flex-1 space-y-4 p-4 sm:p-5">
            {/* Page Sub-header (Takar Style: Title Left + Live Status Chips Right) */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h1 className="text-[19px] font-semibold tracking-[-0.02em] text-(--ink-primary)">
                  {isRequester ? "Meus chamados" : SECTION_TITLE[section]}
                </h1>
                {section === "overview" && selectedOuFocus !== "all" && (
                  <button
                    type="button"
                    onClick={() => setSelectedOuFocus("all")}
                    className="inline-flex items-center gap-1 rounded-md bg-[#171717] px-2 py-0.5 text-[11px] font-medium text-white dark:bg-white dark:text-[#171717]"
                  >
                    <span>OU: {shortOu(selectedOuFocus)}</span>
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              {!isRequester && summary && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-2 rounded-lg border border-(--border-hairline) bg-(--bg-surface)/95 px-3 py-1.5 text-[11.5px] text-(--ink-secondary) shadow-xs">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        demoMode ? "bg-amber-500" : "bg-emerald-500"
                      }`}
                    />
                    <span className="font-medium text-(--ink-primary)">
                      {demoMode ? "Sandbox" : "Live"}
                    </span>
                    <span className="text-(--ink-muted)">·</span>
                    <span className="tabular">última leitura {clockText || "--:--:--"}</span>
                  </div>

                  <div className="tabular inline-flex items-center gap-1.5 rounded-lg border border-(--border-hairline) bg-(--bg-surface)/95 px-3 py-1.5 text-[11.5px] font-medium text-(--ink-primary) shadow-xs">
                    <span>
                      {summary.fleet.online} de {summary.fleet.total} estações online
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Notice Toast Banner */}
            {notice && (
              <div
                className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs ${
                  notice.tone === "error"
                    ? "border-(--anomaly-border) bg-(--anomaly-bg) text-red-600 dark:text-red-400"
                    : "border-(--border-hairline) bg-(--bg-surface) text-(--ink-primary) shadow-xs"
                }`}
              >
                <span>{notice.text}</span>
                <button
                  onClick={() => setNotice(null)}
                  className="ml-4 text-[11px] font-medium text-(--ink-muted) hover:text-(--ink-primary)"
                >
                  Dispensar
                </button>
              </div>
            )}

            {/* TAB 1: TAKAR BENTO OVERVIEW */}
            {section === "overview" && summary && !isRequester && (
              <div className="space-y-4">
                <div className="grid gap-3.5 lg:grid-cols-12">
                  {/* LEFT COLUMN (3 cols): Sites/OUs Card + 2x2 KPI Mini-Cards */}
                  <div className="space-y-3.5 lg:col-span-3">
                    {/* Unidades (Sites) Card */}
                    <section className="takar-card p-3.5">
                      <div className="mb-2.5 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-(--ink-primary)">
                            Unidades
                          </h2>
                          <span className="tabular rounded-md bg-(--bg-subtle) px-1.5 py-0.5 text-[11px] font-medium text-(--ink-secondary)">
                            {groupedByOu.length}
                          </span>
                        </div>
                        {selectedOuFocus !== "all" && (
                          <button
                            onClick={() => setSelectedOuFocus("all")}
                            className="text-[11px] font-medium text-[#4e82b4] hover:underline"
                          >
                            Todas
                          </button>
                        )}
                      </div>

                      {groupedByOu.length === 0 ? (
                        <p className="py-4 text-center text-xs text-(--ink-muted)">
                          Nenhuma unidade inventariada.
                        </p>
                      ) : (
                        <div className="space-y-1">
                          {groupedByOu.map((ou, idx) => {
                            const selected = selectedOuFocus === ou.adOu;
                            const statusDot =
                              ou.warningCount > 0
                                ? "bg-red-500"
                                : ou.idleCount > 0
                                  ? "bg-amber-500"
                                  : "bg-emerald-500";
                            return (
                              <button
                                key={ou.adOu}
                                type="button"
                                onClick={() =>
                                  setSelectedOuFocus((cur) => (cur === ou.adOu ? "all" : ou.adOu))
                                }
                                className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition ${
                                  selected
                                    ? "bg-(--bg-subtle) ring-1 ring-(--border-hairline)"
                                    : "hover:bg-(--bg-subtle)/70"
                                }`}
                              >
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <span
                                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-semibold ${
                                      SITE_COLORS[idx % SITE_COLORS.length]
                                    }`}
                                  >
                                    {ou.department.slice(0, 2).toUpperCase()}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="truncate text-xs font-medium text-(--ink-primary)">
                                      {ou.department}
                                    </div>
                                    <div className="tabular truncate text-[11px] text-(--ink-muted)">
                                      {ou.items.length} nodes · {ou.avgCpu.toFixed(0)}% CPU
                                    </div>
                                  </div>
                                </div>
                                <span className={`h-2 w-2 shrink-0 rounded-full ${statusDot}`} />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </section>

                    {/* 2x2 Ultra-Minimal KPI Mini-Card Grid */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="takar-mini-card p-3.5">
                        <div className="text-[11px] text-(--ink-muted)">Carga CPU</div>
                        <div className="tabular mt-1.5 text-xl font-semibold tracking-[-0.02em] text-(--ink-primary)">
                          {avgCpuFocus.toFixed(1)}
                          <span className="ml-0.5 text-[11px] font-normal text-(--ink-muted)">
                            %
                          </span>
                        </div>
                      </div>

                      <div className="takar-mini-card p-3.5">
                        <div className="text-[11px] text-(--ink-muted)">Memória</div>
                        <div className="tabular mt-1.5 text-xl font-semibold tracking-[-0.02em] text-(--ink-primary)">
                          {avgRamFocus.toFixed(1)}
                          <span className="ml-0.5 text-[11px] font-normal text-(--ink-muted)">
                            %
                          </span>
                        </div>
                      </div>

                      <div className="takar-mini-card p-3.5">
                        <div className="text-[11px] text-(--ink-muted)">SLA no prazo</div>
                        <div className="tabular mt-1.5 text-xl font-semibold tracking-[-0.02em] text-(--ink-primary)">
                          {summary.tickets.slaCompliancePercent}
                          <span className="ml-0.5 text-[11px] font-normal text-(--ink-muted)">
                            %
                          </span>
                        </div>
                      </div>

                      <div
                        className={`takar-mini-card p-3.5 ${
                          totalOpenAlerts > 0
                            ? "border-(--anomaly-border) bg-(--anomaly-bg)"
                            : ""
                        }`}
                      >
                        <div className="text-[11px] text-(--ink-muted)">Alertas abertos</div>
                        <div
                          className={`tabular mt-1.5 text-xl font-semibold tracking-[-0.02em] ${
                            totalOpenAlerts > 0
                              ? "text-red-600 dark:text-red-400"
                              : "text-(--ink-primary)"
                          }`}
                        >
                          {totalOpenAlerts}
                          <span className="ml-1 text-[11px] font-normal text-(--ink-muted)">
                            {totalOpenAlerts === 1 ? "alerta" : "alertas"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* CENTER COLUMN (5 cols): Load Profile Chart + Alerts Feed */}
                  <div className="space-y-3.5 lg:col-span-5">
                    {/* Load Profile Card */}
                    <section className="takar-card p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-(--ink-primary)">
                            Perfil de carga ·{" "}
                            {selectedOuFocus === "all" ? "Frota AD" : shortOu(selectedOuFocus)}
                          </h2>
                        </div>
                        <span className="rounded-md border border-(--border-hairline) bg-(--bg-subtle) px-2 py-0.5 text-[11px] font-medium text-(--ink-secondary)">
                          Tempo real
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-1.5">
                          <span className="tabular text-2xl font-semibold tracking-[-0.02em] text-(--ink-primary)">
                            {avgCpuFocus.toFixed(1)}%
                          </span>
                          <span className="text-xs text-(--ink-muted)">CPU média agora</span>
                        </div>

                        {summary.fleet.warning > 0 ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                            {summary.fleet.warning}{" "}
                            {summary.fleet.warning === 1 ? "node em alerta" : "nodes em alerta"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Operação normal
                          </span>
                        )}
                      </div>

                      <div className="mt-2 mb-3 flex flex-wrap items-center gap-4 text-[11px] text-(--ink-muted)">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="inline-block h-0.5 w-3 rounded-full bg-[#4e82b4]" />
                          CPU por estação
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="inline-block h-0.5 w-3 border-t border-dashed border-[#9ca3af]" />
                          RAM
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[#fde8e8] ring-1 ring-[#f4b8b4] dark:bg-red-500/20" />
                          Anomalia (&ge;85%)
                        </span>
                      </div>

                      <FleetLoadChart
                        assets={overviewAssets.slice(0, 8)}
                        onSelectAsset={(id) => void handleInspectAsset(id)}
                      />
                    </section>

                    {/* Alerts Feed Card */}
                    <section className="takar-card p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-(--ink-primary)">
                            Alertas
                          </h2>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                              totalOpenAlerts > 0
                                ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400"
                                : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                totalOpenAlerts > 0 ? "bg-amber-500" : "bg-emerald-500"
                              }`}
                            />
                            {totalOpenAlerts} {totalOpenAlerts === 1 ? "aberto" : "abertos"}
                          </span>
                        </div>
                        <button
                          onClick={() => setSection("tickets")}
                          className="inline-flex items-center gap-0.5 text-[11.5px] font-medium text-[#4e82b4] hover:underline"
                        >
                          <span>Ver fila</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {urgentTickets.length === 0 && attentionAssets.length === 0 ? (
                        <div className="rounded-xl bg-(--bg-subtle) px-4 py-6 text-center text-xs text-(--ink-muted)">
                          Nenhum alerta crítico de telemetria ou violação de SLA no momento.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {urgentTickets.slice(0, 3).map((t) => (
                            <div
                              key={t.id}
                              onClick={() => void handleInspectTicket(t.id)}
                              className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-(--anomaly-border) bg-(--anomaly-bg) px-3.5 py-2.5 transition hover:brightness-98"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-[11px] text-(--ink-muted)">
                                  <AlertTriangle className="h-3 w-3 text-red-500" />
                                  <span className="font-mono font-medium text-red-600 dark:text-red-400">
                                    {t.code}
                                  </span>
                                  {t.assetHostname && <span>· {t.assetHostname}</span>}
                                </div>
                                <div className="mt-0.5 truncate text-xs font-medium text-(--ink-primary)">
                                  {t.title}
                                </div>
                              </div>
                              <span
                                className={`tabular shrink-0 rounded-md px-2 py-0.5 text-[11px] ${
                                  SLA_STYLE[t.slaState].badge
                                }`}
                              >
                                {formatMinutes(t.slaRemainingMinutes)}
                              </span>
                            </div>
                          ))}

                          {attentionAssets.slice(0, 3).map((a) => (
                            <div
                              key={a.id}
                              onClick={() => void handleInspectAsset(a.id)}
                              className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition hover:bg-(--bg-subtle) ${
                                a.status === "warning"
                                  ? "border-(--anomaly-border) bg-(--anomaly-bg)"
                                  : "border-(--border-hairline) bg-(--bg-surface)"
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`h-2 w-2 shrink-0 rounded-full ${
                                      STATUS_META[a.status].dot
                                    }`}
                                  />
                                  <span className="font-mono text-xs font-semibold text-(--ink-primary)">
                                    {a.hostname}
                                  </span>
                                  <span className="truncate text-[11px] text-(--ink-muted)">
                                    {a.department}
                                  </span>
                                </div>
                                <div className="mt-0.5 pl-4 text-[11px] text-(--ink-muted)">
                                  {a.loggedUser} · {a.ipAddress}
                                </div>
                              </div>
                              <div className="shrink-0">
                                {a.status === "warning" ? (
                                  <DeltaPill value={a.cpuPercent} />
                                ) : (
                                  <span className="tabular rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
                                    Ocioso {a.idleMinutes}m
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>

                  {/* RIGHT COLUMN (4 cols): Takar "Halls" / Asset Groups with Square Status Matrix Tiles */}
                  <div className="lg:col-span-4">
                    <section className="takar-card flex h-full flex-col p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-(--ink-primary)">
                            Grupos de nodes
                          </h2>
                          <span className="tabular rounded-md bg-(--bg-subtle) px-1.5 py-0.5 text-[11px] font-medium text-(--ink-secondary)">
                            {assets.length} ativos
                          </span>
                        </div>
                        <button
                          onClick={() => setSection("endpoints")}
                          className="inline-flex items-center gap-0.5 text-[11.5px] font-medium text-[#4e82b4] hover:underline"
                        >
                          <span>Inventário</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {groupedByOu.length === 0 ? (
                        <div className="flex flex-1 items-center justify-center rounded-xl bg-(--bg-subtle) p-6 text-center text-xs text-(--ink-muted)">
                          Nenhum node inventariado. Sincronize o Active Directory na aba Estações.
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {groupedByOu.map((group) => {
                            const hasAlert = group.warningCount > 0;
                            return (
                              <div
                                key={group.adOu}
                                className={`rounded-xl border p-3.5 transition ${
                                  hasAlert
                                    ? "border-(--anomaly-border) bg-(--anomaly-bg)"
                                    : "border-(--border-hairline) bg-(--bg-surface)"
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="truncate text-xs font-semibold text-(--ink-primary)">
                                      {group.department}
                                    </div>
                                    <div className="truncate font-mono text-[10.5px] text-(--ink-muted)">
                                      OU={shortOu(group.adOu)}
                                    </div>
                                  </div>
                                  <DeltaPill value={group.avgCpu} />
                                </div>

                                <div className="mt-2 flex items-baseline justify-between text-[11px] text-(--ink-muted)">
                                  <span className="tabular">
                                    Média{" "}
                                    <strong className="font-semibold text-(--ink-primary)">
                                      {group.avgCpu.toFixed(1)}%
                                    </strong>{" "}
                                    CPU
                                  </span>
                                  <span className="tabular">
                                    {group.items.filter((i) => i.status === "online").length}/
                                    {group.items.length} online
                                  </span>
                                </div>

                                {/* Signature Takar Square Status Matrix Tiles */}
                                <div className="mt-3 flex flex-wrap gap-1.5">
                                  {group.items.map((node, nodeIdx) => (
                                    <button
                                      key={node.id}
                                      type="button"
                                      onClick={() => void handleInspectAsset(node.id)}
                                      title={`${node.hostname} · CPU ${node.cpuPercent}% · RAM ${node.ramPercent}% (${STATUS_META[node.status].label})`}
                                      className={`tabular flex h-7 w-7 items-center justify-center rounded-md text-[10.5px] font-medium transition ${
                                        STATUS_META[node.status].tile
                                      }`}
                                    >
                                      {String(nodeIdx + 1).padStart(2, "0")}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="mt-auto pt-3">
                        <div className="flex flex-wrap items-center gap-3 border-t border-(--border-subtle) pt-2.5 text-[10.5px] text-(--ink-muted)">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-[3px] border border-(--border-hairline) bg-(--bg-surface)" />
                            Normal
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-[3px] bg-amber-500" />
                            Atenção
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-[3px] bg-red-500" />
                            Alerta
                          </span>
                        </div>
                      </div>
                    </section>
                  </div>
                </div>

                {/* BOTTOM ROW (12 cols): Meter Readings Table (7) + Recent Audit Events (5) */}
                <div className="grid gap-3.5 lg:grid-cols-12">
                  {/* Leituras dos nodes (Takar Meter Readings Table) */}
                  <section className="takar-card overflow-hidden lg:col-span-7">
                    <div className="flex items-center justify-between border-b border-(--border-subtle) px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-(--ink-primary)">
                          Leituras dos nodes
                        </h2>
                        <span className="tabular rounded-md bg-(--bg-subtle) px-1.5 py-0.5 text-[11px] font-medium text-(--ink-secondary)">
                          {onlineFocusCount} de {overviewAssets.length}
                        </span>
                      </div>
                      <button
                        onClick={() => setSection("endpoints")}
                        className="text-[11.5px] font-medium text-[#4e82b4] hover:underline"
                      >
                        Ver todos
                      </button>
                    </div>

                    {overviewAssets.length === 0 ? (
                      <div className="px-4 py-10 text-center text-xs text-(--ink-muted)">
                        Nenhuma estação encontrada.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-(--border-subtle) text-[11px] font-medium text-(--ink-muted)">
                              <th className="px-4 py-2.5 font-medium">Node</th>
                              <th className="px-4 py-2.5 font-medium">Unidade</th>
                              <th className="px-4 py-2.5 text-right font-medium">CPU</th>
                              <th className="px-4 py-2.5 text-right font-medium">vs base</th>
                              <th className="px-4 py-2.5 text-right font-medium">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-(--border-subtle)">
                            {overviewAssets.slice(0, 6).map((a) => {
                              const st = STATUS_META[a.status];
                              return (
                                <tr
                                  key={a.id}
                                  onClick={() => void handleInspectAsset(a.id)}
                                  className="cursor-pointer transition hover:bg-(--bg-subtle)/70"
                                >
                                  <td className="whitespace-nowrap px-4 py-2.5">
                                    <div className="font-medium text-(--ink-primary)">
                                      {a.hostname}
                                    </div>
                                    <div className="text-[11px] text-(--ink-muted)">
                                      {a.ipAddress}
                                    </div>
                                  </td>
                                  <td className="px-4 py-2.5 text-(--ink-secondary)">
                                    {a.department}
                                  </td>
                                  <td className="tabular whitespace-nowrap px-4 py-2.5 text-right font-medium text-(--ink-primary)">
                                    {a.cpuPercent.toFixed(1)}%
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                                    <DeltaPill value={a.cpuPercent} />
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                                    <span
                                      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium ${st.pill}`}
                                    >
                                      <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                                      {st.label}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  {/* Eventos recentes (Clean Light-Mode Stream) */}
                  <section className="takar-card flex flex-col overflow-hidden lg:col-span-5">
                    <div className="flex items-center justify-between border-b border-(--border-subtle) px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-(--ink-primary)">
                          Eventos recentes
                        </h2>
                        <span className="tabular rounded-md bg-(--bg-subtle) px-1.5 py-0.5 text-[11px] font-medium text-(--ink-secondary)">
                          {auditLogs.length}
                        </span>
                      </div>
                      <button
                        onClick={() => setSection("governance")}
                        className="text-[11.5px] font-medium text-[#4e82b4] hover:underline"
                      >
                        Auditoria completa
                      </button>
                    </div>

                    <div className="flex-1 divide-y divide-(--border-subtle) px-4">
                      {auditLogs.length === 0 ? (
                        <div className="py-10 text-center text-xs text-(--ink-muted)">
                          Sem eventos registrados no momento.
                        </div>
                      ) : (
                        auditLogs.slice(0, 6).map((log) => (
                          <div key={log.id} className="py-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded-md bg-(--bg-subtle) px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-(--ink-primary)">
                                {log.action}
                              </span>
                              <time className="tabular text-[11px] text-(--ink-muted)">
                                {new Date(log.createdAt).toLocaleTimeString("pt-BR", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </time>
                            </div>
                            <p className="mt-1 text-xs text-(--ink-secondary)">
                              {log.summary}
                            </p>
                            <div className="mt-0.5 text-[11px] text-(--ink-muted)">
                              {log.actorName} · {log.actorRole}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </section>
                </div>
              </div>
            )}

            {/* TAB 2: INVENTORY & ENDPOINTS */}
            {section === "endpoints" && !isRequester && (
              <div className="space-y-3.5">
                <div className="takar-mini-card flex flex-wrap items-center justify-between gap-2.5 p-3">
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <div className="relative min-w-60 max-w-sm flex-1">
                      <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-(--ink-muted)" />
                      <input
                        value={assetSearch}
                        onChange={(e) => setAssetSearch(e.target.value)}
                        placeholder="Buscar hostname, patrimônio, IP, usuário ou setor..."
                        className="w-full rounded-lg border border-(--border-hairline) bg-(--bg-subtle) py-1.5 pr-3 pl-8 text-xs outline-none transition focus:border-(--ink-primary) focus:bg-(--bg-surface)"
                      />
                    </div>

                    <select
                      value={assetOuFilter}
                      onChange={(e) => setAssetOuFilter(e.target.value)}
                      className="rounded-lg border border-(--border-hairline) bg-(--bg-subtle) px-2.5 py-1.5 text-xs outline-none focus:border-(--ink-primary)"
                    >
                      <option value="all">Todas as OUs</option>
                      {distinctOus.map((ou) => (
                        <option key={ou} value={ou}>
                          {shortOu(ou)}
                        </option>
                      ))}
                    </select>

                    <select
                      value={assetStatusFilter}
                      onChange={(e) => setAssetStatusFilter(e.target.value)}
                      className="rounded-lg border border-(--border-hairline) bg-(--bg-subtle) px-2.5 py-1.5 text-xs outline-none focus:border-(--ink-primary)"
                    >
                      <option value="all">Todos os status</option>
                      <option value="warning">Alerta</option>
                      <option value="online">Online</option>
                      <option value="idle">Ocioso (&ge;30m)</option>
                      <option value="offline">Offline</option>
                    </select>
                  </div>

                  <button
                    disabled={!canOperateInfra || busyAction}
                    onClick={() => void handleAdSync()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#2d2d2d] disabled:opacity-40 dark:bg-white dark:text-[#171717]"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${busyAction ? "animate-spin" : ""}`} />
                    <span>Sincronizar AD</span>
                  </button>
                </div>

                {filteredAssets.length === 0 ? (
                  <div className="takar-card px-5 py-12 text-center text-xs text-(--ink-muted)">
                    Nenhuma estação encontrada para o filtro atual. Execute o coletor ou clique em
                    &ldquo;Sincronizar AD&rdquo;.
                  </div>
                ) : (
                  <div className="takar-card overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-(--border-subtle) text-[11px] font-medium text-(--ink-muted)">
                            <th className="px-4 py-3 font-medium">Node / Patrimônio</th>
                            <th className="px-4 py-3 font-medium">IP / Sistema</th>
                            <th className="px-4 py-3 font-medium">Unidade / OU</th>
                            <th className="px-4 py-3 font-medium">Sessão</th>
                            <th className="px-4 py-3 font-medium">Status</th>
                            <th className="px-4 py-3 text-right font-medium">CPU</th>
                            <th className="px-4 py-3 text-right font-medium">RAM</th>
                            <th className="px-4 py-3 text-right font-medium">Disco</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-(--border-subtle)">
                          {filteredAssets.map((a) => {
                            const st = STATUS_META[a.status];
                            return (
                              <tr
                                key={a.id}
                                onClick={() => void handleInspectAsset(a.id)}
                                className="cursor-pointer transition hover:bg-(--bg-subtle)/70"
                              >
                                <td className="whitespace-nowrap px-4 py-3">
                                  <div className="font-medium text-(--ink-primary)">
                                    {a.hostname}
                                  </div>
                                  <div className="font-mono text-[10.5px] text-(--ink-muted)">
                                    {a.assetTag}
                                  </div>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3">
                                  <div className="font-mono text-[11.5px] text-(--ink-primary)">
                                    {a.ipAddress}
                                  </div>
                                  <div className="text-[11px] text-(--ink-muted)">
                                    {a.osName} {a.osVersion}
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="text-(--ink-primary)">{a.department}</div>
                                  <div className="font-mono text-[10.5px] text-(--ink-muted)">
                                    {shortOu(a.adOu)}
                                  </div>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-(--ink-secondary)">
                                  {a.loggedUser}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3">
                                  <span
                                    className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium ${st.pill}`}
                                  >
                                    <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                                    <span>{st.label}</span>
                                    {a.idleMinutes > 0 && <span>· {a.idleMinutes}m</span>}
                                  </span>
                                </td>
                                <td className="tabular whitespace-nowrap px-4 py-3 text-right font-medium">
                                  <span
                                    className={
                                      a.cpuPercent >= 90
                                        ? "text-red-600 dark:text-red-400"
                                        : "text-(--ink-primary)"
                                    }
                                  >
                                    {a.cpuPercent.toFixed(1)}%
                                  </span>
                                </td>
                                <td className="tabular whitespace-nowrap px-4 py-3 text-right text-(--ink-secondary)">
                                  {a.ramPercent.toFixed(1)}%
                                </td>
                                <td className="tabular whitespace-nowrap px-4 py-3 text-right text-(--ink-secondary)">
                                  {a.diskPercent.toFixed(1)}%
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: SERVICE DESK & SLA */}
            {section === "tickets" && (
              <div className="space-y-3.5">
                {isRequester && (
                  <div className="takar-mini-card flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
                    <div>
                      <div className="text-xs font-semibold text-(--ink-primary)">
                        Portal do colaborador · {currentUser.department}
                      </div>
                      <p className="mt-0.5 text-(--ink-secondary)">
                        Acompanhe em tempo real o andamento técnico e o SLA das suas solicitações.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setCreateTicketAssetId(null);
                        setCreateTicketOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2d2d2d] dark:bg-white dark:text-[#171717]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Nova solicitação</span>
                    </button>
                  </div>
                )}

                <div className="takar-mini-card flex flex-wrap items-center justify-between gap-2.5 p-3">
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <div className="relative min-w-55 max-w-sm flex-1">
                      <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-(--ink-muted)" />
                      <input
                        value={ticketSearch}
                        onChange={(e) => setTicketSearch(e.target.value)}
                        placeholder="Buscar protocolo, assunto, solicitante ou host..."
                        className="w-full rounded-lg border border-(--border-hairline) bg-(--bg-subtle) py-1.5 pr-3 pl-8 text-xs outline-none transition focus:border-(--ink-primary) focus:bg-(--bg-surface)"
                      />
                    </div>

                    <select
                      value={ticketPriorityFilter}
                      onChange={(e) => setTicketPriorityFilter(e.target.value)}
                      className="rounded-lg border border-(--border-hairline) bg-(--bg-subtle) px-2.5 py-1.5 text-xs outline-none focus:border-(--ink-primary)"
                    >
                      <option value="all">Todas as prioridades</option>
                      <option value="critical">P1 · Crítica (2h)</option>
                      <option value="high">P2 · Alta (8h)</option>
                      <option value="medium">P3 · Média (24h)</option>
                      <option value="low">P4 · Baixa (48h)</option>
                    </select>

                    {ticketView === "table" && (
                      <select
                        value={ticketStatusFilter}
                        onChange={(e) => setTicketStatusFilter(e.target.value)}
                        className="rounded-lg border border-(--border-hairline) bg-(--bg-subtle) px-2.5 py-1.5 text-xs outline-none focus:border-(--ink-primary)"
                      >
                        <option value="all">Todos os status</option>
                        <option value="open">Aberto</option>
                        <option value="in_progress">Em atendimento</option>
                        <option value="waiting_user">Aguardando</option>
                        <option value="resolved">Resolvido</option>
                      </select>
                    )}
                  </div>

                  <div className="inline-flex rounded-lg border border-(--border-hairline) bg-(--bg-subtle) p-0.5 text-xs">
                    <button
                      onClick={() => setTicketView("table")}
                      className={`rounded-md px-3 py-1 font-medium transition ${
                        ticketView === "table"
                          ? "bg-(--bg-surface) text-(--ink-primary) shadow-xs"
                          : "text-(--ink-secondary) hover:text-(--ink-primary)"
                      }`}
                    >
                      Lista
                    </button>
                    <button
                      onClick={() => setTicketView("kanban")}
                      className={`rounded-md px-3 py-1 font-medium transition ${
                        ticketView === "kanban"
                          ? "bg-(--bg-surface) text-(--ink-primary) shadow-xs"
                          : "text-(--ink-secondary) hover:text-(--ink-primary)"
                      }`}
                    >
                      Quadro
                    </button>
                  </div>
                </div>

                {filteredTickets.length === 0 ? (
                  <div className="takar-card px-5 py-12 text-center text-xs text-(--ink-muted)">
                    {isRequester
                      ? "Você não possui chamados registrados no momento."
                      : "Nenhum incidente encontrado para os filtros selecionados."}
                  </div>
                ) : ticketView === "table" ? (
                  <div className="takar-card overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-(--border-subtle) text-[11px] font-medium text-(--ink-muted)">
                            <th className="px-4 py-3 font-medium">Protocolo</th>
                            <th className="px-4 py-3 font-medium">Incidente / Solicitante</th>
                            <th className="px-4 py-3 font-medium">Node</th>
                            <th className="px-4 py-3 font-medium">Prioridade</th>
                            <th className="px-4 py-3 font-medium">Status</th>
                            <th className="px-4 py-3 font-medium">Responsável</th>
                            <th className="px-4 py-3 text-right font-medium">SLA</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-(--border-subtle)">
                          {filteredTickets.map((t) => {
                            const sla = SLA_STYLE[t.slaState];
                            const prio = PRIORITY_META[t.priority];
                            return (
                              <tr
                                key={t.id}
                                onClick={() => void handleInspectTicket(t.id)}
                                className="cursor-pointer transition hover:bg-(--bg-subtle)/70"
                              >
                                <td className="whitespace-nowrap px-4 py-3 font-mono font-medium text-[#4e82b4]">
                                  {t.code}
                                </td>
                                <td className="px-4 py-3">
                                  <div className="font-medium text-(--ink-primary)">
                                    {t.title}
                                  </div>
                                  <div className="text-[11px] text-(--ink-muted)">
                                    {t.requesterName} · {t.requesterDepartment}
                                  </div>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-(--ink-secondary)">
                                  {t.assetHostname || "—"}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3">
                                  <span
                                    className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] ${prio.cls}`}
                                  >
                                    <span className={`h-1.5 w-1.5 rounded-full ${prio.dot}`} />
                                    {prio.label}
                                  </span>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-(--ink-secondary)">
                                  {STATUS_LABEL[t.status]}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-(--ink-secondary)">
                                  {t.assigneeName || "Triagem N1"}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-right">
                                  <span
                                    className={`tabular inline-block rounded-md px-2 py-0.5 text-[11px] ${sla.badge}`}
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
                  </div>
                ) : (
                  <div className="grid gap-3.5 lg:grid-cols-4">
                    {KANBAN_COLUMNS.map((col) => {
                      const colTickets = filteredTickets.filter((t) => t.status === col.status);
                      return (
                        <div key={col.status} className="takar-card p-3.5">
                          <div className="mb-3 flex items-center justify-between">
                            <span className="text-xs font-semibold text-(--ink-primary)">
                              {col.title}
                            </span>
                            <span className="tabular rounded-md bg-(--bg-subtle) px-1.5 py-0.5 text-[11px] font-medium text-(--ink-secondary)">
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
                                  className={`cursor-pointer rounded-xl border p-3 transition hover:border-(--border-strong) ${
                                    t.priority === "critical"
                                      ? "border-(--anomaly-border) bg-(--anomaly-bg)"
                                      : "border-(--border-hairline) bg-(--bg-subtle)/60"
                                  }`}
                                >
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span className="font-mono font-medium text-[#4e82b4]">
                                      {t.code}
                                    </span>
                                    <span className={`tabular ${sla.text}`}>
                                      {formatMinutes(t.slaRemainingMinutes)}
                                    </span>
                                  </div>
                                  <p className="mt-1.5 line-clamp-2 text-xs font-medium text-(--ink-primary)">
                                    {t.title}
                                  </p>
                                  <div className="mt-2.5 flex items-center justify-between text-[11px]">
                                    <span
                                      className={`rounded px-1.5 py-0.5 text-[10.5px] ${prio.cls}`}
                                    >
                                      {prio.label}
                                    </span>
                                    <span className="truncate pl-2 text-(--ink-muted)">
                                      {t.assetHostname || t.assigneeName || "N1"}
                                    </span>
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
              <div className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="takar-mini-card p-3.5">
                    <div className="text-[11px] text-(--ink-muted)">Total de usuários</div>
                    <div className="tabular mt-1.5 text-xl font-semibold tracking-[-0.02em]">
                      {users.length}
                    </div>
                  </div>
                  <div className="takar-mini-card p-3.5">
                    <div className="text-[11px] text-(--ink-muted)">Contas ativas</div>
                    <div className="tabular mt-1.5 text-xl font-semibold tracking-[-0.02em]">
                      {users.filter((u) => u.active).length}
                      <span className="ml-1 text-[11px] font-normal text-(--ink-muted)">
                        / {users.length}
                      </span>
                    </div>
                  </div>
                  <div className="takar-mini-card p-3.5">
                    <div className="text-[11px] text-(--ink-muted)">Operação TI</div>
                    <div className="tabular mt-1.5 text-xl font-semibold tracking-[-0.02em]">
                      {users.filter((u) => u.role === "admin" || u.role === "technician").length}
                    </div>
                  </div>
                  <div className="takar-mini-card p-3.5">
                    <div className="text-[11px] text-(--ink-muted)">Portal &amp; auditoria</div>
                    <div className="tabular mt-1.5 text-xl font-semibold tracking-[-0.02em]">
                      {users.filter((u) => u.role === "requester" || u.role === "viewer").length}
                    </div>
                  </div>
                </div>

                <div className="takar-mini-card flex flex-wrap items-center justify-between gap-2.5 p-3">
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <div className="relative min-w-60 max-w-sm flex-1">
                      <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-(--ink-muted)" />
                      <input
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Buscar usuário, e-mail, setor ou cargo..."
                        className="w-full rounded-lg border border-(--border-hairline) bg-(--bg-subtle) py-1.5 pr-3 pl-8 text-xs outline-none transition focus:border-(--ink-primary) focus:bg-(--bg-surface)"
                      />
                    </div>

                    <select
                      value={userRoleFilter}
                      onChange={(e) => setUserRoleFilter(e.target.value)}
                      className="rounded-lg border border-(--border-hairline) bg-(--bg-subtle) px-2.5 py-1.5 text-xs outline-none focus:border-(--ink-primary)"
                    >
                      <option value="all">Todos os perfis</option>
                      <option value="admin">Admin</option>
                      <option value="technician">Técnico N2</option>
                      <option value="requester">Solicitante</option>
                      <option value="viewer">Auditoria</option>
                    </select>

                    <select
                      value={userActiveFilter}
                      onChange={(e) => setUserActiveFilter(e.target.value)}
                      className="rounded-lg border border-(--border-hairline) bg-(--bg-subtle) px-2.5 py-1.5 text-xs outline-none focus:border-(--ink-primary)"
                    >
                      <option value="all">Todos os estados</option>
                      <option value="active">Ativos</option>
                      <option value="inactive">Inativos</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setDbResetModalOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-600 hover:text-white dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-400"
                    >
                      <Database className="h-3.5 w-3.5" />
                      <span>Resetar banco</span>
                    </button>

                    <button
                      onClick={() => setUserFormModalState({ open: true, editingUser: null })}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#2d2d2d] dark:bg-white dark:text-[#171717]"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Novo usuário</span>
                    </button>
                  </div>
                </div>

                <div className="takar-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-(--border-subtle) text-[11px] font-medium text-(--ink-muted)">
                          <th className="px-4 py-3 font-medium">Usuário</th>
                          <th className="px-4 py-3 font-medium">E-mail</th>
                          <th className="px-4 py-3 font-medium">Setor</th>
                          <th className="px-4 py-3 font-medium">Perfil</th>
                          <th className="px-4 py-3 font-medium">Status</th>
                          <th className="px-4 py-3 font-medium">Último acesso</th>
                          <th className="px-4 py-3 text-right font-medium">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-(--border-subtle)">
                        {filteredUsers.map((u) => {
                          const isSelf = u.id === currentUser.id;
                          const roleMeta = ROLE_META[u.role];
                          return (
                            <tr key={u.id} className="transition hover:bg-(--bg-subtle)/70">
                              <td className="px-4 py-3">
                                <div className="font-medium text-(--ink-primary)">
                                  {u.name}
                                  {isSelf && (
                                    <span className="ml-1.5 rounded bg-(--bg-subtle) px-1.5 py-0.5 text-[10px] font-medium text-(--ink-secondary)">
                                      Você
                                    </span>
                                  )}
                                </div>
                                {u.jobTitle && (
                                  <div className="text-[11px] text-(--ink-muted)">
                                    {u.jobTitle}
                                  </div>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-(--ink-secondary)">
                                {u.email}
                              </td>
                              <td className="px-4 py-3 text-(--ink-secondary)">
                                {u.department}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <span
                                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${roleMeta.cls}`}
                                >
                                  {roleMeta.label}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                                    u.active
                                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                                      : "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400"
                                  }`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      u.active ? "bg-emerald-500" : "bg-red-500"
                                    }`}
                                  />
                                  {u.active ? "Ativo" : "Inativo"}
                                </span>
                              </td>
                              <td className="tabular whitespace-nowrap px-4 py-3 text-[11px] text-(--ink-muted)">
                                {u.lastLoginAt
                                  ? new Date(u.lastLoginAt).toLocaleString("pt-BR", {
                                      dateStyle: "short",
                                      timeStyle: "short",
                                    })
                                  : "Nunca"}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1.5 text-[11px]">
                                  <button
                                    onClick={() =>
                                      setUserFormModalState({ open: true, editingUser: u })
                                    }
                                    className="rounded-md border border-(--border-hairline) bg-(--bg-surface) px-2 py-1 font-medium text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary)"
                                  >
                                    Editar
                                  </button>
                                  <button
                                    onClick={() => setResetPasswordTarget(u)}
                                    className="rounded-md border border-(--border-hairline) bg-(--bg-surface) px-2 py-1 font-medium text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary)"
                                  >
                                    Senha
                                  </button>
                                  {!isSelf && (
                                    <>
                                      <button
                                        onClick={() => void handleToggleUserActive(u)}
                                        className="rounded-md border border-(--border-hairline) bg-(--bg-surface) px-2 py-1 font-medium text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary)"
                                      >
                                        {u.active ? "Bloquear" : "Ativar"}
                                      </button>
                                      <button
                                        onClick={() => void handleDeleteUser(u)}
                                        className="rounded-md bg-red-50 px-2 py-1 font-medium text-red-600 hover:bg-red-600 hover:text-white dark:bg-red-500/15 dark:text-red-400"
                                      >
                                        Excluir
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
              </div>
            )}

            {/* TAB 5: GOVERNANCE, AUDIT LOGS & CLI COLLECTORS */}
            {section === "governance" && !isRequester && (
              <div className="space-y-4">
                <div className="grid gap-3.5 lg:grid-cols-2">
                  <div className="takar-card p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-[13px] font-semibold text-(--ink-primary)">
                          Agente Node.js (Windows &amp; Linux)
                        </h3>
                        <p className="text-[11px] text-(--ink-muted)">
                          Coleta local de telemetria de CPU, RAM, disco e processos
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          void copyCommand(
                            "node-agent",
                            'npm --prefix agent run collect:once -- --url "http://localhost:3333" --ou "OU=Engenharia,DC=corp,DC=local"'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-(--border-hairline) bg-(--bg-subtle) px-2.5 py-1 text-[11px] font-medium text-(--ink-secondary) hover:text-(--ink-primary)"
                      >
                        {copiedCmd === "node-agent" ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-500" /> Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Copiar
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="mt-3 overflow-x-auto rounded-xl bg-[#171717] p-3.5 font-mono text-[11.5px] text-neutral-100">
                      {`$ npm --prefix agent run collect:once -- \\
    --url "http://localhost:3333" \\
    --key "idk_live_agent_9f8e7d6c5b4a"`}
                    </pre>
                  </div>

                  <div className="takar-card p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-[13px] font-semibold text-(--ink-primary)">
                          Descoberta Active Directory (PowerShell / WinRM)
                        </h3>
                        <p className="text-[11px] text-(--ink-muted)">
                          Sincronização em lote de estações via LDAP e CIM
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          void copyCommand(
                            "ps-agent",
                            '.\\agent\\scripts\\Collect-ADEndpoints.ps1 -ApiUrl "http://localhost:3333" -SearchBaseOU "OU=Workstations,DC=corp,DC=local"'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-(--border-hairline) bg-(--bg-subtle) px-2.5 py-1 text-[11px] font-medium text-(--ink-secondary) hover:text-(--ink-primary)"
                      >
                        {copiedCmd === "ps-agent" ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-500" /> Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Copiar
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="mt-3 overflow-x-auto rounded-xl bg-[#171717] p-3.5 font-mono text-[11.5px] text-neutral-100">
                      {`PS> .\\agent\\scripts\\Collect-ADEndpoints.ps1 \`
      -ApiUrl "http://localhost:3333" \`
      -SearchBaseOU "OU=Workstations,DC=corp,DC=local"`}
                    </pre>
                  </div>
                </div>

                {/* Full Audit Log Table */}
                <div className="takar-card overflow-hidden">
                  <div className="flex items-center justify-between border-b border-(--border-subtle) px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-(--ink-secondary)" />
                      <h2 className="text-[13px] font-semibold text-(--ink-primary)">
                        Trilha de auditoria
                      </h2>
                      <span className="tabular rounded-md bg-(--bg-subtle) px-1.5 py-0.5 text-[11px] font-medium text-(--ink-secondary)">
                        {auditLogs.length} eventos
                      </span>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-(--border-subtle) text-[11px] font-medium text-(--ink-muted)">
                          <th className="px-4 py-2.5 font-medium">Data / Hora</th>
                          <th className="px-4 py-2.5 font-medium">Operador</th>
                          <th className="px-4 py-2.5 font-medium">Evento</th>
                          <th className="px-4 py-2.5 font-medium">Descrição</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-(--border-subtle)">
                        {auditLogs.map((l) => (
                          <tr key={l.id} className="hover:bg-(--bg-subtle)/60">
                            <td className="tabular whitespace-nowrap px-4 py-2.5 text-[11px] text-(--ink-muted)">
                              {new Date(l.createdAt).toLocaleString("pt-BR", {
                                dateStyle: "short",
                                timeStyle: "medium",
                              })}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5">
                              <span className="font-medium text-(--ink-primary)">
                                {l.actorName}
                              </span>{" "}
                              <span className="text-[11px] text-(--ink-muted)">
                                ({l.actorRole})
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5">
                              <span className="rounded-md bg-(--bg-subtle) px-2 py-0.5 font-mono text-[10.5px] font-medium text-(--ink-primary)">
                                {l.action}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-(--ink-secondary)">{l.summary}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </main>

          {/* Subtle Minimal Footer */}
          <footer className="border-t border-(--border-hairline) bg-(--bg-surface) px-5 py-2 text-[11px] text-(--ink-muted)">
            <div className="mx-auto flex max-w-380 flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span>InfraDesk v2.1</span>
                <span className="hidden sm:inline">· Fastify + SQLite WAL</span>
                <span className="hidden md:inline">· Perfil {ROLE_META[currentUser.role].label}</span>
              </div>
              <div className="tabular flex items-center gap-3">
                <span>{assets.length} estações</span>
                <span>· {activeMyTicketsCount} chamados ativos</span>
              </div>
            </div>
          </footer>
        </div>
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
            setNotice({ tone: "normal", text: `Chamado ${created.code} registrado com sucesso.` });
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
              text: `Usuário ${created.email} (${ROLE_META[created.role].label}) criado.`,
            });
          }}
          onUpdate={async (id, patch) => {
            const updated = await apiClient.updateUser(id, patch);
            if (updated.id === currentUser.id) {
              setCurrentUser(updated);
            }
            await refreshAll();
            setNotice({ tone: "normal", text: `Cadastro de ${updated.email} atualizado.` });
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
              text: `Senha redefinida para ${updated.email}.`,
            });
          }}
        />
      )}

      {changeOwnPasswordOpen && (
        <ChangePasswordModal
          onClose={() => setChangeOwnPasswordOpen(false)}
          onSubmit={async (currentPass, newPass) => {
            await apiClient.changeOwnPassword(currentPass, newPass);
            setNotice({ tone: "normal", text: "Sua senha foi atualizada com sucesso." });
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
                  ? "Banco resetado para produção limpa (mantida apenas a conta Admin padrão)."
                  : "Banco reinicializado com ambiente de demonstração.",
            });
          }}
        />
      )}
    </div>
  );
}
