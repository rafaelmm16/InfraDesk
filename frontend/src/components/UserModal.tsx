"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import type { Role, User } from "@/lib/types";

const ROLE_DESCRIPTIONS: Record<Role, string> = {
  admin: "Acesso irrestrito: inventário, chamados, auditoria, gestão de usuários e reset do sistema.",
  technician: "Operação técnica: gerencia ativos/AD, telemetria e atende todos os chamados de TI.",
  requester: "Colaborador: abre chamados e acompanha/responde exclusivamente suas próprias solicitações.",
  viewer: "Somente leitura: consulta indicadores, inventário, chamados e trilha de auditoria.",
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
    "w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] outline-none focus:border-[var(--ink-primary)] disabled:opacity-50";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            {editingUser ? "Editar usuário" : "Cadastrar novo usuário"}
          </h2>
          <button
            onClick={onClose}
            className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-5 text-xs">
          {error && (
            <div className="border border-red-600/40 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-medium text-[var(--ink-secondary)]">
                Nome completo *
              </label>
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
              <label className="mb-1 block font-medium text-[var(--ink-secondary)]">
                E-mail corporativo *
              </label>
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
              <label className="mb-1 block font-medium text-[var(--ink-secondary)]">Setor *</label>
              <input
                required
                minLength={2}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Ex: Financeiro & Contábil"
                className={inputCls}
              />
            </div>

            <div>
              <label className="mb-1 block font-medium text-[var(--ink-secondary)]">
                Cargo / Função
              </label>
              <input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Ex: Analista Contábil"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium text-[var(--ink-secondary)]">
              Perfil de acesso (RBAC) *
            </label>
            <select
              disabled={isSelf}
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className={inputCls}
            >
              <option value="requester">Solicitante / Colaborador</option>
              <option value="technician">Técnico de Suporte / Infra</option>
              <option value="viewer">Auditoria / Governança (Leitura)</option>
              <option value="admin">Administrador do Sistema</option>
            </select>
            <p className="mt-1 text-[11px] text-[var(--ink-muted)]">{ROLE_DESCRIPTIONS[role]}</p>
          </div>

          {!editingUser && (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="font-medium text-[var(--ink-secondary)]">
                  Senha inicial (mín. 6 caracteres) *
                </label>
                <button
                  type="button"
                  onClick={generateTempPassword}
                  className="text-[11px] text-[var(--ink-secondary)] underline hover:text-[var(--ink-primary)]"
                >
                  Gerar senha temporária
                </button>
              </div>
              <input
                type="text"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Defina uma senha inicial para o usuário"
                className={`${inputCls} font-[family-name:var(--font-mono)]`}
              />
            </div>
          )}

          <div className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2">
            <label className="flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)]">
              <input
                type="checkbox"
                disabled={isSelf}
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              <span>Conta ativa (permitir login no sistema)</span>
            </label>
            {isSelf && (
              <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                Sua própria conta permanece ativa e com perfil Admin para evitar bloqueio acidental.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-[var(--border-strong)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-[var(--ink-primary)] px-3.5 py-1.5 text-xs font-medium text-[var(--bg-surface)] hover:opacity-90 disabled:opacity-50"
            >
              {submitting
                ? "Salvando..."
                : editingUser
                  ? "Salvar alterações"
                  : "Criar usuário"}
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Redefinir senha</h2>
          <button
            onClick={onClose}
            className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-5 text-xs">
          {error && (
            <div className="border border-red-600/40 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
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
              <label className="font-medium text-[var(--ink-secondary)]">
                Nova senha de acesso *
              </label>
              <button
                type="button"
                onClick={generateTemp}
                className="text-[11px] text-[var(--ink-secondary)] underline hover:text-[var(--ink-primary)]"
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
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-xs text-[var(--ink-primary)] outline-none focus:border-[var(--ink-primary)]"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-[var(--border-strong)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-[var(--ink-primary)] px-3.5 py-1.5 text-xs font-medium text-[var(--bg-surface)] hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "Redefinindo..." : "Confirmar nova senha"}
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
    "w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] outline-none focus:border-[var(--ink-primary)]";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Alterar minha senha</h2>
          <button
            onClick={onClose}
            className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-5 text-xs">
          {error && (
            <div className="border border-red-600/40 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block font-medium text-[var(--ink-secondary)]">
              Senha atual *
            </label>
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
            <label className="mb-1 block font-medium text-[var(--ink-secondary)]">
              Nova senha (mín. 6 caracteres) *
            </label>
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
            <label className="mb-1 block font-medium text-[var(--ink-secondary)]">
              Confirmar nova senha *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-[var(--border-strong)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-[var(--ink-primary)] px-3.5 py-1.5 text-xs font-medium text-[var(--bg-surface)] hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "Atualizando..." : "Salvar nova senha"}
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            Resetar banco de dados
          </h2>
          <button
            onClick={onClose}
            className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="space-y-3.5 p-5 text-xs">
          <p className="leading-relaxed text-[var(--ink-secondary)]">
            Esta operação apagará todos os ativos, amostras de telemetria, chamados, comentários e
            usuários atuais do banco SQLite. Escolha como o banco deve ser reinicializado:
          </p>

          <div className="space-y-2">
            <label
              className={`block cursor-pointer border p-3 ${
                mode === "clean"
                  ? "border-[var(--ink-primary)] bg-[var(--bg-subtle)]"
                  : "border-[var(--border-hairline)]"
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]">
                <input
                  type="radio"
                  name="resetMode"
                  checked={mode === "clean"}
                  onChange={() => setMode("clean")}
                />
                <span>Zerado para produção (Recomendado)</span>
              </div>
              <p className="mt-1 pl-5 text-[11px] text-[var(--ink-secondary)]">
                Remove todas as máquinas e chamados fictícios, mantendo apenas 1 conta Admin limpa (
                <code className="font-[family-name:var(--font-mono)]">admin@infradesk.dev</code>).
              </p>
            </label>

            <label
              className={`block cursor-pointer border p-3 ${
                mode === "demo"
                  ? "border-[var(--ink-primary)] bg-[var(--bg-subtle)]"
                  : "border-[var(--border-hairline)]"
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]">
                <input
                  type="radio"
                  name="resetMode"
                  checked={mode === "demo"}
                  onChange={() => setMode("demo")}
                />
                <span>Popular com dados de teste</span>
              </div>
              <p className="mt-1 pl-5 text-[11px] text-[var(--ink-secondary)]">
                Recria os 4 perfis de teste (Admin, Técnico, Solicitante e Auditoria), estações AD e
                chamados de demonstração.
              </p>
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-[var(--border-strong)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-red-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              {submitting ? "Resetando..." : "Confirmar reset"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
