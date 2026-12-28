"use client";

import React, { useState } from "react";
import { Database, KeyRound, ShieldCheck, X } from "lucide-react";
import type { Role, User } from "@/lib/types";

const ROLE_DESCRIPTIONS: Record<Role, string> = {
  admin: "Acesso total ao CMDB, chamados, auditoria, gestão de usuários e reset do banco.",
  technician: "Gerencia estações, sincronização AD, telemetria e toda a fila de incidentes.",
  requester: "Portal do colaborador: abre e acompanha exclusivamente os próprios chamados.",
  viewer: "Somente leitura em dashboards, estações, chamados e trilha de auditoria.",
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
    "w-full rounded-lg border border-(--border-hairline) bg-(--bg-subtle) px-3 py-2 text-xs text-(--ink-primary) outline-none transition focus:border-(--ink-primary) focus:bg-(--bg-surface) disabled:opacity-50";
  const labelCls = "mb-1.5 block text-[11.5px] font-medium text-(--ink-secondary)";

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/35 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="takar-card w-full max-w-lg overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-(--border-hairline) px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-semibold tracking-[-0.01em] text-(--ink-primary)">
            <ShieldCheck className="h-4 w-4 text-(--ink-secondary)" />
            <span>{editingUser ? "Editar usuário" : "Provisionar usuário"}</span>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-(--border-hairline) text-(--ink-muted) hover:text-(--ink-primary)"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-5 text-xs">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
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
                className={inputCls}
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
            <label className={labelCls}>Perfil de permissão (RBAC) *</label>
            <select
              disabled={isSelf}
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className={inputCls}
            >
              <option value="requester">Solicitante — Colaborador</option>
              <option value="technician">Técnico N2 — Suporte &amp; Infraestrutura</option>
              <option value="viewer">Auditoria — Somente Leitura</option>
              <option value="admin">Administrador — Acesso Total</option>
            </select>
            <p className="mt-1.5 text-[11px] text-(--ink-muted)">{ROLE_DESCRIPTIONS[role]}</p>
          </div>

          {!editingUser && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-[11.5px] font-medium text-(--ink-secondary)">
                  Senha inicial (mín. 6 caracteres) *
                </label>
                <button
                  type="button"
                  onClick={generateTempPassword}
                  className="text-[11px] font-medium text-[#4e82b4] hover:underline"
                >
                  Gerar senha
                </button>
              </div>
              <input
                type="text"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Defina uma senha inicial"
                className={`${inputCls} font-mono`}
              />
            </div>
          )}

          <div className="rounded-xl border border-(--border-hairline) bg-(--bg-subtle) px-3 py-2.5">
            <label className="flex items-center gap-2 text-xs font-medium text-(--ink-primary)">
              <input
                type="checkbox"
                disabled={isSelf}
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="rounded"
              />
              <span>Conta ativa (permitir login na plataforma)</span>
            </label>
            {isSelf && (
              <p className="mt-1 text-[11px] text-(--ink-muted)">
                Sua própria conta de administrador não pode ser desativada.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-(--border-subtle) pt-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-(--border-hairline) bg-(--bg-surface) px-3.5 py-2 text-xs font-medium text-(--ink-secondary) hover:bg-(--bg-subtle)"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#2d2d2d] disabled:opacity-50 dark:bg-white dark:text-[#171717]"
            >
              {submitting ? "Salvando..." : editingUser ? "Salvar alterações" : "Criar usuário"}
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
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/35 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="takar-card w-full max-w-md overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-(--border-hairline) px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-semibold tracking-[-0.01em] text-(--ink-primary)">
            <KeyRound className="h-4 w-4 text-(--ink-secondary)" />
            <span>Redefinir senha</span>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-(--border-hairline) text-(--ink-muted) hover:text-(--ink-primary)"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-5 text-xs">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="rounded-xl border border-(--border-hairline) bg-(--bg-subtle) px-3 py-2.5">
            <div className="font-medium text-(--ink-primary)">{targetUser.name}</div>
            <div className="text-[11px] text-(--ink-muted)">{targetUser.email}</div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[11.5px] font-medium text-(--ink-secondary)">
                Nova senha *
              </label>
              <button
                type="button"
                onClick={generateTemp}
                className="text-[11px] font-medium text-[#4e82b4] hover:underline"
              >
                Gerar senha
              </button>
            </div>
            <input
              type="text"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Mínimo de 6 caracteres"
              className="w-full rounded-lg border border-(--border-hairline) bg-(--bg-subtle) px-3 py-2 font-mono text-xs text-(--ink-primary) outline-none focus:border-(--ink-primary) focus:bg-(--bg-surface)"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-(--border-subtle) pt-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-(--border-hairline) bg-(--bg-surface) px-3.5 py-2 text-xs font-medium text-(--ink-secondary) hover:bg-(--bg-subtle)"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#2d2d2d] disabled:opacity-50 dark:bg-white dark:text-[#171717]"
            >
              {submitting ? "Salvando..." : "Confirmar senha"}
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
    "w-full rounded-lg border border-(--border-hairline) bg-(--bg-subtle) px-3 py-2 text-xs text-(--ink-primary) outline-none focus:border-(--ink-primary) focus:bg-(--bg-surface)";
  const labelCls = "mb-1.5 block text-[11.5px] font-medium text-(--ink-secondary)";

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/35 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="takar-card w-full max-w-md overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-(--border-hairline) px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-semibold tracking-[-0.01em] text-(--ink-primary)">
            <KeyRound className="h-4 w-4 text-(--ink-secondary)" />
            <span>Alterar minha senha</span>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-(--border-hairline) text-(--ink-muted) hover:text-(--ink-primary)"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-5 text-xs">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
              {error}
            </div>
          )}

          <div>
            <label className={labelCls}>Senha atual *</label>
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
            <label className={labelCls}>Nova senha (mín. 6 caracteres) *</label>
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
            <label className={labelCls}>Confirmar nova senha *</label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-(--border-subtle) pt-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-(--border-hairline) bg-(--bg-surface) px-3.5 py-2 text-xs font-medium text-(--ink-secondary) hover:bg-(--bg-subtle)"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#2d2d2d] disabled:opacity-50 dark:bg-white dark:text-[#171717]"
            >
              {submitting ? "Atualizando..." : "Salvar senha"}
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
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/35 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="takar-card w-full max-w-md overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-(--border-hairline) px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-semibold tracking-[-0.01em] text-red-600 dark:text-red-400">
            <Database className="h-4 w-4" />
            <span>Resetar banco de dados</span>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-(--border-hairline) text-(--ink-muted) hover:text-(--ink-primary)"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="space-y-3.5 p-5 text-xs">
          <p className="leading-relaxed text-(--ink-secondary)">
            Esta operação executa limpeza transacional de todos os nodes, amostras de telemetria,
            incidentes e contas adicionais no banco SQLite. Selecione o perfil inicial:
          </p>

          <div className="space-y-2">
            <label
              className={`block cursor-pointer rounded-xl border p-3 transition ${
                mode === "clean"
                  ? "border-[#171717] bg-(--bg-subtle) dark:border-white"
                  : "border-(--border-hairline) bg-(--bg-surface)"
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-(--ink-primary)">
                <input
                  type="radio"
                  name="resetMode"
                  checked={mode === "clean"}
                  onChange={() => setMode("clean")}
                />
                <span>Produção limpa (Recomendado)</span>
              </div>
              <p className="mt-1 pl-5 text-[11px] text-(--ink-secondary)">
                Remove dados fictícios e mantém apenas a conta Admin inicial (
                <code className="font-mono">admin@infradesk.dev</code>).
              </p>
            </label>

            <label
              className={`block cursor-pointer rounded-xl border p-3 transition ${
                mode === "demo"
                  ? "border-[#171717] bg-(--bg-subtle) dark:border-white"
                  : "border-(--border-hairline) bg-(--bg-surface)"
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-(--ink-primary)">
                <input
                  type="radio"
                  name="resetMode"
                  checked={mode === "demo"}
                  onChange={() => setMode("demo")}
                />
                <span>Ambiente de demonstração</span>
              </div>
              <p className="mt-1 pl-5 text-[11px] text-(--ink-secondary)">
                Provisiona 4 perfis RBAC de laboratório, 6 servidores/estações AD e incidentes de teste.
              </p>
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-(--border-subtle) pt-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-(--border-hairline) bg-(--bg-surface) px-3.5 py-2 text-xs font-medium text-(--ink-secondary) hover:bg-(--bg-subtle)"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
            >
              {submitting ? "Resetando..." : "Executar reset"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
