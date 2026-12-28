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
  Sparkles,
  Sun,
} from "lucide-react";
import { apiClient } from "@/lib/api";
import type { QuickLoginAccount, Role, User } from "@/lib/types";

const ROLE_SHORT_LABEL: Record<Role, { label: string; color: string }> = {
  admin: {
    label: "Admin",
    color: "bg-[#171717] text-white dark:bg-white dark:text-[#171717]",
  },
  technician: {
    label: "Técnico N2",
    color: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  },
  requester: {
    label: "Solicitante",
    color: "bg-(--bg-subtle) text-(--ink-secondary)",
  },
  viewer: {
    label: "Auditoria",
    color: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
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
    "w-full rounded-lg border border-(--border-hairline) bg-(--bg-subtle) px-3 py-2 text-xs text-(--ink-primary) outline-none transition focus:border-(--ink-primary) focus:bg-(--bg-surface)";

  return (
    <div className="takar-canvas-bg flex min-h-screen flex-col justify-between">
      {/* Top Bar */}
      <header className="border-b border-(--border-hairline) bg-(--bg-surface)">
        <div className="mx-auto flex h-14 max-w-350 items-center justify-between px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#171717] text-white dark:bg-white dark:text-[#171717]">
              <Sparkles className="h-3.5 w-3.5" />
            </div>
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-(--ink-primary)">
              InfraDesk
            </span>
            <span className="mx-1 h-4 w-px bg-(--border-hairline)" />
            <span className="rounded-md bg-(--bg-subtle) px-2 py-0.5 text-[11px] font-medium text-(--ink-secondary)">
              corp.infradesk.local
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-lg border border-(--border-hairline) bg-(--bg-surface) px-2.5 py-1.5 text-[11.5px] text-(--ink-secondary)">
              <span
                className={`h-2 w-2 rounded-full ${
                  isLiveApi ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              <span>{isLiveApi ? "Live · API online" : "Sandbox local"}</span>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              title="Alternar tema claro/escuro"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-(--border-hairline) bg-(--bg-surface) text-(--ink-secondary) transition hover:border-(--border-strong) hover:text-(--ink-primary)"
            >
              {darkTheme ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Card */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center px-4 py-10">
        <div className="takar-card grid w-full overflow-hidden lg:grid-cols-12">
          {/* Left Inverted Charcoal Brand Anchor */}
          <div className="flex flex-col justify-between bg-[#171717] p-7 text-neutral-200 lg:col-span-5">
            <div>
              <div className="inline-flex items-center gap-2 rounded-md bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white">
                <Sparkles className="h-3 w-3" />
                <span>InfraDesk v2.1</span>
                <span className="rounded bg-white px-1 py-0.2 text-[9.5px] font-semibold text-[#171717]">
                  Pro
                </span>
              </div>

              <h2 className="mt-5 text-xl font-semibold tracking-[-0.02em] text-white">
                Monitoramento de infraestrutura &amp; Active Directory
              </h2>
              <p className="mt-2.5 text-xs leading-relaxed text-neutral-400">
                Telemetria em tempo real de estações e servidores, inventário CMDB por unidade
                organizacional e gestão de chamados com controle de SLA.
              </p>

              <div className="mt-6 space-y-2.5 border-t border-white/10 pt-5 text-[11.5px]">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">Domínio AD</span>
                  <span className="font-mono text-neutral-100">
                    corp.infradesk.local
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">Autenticação</span>
                  <span className="text-neutral-100">JWT HS256 · RBAC</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">Telemetria</span>
                  <span className="text-emerald-400">REST + WebSocket</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">Métricas</span>
                  <span className="font-mono text-neutral-200">
                    /metrics
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-2 border-t border-white/10 pt-4 text-[11px] text-neutral-300">
              <div className="flex items-center gap-1.5">
                <Server className="h-3.5 w-3.5 text-[#60a5fa]" />
                <span>Sync AD / WinRM</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-emerald-400" />
                <span>Alertas de SLA</span>
              </div>
            </div>
          </div>

          {/* Right Sign-In Form */}
          <div className="flex flex-col justify-between bg-(--bg-surface) lg:col-span-7">
            <div>
              <div className="flex items-center justify-between border-b border-(--border-subtle) px-6 py-4">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-(--ink-muted)">
                    <ShieldCheck className="h-3.5 w-3.5 text-(--ink-primary)" />
                    <span>Acesso autenticado</span>
                  </div>
                  <h1 className="mt-0.5 text-[15px] font-semibold tracking-[-0.01em] text-(--ink-primary)">
                    Entrar na plataforma
                  </h1>
                </div>
                <span className="rounded-md bg-(--bg-subtle) px-2 py-0.5 font-mono text-[10.5px] text-(--ink-muted)">
                  :3333
                </span>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5 text-xs">
                {error && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
                    {error}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1.5 block text-[11.5px] font-medium text-(--ink-secondary)"
                  >
                    E-mail corporativo
                  </label>
                  <input
                    id="login-email"
                    name="email"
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
                  <label
                    htmlFor="login-password"
                    className="mb-1.5 block text-[11.5px] font-medium text-(--ink-secondary)"
                  >
                    Senha
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      name="password"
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
                      className="absolute top-2 right-2.5 text-(--ink-muted) hover:text-(--ink-primary)"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-[#171717] py-2.5 text-xs font-medium text-white transition hover:bg-[#2d2d2d] disabled:opacity-50 dark:bg-white dark:text-[#171717] dark:hover:bg-neutral-200"
                >
                  {submitting ? "Validando sessão..." : "Entrar"}
                </button>
              </form>
            </div>

            {/* Quick Access Accounts */}
            <div className="border-t border-(--border-subtle) bg-(--bg-subtle)/70 px-6 py-3.5 text-xs">
              <button
                type="button"
                onClick={() => setQuickOpen((o) => !o)}
                className="flex w-full items-center justify-between text-left text-[11.5px] font-medium text-(--ink-secondary) hover:text-(--ink-primary)"
              >
                <span>Contas rápidas de demonstração</span>
                {quickOpen ? (
                  <ChevronUp className="h-3.5 w-3.5 text-(--ink-muted)" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-(--ink-muted)" />
                )}
              </button>

              {quickOpen && (
                <div className="mt-3 space-y-2.5">
                  {apiOnline && (
                    <div className="flex items-center justify-between rounded-lg border border-(--border-hairline) bg-(--bg-surface) px-2.5 py-1.5 text-[11px]">
                      <span className="text-(--ink-muted)">Origem dos dados</span>
                      <div className="inline-flex rounded-md bg-(--bg-subtle) p-0.5">
                        <button
                          type="button"
                          onClick={() => setUseDemoSandbox(false)}
                          className={`rounded px-2 py-0.5 font-medium transition ${
                            !useDemoSandbox
                              ? "bg-[#171717] text-white dark:bg-white dark:text-[#171717]"
                              : "text-(--ink-secondary) hover:text-(--ink-primary)"
                          }`}
                        >
                          API SQLite
                        </button>
                        <button
                          type="button"
                          onClick={() => setUseDemoSandbox(true)}
                          className={`rounded px-2 py-0.5 font-medium transition ${
                            useDemoSandbox
                              ? "bg-[#171717] text-white dark:bg-white dark:text-[#171717]"
                              : "text-(--ink-secondary) hover:text-(--ink-primary)"
                          }`}
                        >
                          Sandbox
                        </button>
                      </div>
                    </div>
                  )}

                  {quickAccounts.length === 0 ? (
                    <p className="text-[11px] text-(--ink-muted)">
                      Nenhuma conta de demonstração ativa. Utilize suas credenciais acima.
                    </p>
                  ) : (
                    <div className="divide-y divide-(--border-subtle) overflow-hidden rounded-xl border border-(--border-hairline) bg-(--bg-surface)">
                      {quickAccounts.map((acc) => {
                        const meta = ROLE_SHORT_LABEL[acc.role];
                        return (
                          <button
                            key={acc.email}
                            type="button"
                            disabled={submitting}
                            onClick={() => void handleQuickAccountClick(acc)}
                            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition hover:bg-(--bg-subtle) disabled:opacity-50"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-medium text-(--ink-primary)">
                                {acc.name}
                              </div>
                              <div className="truncate text-[11px] text-(--ink-muted)">
                                {acc.email}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-md px-2 py-0.5 text-[10.5px] font-medium ${meta.color}`}
                            >
                              {meta.label}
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

      <footer className="border-t border-(--border-hairline) bg-(--bg-surface) py-3 text-center text-[11px] text-(--ink-muted)">
        InfraDesk · Monitoramento de Infraestrutura, CMDB Active Directory &amp; Service Desk
      </footer>
    </div>
  );
}
