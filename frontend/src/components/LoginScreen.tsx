"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Eye, EyeOff, Lock, Moon, Sun } from "lucide-react";
import { apiClient } from "@/lib/api";
import type { QuickLoginAccount, Role, User } from "@/lib/types";

const ROLE_SHORT_LABEL: Record<Role, string> = {
  admin: "Admin",
  technician: "Técnico N2",
  requester: "Solicitante",
  viewer: "Auditoria",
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

  const inputCls =
    "w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink-primary)] outline-none focus:border-[var(--ink-primary)]";

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[var(--bg-canvas)]">
      {/* Top Header */}
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between px-5 py-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-5 w-5 items-center justify-center bg-[var(--ink-primary)] text-[10px] font-bold text-[var(--bg-surface)]">
              ID
            </div>
            <span className="text-sm font-semibold tracking-tight">InfraDesk</span>
            <span className="text-[var(--border-strong)]">/</span>
            <span className="font-[family-name:var(--font-mono)] text-xs text-[var(--ink-secondary)]">
              Autenticação
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-secondary)]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  apiOnline && !useDemoSandbox ? "bg-emerald-600" : "bg-amber-500"
                }`}
              />
              {apiOnline && !useDemoSandbox ? "api conectada" : "sandbox local"}
            </span>

            <button
              type="button"
              onClick={onToggleTheme}
              title="Alternar tema claro/escuro"
              className="rounded border border-[var(--border-hairline)] p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
            >
              {darkTheme ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Center Login Box */}
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-sm">
          <div className="border-b border-[var(--border-hairline)] px-6 py-4">
            <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
              <Lock className="h-3.5 w-3.5" />
              <span className="font-[family-name:var(--font-mono)]">corp.infradesk.local</span>
            </div>
            <h1 className="mt-1.5 text-base font-semibold tracking-tight text-[var(--ink-primary)]">
              Acessar console operacional
            </h1>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              Entre com sua credencial corporativa para acessar chamados ou inventário.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5 text-xs">
            {error && (
              <div className="border border-red-600/40 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <div>
              <label className="mb-1 block font-medium text-[var(--ink-secondary)]">
                E-mail corporativo
              </label>
              <input
                type="email"
                required
                autoFocus
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@empresa.com.br"
                className={inputCls}
              />
            </div>

            <div>
              <label className="mb-1 block font-medium text-[var(--ink-secondary)]">Senha</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={4}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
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
              className="w-full rounded bg-[var(--ink-primary)] py-2 text-xs font-semibold text-[var(--bg-surface)] hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "Autenticando..." : "Entrar"}
            </button>
          </form>

          {/* Optional Quick-Access / Test Accounts Drawer */}
          <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-6 py-3.5 text-xs">
            <button
              type="button"
              onClick={() => setQuickOpen((o) => !o)}
              className="flex w-full items-center justify-between text-left font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              <span>Atalho rápido · Contas de teste</span>
              {quickOpen ? (
                <ChevronUp className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
              )}
            </button>

            {quickOpen && (
              <div className="mt-3 space-y-2.5">
                {apiOnline && (
                  <div className="flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px]">
                    <span className="text-[var(--ink-secondary)]">Origem dos dados:</span>
                    <div className="inline-flex gap-1">
                      <button
                        type="button"
                        onClick={() => setUseDemoSandbox(false)}
                        className={`rounded px-2 py-0.5 font-medium ${
                          !useDemoSandbox
                            ? "bg-[var(--ink-primary)] text-[var(--bg-surface)]"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        }`}
                      >
                        Banco Real (API)
                      </button>
                      <button
                        type="button"
                        onClick={() => setUseDemoSandbox(true)}
                        className={`rounded px-2 py-0.5 font-medium ${
                          useDemoSandbox
                            ? "bg-[var(--ink-primary)] text-[var(--bg-surface)]"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        }`}
                      >
                        Demo Local
                      </button>
                    </div>
                  </div>
                )}

                {quickAccounts.length === 0 ? (
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    Nenhuma conta com senha padrão de teste ativa neste banco. Utilize seu e-mail e
                    senha cadastrados acima.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    {quickAccounts.map((acc) => (
                      <button
                        key={acc.email}
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleQuickAccountClick(acc)}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-medium text-[var(--ink-primary)]">
                            {acc.name}
                          </div>
                          <div className="truncate font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                            {acc.email}
                          </div>
                        </div>
                        <span className="shrink-0 border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 font-[family-name:var(--font-mono)] text-[10.5px] text-[var(--ink-secondary)]">
                          {ROLE_SHORT_LABEL[acc.role]}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="py-4 text-center font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
        InfraDesk ITSM &amp; Active Directory CMDB · Autenticação JWT RBAC
      </footer>
    </div>
  );
}
