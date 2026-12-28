"use client";

import React, { useState } from "react";
import { TicketCheck, X } from "lucide-react";
import type {
  Asset,
  Role,
  Ticket,
  TicketCategory,
  TicketComment,
  TicketPriority,
  TicketStatus,
  User,
} from "@/lib/types";

interface CreateTicketModalProps {
  assets: Asset[];
  users: User[];
  currentUser: User;
  preselectedAssetId?: string | null;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    description: string;
    category: TicketCategory;
    priority: TicketPriority;
    assetId: string | null;
    requesterName: string;
    requesterDepartment: string;
    assigneeId: string | null;
  }) => Promise<void>;
}

export function CreateTicketModal({
  assets,
  users,
  currentUser,
  preselectedAssetId,
  onClose,
  onSubmit,
}: CreateTicketModalProps) {
  const isRequester = currentUser.role === "requester";

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TicketCategory>("hardware");
  const [priority, setPriority] = useState<TicketPriority>("medium");
  const [assetId, setAssetId] = useState<string>(preselectedAssetId || "");
  const [requesterName, setRequesterName] = useState(currentUser.name);
  const [requesterDepartment, setRequesterDepartment] = useState(currentUser.department);
  const [assigneeId, setAssigneeId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  const techs = users.filter((u) => u.active && (u.role === "admin" || u.role === "technician"));

  const handleSelectRegisteredRequester = (userId: string) => {
    if (!userId) return;
    const picked = users.find((u) => u.id === userId);
    if (picked) {
      setRequesterName(picked.name);
      setRequesterDepartment(picked.department);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit({
        title,
        description,
        category,
        priority,
        assetId: assetId || null,
        requesterName: isRequester ? currentUser.name : requesterName,
        requesterDepartment: isRequester ? currentUser.department : requesterDepartment,
        assigneeId: isRequester ? null : assigneeId || null,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    "w-full rounded-lg border border-(--border-hairline) bg-(--bg-subtle) px-3 py-2 text-xs text-(--ink-primary) outline-none transition focus:border-(--ink-primary) focus:bg-(--bg-surface) disabled:opacity-65";
  const labelCls = "mb-1.5 block text-[11.5px] font-medium text-(--ink-secondary)";

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/35 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="takar-card flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-(--border-hairline) px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-semibold tracking-[-0.01em] text-(--ink-primary)">
            <TicketCheck className="h-4 w-4 text-(--ink-secondary)" />
            <span>Novo chamado</span>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-(--border-hairline) text-(--ink-muted) hover:text-(--ink-primary)"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 overflow-y-auto p-5 text-xs">
          <div>
            <label className={labelCls}>Assunto / Incidente *</label>
            <input
              required
              minLength={4}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Falha de autenticação Kerberos ou saturação de disco"
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Categoria</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TicketCategory)}
                className={inputCls}
              >
                <option value="hardware">Hardware / Endpoint</option>
                <option value="software">Software / Aplicações</option>
                <option value="network">Rede / Conectividade</option>
                <option value="access_ad">Active Directory / IAM</option>
                <option value="security">Segurança / SecOps</option>
              </select>
            </div>

            <div>
              <label className={labelCls}>Prioridade / SLA</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className={inputCls}
              >
                <option value="critical">P1 · Crítica (2h)</option>
                <option value="high">P2 · Alta (8h)</option>
                <option value="medium">P3 · Média (24h)</option>
                <option value="low">P4 · Baixa (48h)</option>
              </select>
            </div>
          </div>

          <div className={isRequester ? "grid grid-cols-1" : "grid grid-cols-2 gap-3"}>
            <div>
              <label className={labelCls}>Node / Equipamento (opcional)</label>
              <select
                value={assetId}
                onChange={(e) => setAssetId(e.target.value)}
                className={inputCls}
              >
                <option value="">Não vinculado</option>
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.hostname} ({a.assetTag})
                  </option>
                ))}
              </select>
            </div>

            {!isRequester && (
              <div>
                <label className={labelCls}>Analista responsável</label>
                <select
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Fila de triagem N1</option>
                  {techs.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {!isRequester && users.length > 1 && (
            <div>
              <label className={labelCls}>Importar solicitante do diretório (opcional)</label>
              <select
                defaultValue=""
                onChange={(e) => handleSelectRegisteredRequester(e.target.value)}
                className={inputCls}
              >
                <option value="">Selecionar usuário cadastrado...</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} — {u.department}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Solicitante *</label>
              <input
                required
                disabled={isRequester}
                value={isRequester ? currentUser.name : requesterName}
                onChange={(e) => setRequesterName(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Setor *</label>
              <input
                required
                disabled={isRequester}
                value={isRequester ? currentUser.department : requesterDepartment}
                onChange={(e) => setRequesterDepartment(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>Descrição / Evidências *</label>
            <textarea
              required
              minLength={8}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Informe sintomas, mensagens de log, IP ou horário da ocorrência..."
              className={inputCls}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-(--border-subtle) pt-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-(--border-hairline) bg-(--bg-surface) px-3.5 py-2 text-xs font-medium text-(--ink-secondary) hover:bg-(--bg-subtle) hover:text-(--ink-primary)"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#171717] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#2d2d2d] disabled:opacity-50 dark:bg-white dark:text-[#171717]"
            >
              {submitting ? "Registrando..." : "Registrar chamado"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface TicketDetailModalProps {
  ticket: Ticket;
  comments: TicketComment[];
  users: User[];
  userRole: Role;
  onClose: () => void;
  onUpdateStatus: (status: TicketStatus) => Promise<void>;
  onUpdateAssignee: (assigneeId: string | null) => Promise<void>;
  onAddComment: (body: string, internal: boolean) => Promise<void>;
}

export function TicketDetailModal({
  ticket,
  comments,
  users,
  userRole,
  onClose,
  onUpdateStatus,
  onUpdateAssignee,
  onAddComment,
}: TicketDetailModalProps) {
  const canOperate = userRole === "admin" || userRole === "technician";
  const canComment = canOperate || userRole === "requester";

  const [commentBody, setCommentBody] = useState("");
  const [internalNote, setInternalNote] = useState(canOperate);
  const [sending, setSending] = useState(false);

  const techs = users.filter((u) => u.active && (u.role === "admin" || u.role === "technician"));

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    setSending(true);
    try {
      await onAddComment(commentBody.trim(), canOperate ? internalNote : false);
      setCommentBody("");
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col border-l border-(--border-hairline) bg-(--bg-surface) shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-(--border-hairline) px-5 py-4">
          <div className="pr-4">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono font-semibold text-[#4e82b4]">
                {ticket.code}
              </span>
              {ticket.autoGenerated && (
                <span className="rounded-md bg-red-50 px-2 py-0.5 text-[10.5px] font-medium text-red-600 dark:bg-red-500/15 dark:text-red-400">
                  Alerta automático
                </span>
              )}
            </div>
            <h2 className="mt-1 text-[15px] font-semibold tracking-[-0.01em] text-(--ink-primary)">
              {ticket.title}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-(--border-hairline) text-(--ink-muted) hover:text-(--ink-primary)"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto bg-(--bg-canvas)/50 p-5 text-xs">
          {/* Properties */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-(--border-hairline) bg-(--bg-surface) p-4">
            <div>
              <label className="mb-1 block text-[11px] text-(--ink-muted)">Status</label>
              <select
                disabled={!canOperate}
                value={ticket.status}
                onChange={(e) => void onUpdateStatus(e.target.value as TicketStatus)}
                className="w-full rounded-lg border border-(--border-hairline) bg-(--bg-subtle) px-2.5 py-1.5 text-xs font-medium text-(--ink-primary) outline-none focus:border-(--ink-primary) disabled:opacity-60"
              >
                <option value="open">Aberto</option>
                <option value="in_progress">Em atendimento</option>
                <option value="waiting_user">Aguardando usuário</option>
                <option value="resolved">Resolvido</option>
                <option value="closed">Encerrado</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-(--ink-muted)">Responsável</label>
              {canOperate ? (
                <select
                  value={ticket.assigneeId || ""}
                  onChange={(e) => void onUpdateAssignee(e.target.value || null)}
                  className="w-full rounded-lg border border-(--border-hairline) bg-(--bg-subtle) px-2.5 py-1.5 text-xs text-(--ink-primary) outline-none focus:border-(--ink-primary)"
                >
                  <option value="">Fila de triagem N1</option>
                  {techs.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="mt-1.5 font-medium text-(--ink-primary)">
                  {ticket.assigneeName || "Fila de triagem N1"}
                </p>
              )}
            </div>
            <div>
              <span className="text-[11px] text-(--ink-muted)">Solicitante</span>
              <p className="mt-0.5 font-medium text-(--ink-primary)">
                {ticket.requesterName} · {ticket.requesterDepartment}
              </p>
            </div>
            <div>
              <span className="text-[11px] text-(--ink-muted)">Prazo SLA</span>
              <p className="tabular mt-0.5 font-medium text-(--ink-primary)">
                {new Date(ticket.slaDueAt).toLocaleString("pt-BR", {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </p>
            </div>
          </div>

          {/* Description */}
          <div className="rounded-xl border border-(--border-hairline) bg-(--bg-surface) p-4">
            <h3 className="mb-2 text-[13px] font-semibold tracking-[-0.01em] text-(--ink-primary)">
              Relato &amp; evidências
            </h3>
            <p className="whitespace-pre-line text-xs leading-relaxed text-(--ink-secondary)">
              {ticket.description}
            </p>
          </div>

          {/* Comments */}
          <div className="rounded-xl border border-(--border-hairline) bg-(--bg-surface) p-4">
            <div className="mb-3 flex items-center gap-2">
              <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-(--ink-primary)">
                Histórico de atendimento
              </h3>
              <span className="tabular rounded-md bg-(--bg-subtle) px-1.5 py-0.5 text-[11px] font-medium text-(--ink-secondary)">
                {comments.length}
              </span>
            </div>
            {comments.length === 0 ? (
              <p className="rounded-lg bg-(--bg-subtle) px-3 py-2.5 text-xs text-(--ink-muted)">
                Sem apontamentos registrados neste protocolo.
              </p>
            ) : (
              <div className="space-y-2.5">
                {comments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-(--border-subtle) bg-(--bg-subtle)/60 p-3"
                  >
                    <div className="flex items-center justify-between text-[11px] text-(--ink-muted)">
                      <span className="flex items-center gap-1.5">
                        <strong className="font-semibold text-(--ink-primary)">
                          {c.authorName}
                        </strong>
                        <span>· {c.authorRole}</span>
                        {c.internal && (
                          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
                            Nota interna
                          </span>
                        )}
                      </span>
                      <span className="tabular">
                        {new Date(c.createdAt).toLocaleTimeString("pt-BR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-(--ink-secondary)">{c.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {canComment && (
          <form
            onSubmit={handleSend}
            className="space-y-2.5 border-t border-(--border-hairline) bg-(--bg-surface) p-4 text-xs"
          >
            <textarea
              rows={2}
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder={
                canOperate
                  ? "Registrar atualização técnica ou retorno ao solicitante..."
                  : "Enviar mensagem complementar para a equipe de TI..."
              }
              className="w-full rounded-lg border border-(--border-hairline) bg-(--bg-subtle) px-3 py-2 text-xs outline-none focus:border-(--ink-primary) focus:bg-(--bg-surface)"
            />
            <div className="flex items-center justify-between">
              {canOperate ? (
                <label className="flex items-center gap-1.5 text-[11.5px] text-(--ink-secondary)">
                  <input
                    type="checkbox"
                    checked={internalNote}
                    onChange={(e) => setInternalNote(e.target.checked)}
                    className="rounded"
                  />
                  Nota interna (oculta do solicitante)
                </label>
              ) : (
                <span className="text-[11px] text-(--ink-muted)">
                  Canal direto com o Service Desk
                </span>
              )}
              <button
                type="submit"
                disabled={sending || !commentBody.trim()}
                className="rounded-lg bg-[#171717] px-4 py-1.5 text-xs font-medium text-white transition hover:bg-[#2d2d2d] disabled:opacity-40 dark:bg-white dark:text-[#171717]"
              >
                {canOperate ? "Registrar" : "Enviar"}
              </button>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
