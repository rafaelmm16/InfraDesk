"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Moon,
  Server,
  ShieldCheck,
  Sun,
  Terminal,
} from "lucide-react";
import { apiClient } from "@/lib/api";
import type { QuickLoginAccount, Role, User } from "@/lib/types";

const ROLE_SHORT_LABEL: Record<Role, { tag: string; color: string }> = {
  admin: {
    tag: "ROOT / ADMIN",
    color: "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-400",
  },
  technician: {
    tag: "NOC / TECH N2",
    color: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  },
  requester: {
    tag: "REQUESTER",
    color: "border-slate-500/40 bg-slate-500/10 text-[var(--ink-secondary)]",
  },
  viewer: {
    tag: "AUDIT / RO",
    color: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
};

interface LoginScreenProps {
  apiOnline: boolean;
  darkTheme: boolean;
  onToggleTheme: () => void;
  onAuthenticated: (result: { user: User; demoMode: boolean }) => void;
}

export function LoginScreen({
  apiOnline,
  darkTheme,
  onToggleTheme,
  onAuthenticated,
}: LoginScreenProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [quickOpen, setQuickOpen] = useState(true);
  const [useDemoSandbox, setUseDemoSandbox] = useState(!apiOnline);
  const [quickAccounts, setQuickAccounts] = useState<QuickLoginAccount[]>([]);

  useEffect(() => {
    setUseDemoSandbox(!apiOnline);
  }, [apiOnline]);

  useEffect(() => {
    let active = true;
    void apiClient.getQuickLoginAccounts(useDemoSandbox).then((list) => {
      if (active) setQuickAccounts(list);
    });
    return () => {
      active = false;
    };
  }, [useDemoSandbox]);

  const performLogin = async (targetEmail: string, targetPassword: string, forceDemo: boolean) => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiClient.loginWithCredentials(targetEmail, targetPassword, {
        forceDemo,
      });
      onAuthenticated(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível autenticar.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(email, password, useDemoSandbox);
  };

  const handleQuickAccountClick = async (acc: QuickLoginAccount) => {
    setEmail(acc.email);
    setPassword(acc.defaultPassword);
    await performLogin(acc.email, acc.defaultPassword, useDemoSandbox);
  };

  const isLiveApi = apiOnline && !useDemoSandbox;

  const inputCls =
    "w-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 font-[family-name:var(--font-mono)] text-xs text-[var(--ink-primary)] outline-none transition focus:border-[var(--accent-primary)]";

  return (
    <div className="infra-grid-bg flex min-h-screen flex-col justify-between bg-[var(--bg-canvas)]">
      {/* Top Infrastructure Status Bar */}
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between px-5 py-2.5">
          <div className="flex items-center gap-3">
            <div className="flex h-6 w-6 items-center justify-center border border-sky-500/40 bg-sky-500/15 font-[family-name:var(--font-mono)] text-[11px] font-bold text-sky-500">
              ID
            </div>
            <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-xs">
              <span className="font-semibold tracking-wider text-[var(--ink-primary)]">
                INFRADESK
              </span>
              <span className="text-[var(--ink-muted)]">//</span>
              <span className="text-[var(--ink-secondary)]">NOC &amp; AD CONTROL PLANE</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 font-[family-name:var(--font-mono)] text-[11px]">
              <span
                className={`h-2 w-2 rounded-full ${
                  isLiveApi
                    ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]"
                    : "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]"
                }`}
              />
              <span className="text-[var(--ink-secondary)]">
                {isLiveApi ? "API_LINK: ONLINE" : "MODE: LOCAL_SANDBOX"}
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              title="Alternar tema escuro/claro"
              className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1.5 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            >
              {darkTheme ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Control-Plane Gate */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center px-4 py-10">
        <div className="grid w-full overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl lg:grid-cols-12">
          {/* Left Technical Telemetry / System Architecture Panel */}
          <div className="flex flex-col justify-between border-b border-slate-800 bg-[#070b12] p-7 text-slate-200 lg:col-span-5 lg:border-r lg:border-b-0">
            <div>
              <div className="inline-flex items-center gap-2 border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 font-[family-name:var(--font-mono)] text-[10.5px] font-medium text-sky-400">
                <Terminal className="h-3 w-3" />
                <span>SYS_CONSOLE :: v2.1.0</span>
              </div>

              <h2 className="mt-5 text-lg font-semibold tracking-tight text-white">
                Infraestrutura, CMDB Active Directory &amp; Telemetria
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Console centralizado para monitoramento de estações e servidores, correlação
                automática de incidentes e governança de acessos.
              </p>

              <div className="mt-6 space-y-2.5 border-t border-slate-800/90 pt-5 font-[family-name:var(--font-mono)] text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">DOMAIN_FOREST</span>
                  <span className="text-slate-200">corp.infradesk.local</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">AUTH_PROTOCOL</span>
                  <span className="text-sky-400">JWT HS256 + SCRYPT</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">TELEMETRY_BUS</span>
                  <span className="text-slate-200">REST + WSS STREAM</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">OBSERVABILITY</span>
                  <span className="text-emerald-400">OPENMETRICS /metrics</span>
                </div>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-2 border-t border-slate-800/90 pt-4 font-[family-name:var(--font-mono)] text-[10.5px] text-slate-400">
              <div className="flex items-center gap-1.5">
                <Server className="h-3.5 w-3.5 text-sky-400" />
                <span>AD / WinRM Sync</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-emerald-400" />
                <span>SLA Auto-Alert</span>
              </div>
            </div>
          </div>

          {/* Right IAM Authentication Form */}
          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-6 py-4">
                <div>
                  <div className="flex items-center gap-1.5 font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    <span>IAM :: Autenticação de Operador</span>
                  </div>
                  <h1 className="mt-1 text-sm font-semibold text-[var(--ink-primary)]">
                    Iniciar sessão autenticada
                  </h1>
                </div>
                <span className="font-[family-name:var(--font-mono)] text-[10.5px] text-[var(--ink-muted)]">
                  PORT 3333
                </span>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5 text-xs">
                {error && (
                  <div className="border-l-2 border-red-500 bg-red-500/10 px-3 py-2 font-[family-name:var(--font-mono)] text-[11.5px] text-red-600 dark:text-red-400">
                    [AUTH_ERR] {error}
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-wider text-[var(--ink-secondary)]">
                    E-mail Corporativo
                  </label>
                  <input
                    type="email"
                    required
                    autoFocus
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="operador@infradesk.dev"
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-wider text-[var(--ink-secondary)]">
                    Chave / Senha de Acesso
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={4}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className={`${inputCls} pr-9`}
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute top-2 right-2.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-[var(--accent-primary)] py-2.5 font-[family-name:var(--font-mono)] text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  {submitting ? "VALIDANDO TOKEN JWT..." : "AUTENTICAR SESSÃO →"}
                </button>
              </form>
            </div>

            {/* Optional Quick-Access / Test Accounts Vault */}
            <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-6 py-3.5 text-xs">
              <button
                type="button"
                onClick={() => setQuickOpen((o) => !o)}
                className="flex w-full items-center justify-between text-left font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-wider text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                <span>DEV_VAULT :: Credenciais rápidas de teste</span>
                {quickOpen ? (
                  <ChevronUp className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                )}
              </button>

              {quickOpen && (
                <div className="mt-3 space-y-2.5">
                  {apiOnline && (
                    <div className="flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-[11px]">
                      <span className="text-[var(--ink-muted)]">DATA_SOURCE:</span>
                      <div className="inline-flex gap-1">
                        <button
                          type="button"
                          onClick={() => setUseDemoSandbox(false)}
                          className={`px-2 py-0.5 font-medium ${
                            !useDemoSandbox
                              ? "bg-[var(--accent-primary)] text-white"
                              : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                          }`}
                        >
                          SQLITE_API
                        </button>
                        <button
                          type="button"
                          onClick={() => setUseDemoSandbox(true)}
                          className={`px-2 py-0.5 font-medium ${
                            useDemoSandbox
                              ? "bg-[var(--accent-primary)] text-white"
                              : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                          }`}
                        >
                          SANDBOX_MEM
                        </button>
                      </div>
                    </div>
                  )}

                  {quickAccounts.length === 0 ? (
                    <p className="font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                      Nenhuma credencial padrão ativa neste banco. Utilize suas credenciais acima.
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                      {quickAccounts.map((acc) => {
                        const meta = ROLE_SHORT_LABEL[acc.role];
                        return (
                          <button
                            key={acc.email}
                            type="button"
                            disabled={submitting}
                            onClick={() => void handleQuickAccountClick(acc)}
                            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-medium text-[var(--ink-primary)]">
                                {acc.name}
                              </div>
                              <div className="truncate font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                                {acc.email}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 border px-2 py-0.5 font-[family-name:var(--font-mono)] text-[10px] font-medium ${meta.color}`}
                            >
                              {meta.tag}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 py-2.5 text-center font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
        INFRADESK ITSM &amp; ACTIVE DIRECTORY CMDB // RBAC ENFORCED // TLS &amp; JWT SESSION
      </footer>
    </div>
  );
}
