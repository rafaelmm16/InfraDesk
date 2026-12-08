"use client";

import React, { useState } from "react";
import { Database, KeyRound, ShieldCheck, X } from "lucide-react";
import type { Role, User } from "@/lib/types";

const ROLE_DESCRIPTIONS: Record<Role, string> = {
  admin: "ROOT / ADMIN — Acesso irrestrito: CMDB, chamados, syslog, diretório IAM e reset do banco.",
  technician: "NOC / TECH N2 — Gerencia nodes/AD, telemetria e atende toda a fila de incidentes.",
  requester: "REQUESTER — Portal de colaborador: abre e acompanha exclusivamente os próprios chamados.",
  viewer: "AUDIT / RO — Somente leitura em dashboards, nodes, chamados e trilha de auditoria.",
};

interface UserFormModalProps {
  editingUser: User | null;
  currentUserId: string;
  onClose: () => void;
  onCreate: (data: {
    name: string;
    email: string;
    password: string;
    role: Role;
    department: string;
    jobTitle: string;
    active: boolean;
  }) => Promise<void>;
  onUpdate: (
    id: string,
    patch: {
      name: string;
      email: string;
      role: Role;
      department: string;
      jobTitle: string;
      active: boolean;
    }
  ) => Promise<void>;
}

export function UserFormModal({
  editingUser,
  currentUserId,
  onClose,
  onCreate,
  onUpdate,
}: UserFormModalProps) {
  const isSelf = editingUser?.id === currentUserId;
  const [name, setName] = useState(editingUser?.name ?? "");
  const [email, setEmail] = useState(editingUser?.email ?? "");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>(editingUser?.role ?? "requester");
  const [department, setDepartment] = useState(editingUser?.department ?? "");
  const [jobTitle, setJobTitle] = useState(editingUser?.jobTitle ?? "");
  const [active, setActive] = useState(editingUser?.active ?? true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateTempPassword = () => {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    setPassword(`Infra@${suffix}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (editingUser) {
        await onUpdate(editingUser.id, {
          name,
          email,
          role,
          department,
          jobTitle,
          active,
        });
      } else {
        await onCreate({
          name,
          email,
          password,
          role,
          department,
          jobTitle,
          active,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar usuário.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    "w-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] outline-none focus:border-[var(--accent-primary)] disabled:opacity-50";
  const labelCls =
    "mb-1 block font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-secondary)]";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
            <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>
              {editingUser ? "IAM_DIRECTORY // EDITAR IDENTIDADE" : "IAM_DIRECTORY // PROVISIONAR CONTA"}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-5 text-xs">
          {error && (
            <div className="border-l-2 border-red-500 bg-red-500/10 px-3 py-2 font-[family-name:var(--font-mono)] text-[11.5px] text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Nome completo *</label>
              <input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Ana Paula Ribeiro"
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>E-mail corporativo *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ana.ribeiro@empresa.com.br"
                className={`${inputCls} font-[family-name:var(--font-mono)]`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Setor / Unidade *</label>
              <input
                required
                minLength={2}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Ex: Infraestrutura & Redes"
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Cargo / Função</label>
              <input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Ex: Analista SysAdmin"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>Escopo de Permissão (RBAC) *</label>
            <select
              disabled={isSelf}
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className={`${inputCls} font-[family-name:var(--font-mono)]`}
            >
              <option value="requester">REQUESTER — Solicitante / Colaborador</option>
              <option value="technician">NOC / TECH N2 — Suporte &amp; Infraestrutura</option>
              <option value="viewer">AUDIT / RO — Governança (Somente Leitura)</option>
              <option value="admin">ROOT / ADMIN — Administrador do Sistema</option>
            </select>
            <p className="mt-1.5 font-[family-name:var(--font-mono)] text-[10.5px] text-[var(--ink-muted)]">
              {ROLE_DESCRIPTIONS[role]}
            </p>
          </div>

          {!editingUser && (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-secondary)]">
                  Credencial Inicial (mín. 6 caracteres) *
                </label>
                <button
                  type="button"
                  onClick={generateTempPassword}
                  className="font-[family-name:var(--font-mono)] text-[10.5px] text-[var(--accent-primary)] hover:underline"
                >
                  GERAR_CHAVE
                </button>
              </div>
              <input
                type="text"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Defina uma senha inicial"
                className={`${inputCls} font-[family-name:var(--font-mono)]`}
              />
            </div>
          )}

          <div className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2">
            <label className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-[11px] font-medium text-[var(--ink-primary)]">
              <input
                type="checkbox"
                disabled={isSelf}
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              <span>TOKEN_ENABLED (permitir autenticação JWT)</span>
            </label>
            {isSelf && (
              <p className="mt-1 font-[family-name:var(--font-mono)] text-[10.5px] text-[var(--ink-muted)]">
                Proteção ativa: sua própria sessão ROOT não pode ser revogada.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-3.5 font-[family-name:var(--font-mono)]">
            <button
              type="button"
              onClick={onClose}
              className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-1.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              CANCELAR
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bg-[var(--accent-primary)] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {submitting
                ? "PROCESSANDO..."
                : editingUser
                  ? "SALVAR ALTERAÇÕES"
                  : "PROVISIONAR CONTA"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AdminResetPasswordModalProps {
  targetUser: User;
  onClose: () => void;
  onConfirm: (userId: string, newPassword: string) => Promise<void>;
}

export function AdminResetPasswordModal({
  targetUser,
  onClose,
  onConfirm,
}: AdminResetPasswordModalProps) {
  const [newPassword, setNewPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateTemp = () => {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    setNewPassword(`Infra@${suffix}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onConfirm(targetUser.id, newPassword);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao redefinir senha.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
            <KeyRound className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>IAM_KEY_ROTATION // REDEFINIR SENHA</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-5 text-xs">
          {error && (
            <div className="border-l-2 border-red-500 bg-red-500/10 px-3 py-2 font-[family-name:var(--font-mono)] text-[11.5px] text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2">
            <div className="font-medium text-[var(--ink-primary)]">{targetUser.name}</div>
            <div className="font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
              {targetUser.email}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-secondary)]">
                Nova Chave de Acesso *
              </label>
              <button
                type="button"
                onClick={generateTemp}
                className="font-[family-name:var(--font-mono)] text-[10.5px] text-[var(--accent-primary)] hover:underline"
              >
                GERAR_CHAVE
              </button>
            </div>
            <input
              type="text"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Mínimo de 6 caracteres"
              className="w-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-xs text-[var(--ink-primary)] outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-3.5 font-[family-name:var(--font-mono)]">
            <button
              type="button"
              onClick={onClose}
              className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-1.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              CANCELAR
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bg-[var(--accent-primary)] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {submitting ? "ROTACIONANDO..." : "CONFIRMAR CREDENCIAL"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ChangePasswordModalProps {
  onClose: () => void;
  onSubmit: (currentPassword: string, newPassword: string) => Promise<void>;
}

export function ChangePasswordModal({ onClose, onSubmit }: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError("A confirmação da nova senha não confere.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(currentPassword, newPassword);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao alterar senha.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    "w-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-xs text-[var(--ink-primary)] outline-none focus:border-[var(--accent-primary)]";
  const labelCls =
    "mb-1 block font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-secondary)]";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
            <KeyRound className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>OPERATOR_SECURITY // ALTERAR SENHA</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-5 text-xs">
          {error && (
            <div className="border-l-2 border-red-500 bg-red-500/10 px-3 py-2 font-[family-name:var(--font-mono)] text-[11.5px] text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <div>
            <label className={labelCls}>Senha Atual *</label>
            <input
              type="password"
              required
              minLength={4}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Nova Senha (mín. 6 caracteres) *</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Confirmar Nova Senha *</label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-3.5 font-[family-name:var(--font-mono)]">
            <button
              type="button"
              onClick={onClose}
              className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-1.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              CANCELAR
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bg-[var(--accent-primary)] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {submitting ? "ATUALIZANDO..." : "SALVAR CREDENCIAL"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DatabaseResetModalProps {
  onClose: () => void;
  onConfirm: (mode: "clean" | "demo") => Promise<void>;
}

export function DatabaseResetModal({ onClose, onConfirm }: DatabaseResetModalProps) {
  const [mode, setMode] = useState<"clean" | "demo">("clean");
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onConfirm(mode);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-xs font-semibold uppercase tracking-wider text-red-500">
            <Database className="h-4 w-4" />
            <span>STORAGE_WIPE // RESETAR BANCO SQLITE</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="space-y-3.5 p-5 text-xs">
          <p className="leading-relaxed text-[var(--ink-secondary)]">
            Esta operação executa limpeza transacional de todos os nodes, amostras de telemetria,
            incidentes e contas adicionais no banco SQLite. Selecione o perfil de bootstrap:
          </p>

          <div className="space-y-2">
            <label
              className={`block cursor-pointer border p-3 ${
                mode === "clean"
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
              }`}
            >
              <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-[11.5px] font-semibold text-[var(--ink-primary)]">
                <input
                  type="radio"
                  name="resetMode"
                  checked={mode === "clean"}
                  onChange={() => setMode("clean")}
                />
                <span>CLEAN_PROD (Recomendado)</span>
              </div>
              <p className="mt-1 pl-5 text-[11px] text-[var(--ink-secondary)]">
                Remove todos os dados fictícios e mantém exclusivamente a conta ROOT inicial (
                <code className="font-[family-name:var(--font-mono)]">admin@infradesk.dev</code>).
              </p>
            </label>

            <label
              className={`block cursor-pointer border p-3 ${
                mode === "demo"
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
              }`}
            >
              <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-[11.5px] font-semibold text-[var(--ink-primary)]">
                <input
                  type="radio"
                  name="resetMode"
                  checked={mode === "demo"}
                  onChange={() => setMode("demo")}
                />
                <span>SEED_LAB_DEMO</span>
              </div>
              <p className="mt-1 pl-5 text-[11px] text-[var(--ink-secondary)]">
                Provisiona 4 perfis RBAC de laboratório, 6 servidores/estações AD e incidentes de teste.
              </p>
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-3.5 font-[family-name:var(--font-mono)]">
            <button
              type="button"
              onClick={onClose}
              className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-1.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              ABORTAR
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bg-red-600 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-white hover:bg-red-700 disabled:opacity-50"
            >
              {submitting ? "EXECUTANDO WIPE..." : "EXECUTAR RESET"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
