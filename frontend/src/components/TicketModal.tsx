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
    "w-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] outline-none focus:border-[var(--accent-primary)] disabled:opacity-65";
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
            <TicketCheck className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>ITSM_DISPATCH // ABRIR NOVO CHAMADO</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-5 text-xs">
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
              <label className={labelCls}>Severidade / SLA</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className={inputCls}
              >
                <option value="critical">P1 · Crítica (SLA 2h)</option>
                <option value="high">P2 · Alta (SLA 8h)</option>
                <option value="medium">P3 · Média (SLA 24h)</option>
                <option value="low">P4 · Baixa (SLA 48h)</option>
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
                <label className={labelCls}>Analista Responsável</label>
                <select
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">QUEUE_N1 (Triagem)</option>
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
              <label className={labelCls}>Importar solicitante do diretório IAM (opcional)</label>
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
            <label className={labelCls}>Diagnóstico / Evidências *</label>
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
              {submitting ? "REGISTRANDO..." : "REGISTRAR CHAMADO"}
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
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-4">
          <div className="pr-4">
            <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-xs">
              <span className="font-bold text-[var(--accent-primary)]">{ticket.code}</span>
              {ticket.autoGenerated && (
                <span className="border border-red-500/40 bg-red-500/10 px-1.5 py-0.5 text-[10px] text-red-500">
                  AUTO_TELEMETRY_ALERT
                </span>
              )}
            </div>
            <h2 className="mt-1 text-sm font-semibold text-[var(--ink-primary)]">{ticket.title}</h2>
          </div>
          <button
            onClick={onClose}
            className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          {/* Properties */}
          <div className="grid grid-cols-2 gap-3 border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
            <div>
              <label className="mb-1 block font-[family-name:var(--font-mono)] text-[10px] uppercase text-[var(--ink-muted)]">
                STAGE
              </label>
              <select
                disabled={!canOperate}
                value={ticket.status}
                onChange={(e) => void onUpdateStatus(e.target.value as TicketStatus)}
                className="w-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 font-[family-name:var(--font-mono)] text-xs outline-none focus:border-[var(--accent-primary)] disabled:opacity-60"
              >
                <option value="open">OPEN (Aberto)</option>
                <option value="in_progress">IN_PROGRESS (Em atendimento)</option>
                <option value="waiting_user">WAITING (Aguardando)</option>
                <option value="resolved">RESOLVED (Resolvido)</option>
                <option value="closed">CLOSED (Encerrado)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-[family-name:var(--font-mono)] text-[10px] uppercase text-[var(--ink-muted)]">
                OWNER
              </label>
              {canOperate ? (
                <select
                  value={ticket.assigneeId || ""}
                  onChange={(e) => void onUpdateAssignee(e.target.value || null)}
                  className="w-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-xs outline-none focus:border-[var(--accent-primary)]"
                >
                  <option value="">QUEUE_N1</option>
                  {techs.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="mt-1.5 font-medium text-[var(--ink-primary)]">
                  {ticket.assigneeName || "Fila de Triagem N1"}
                </p>
              )}
            </div>
            <div>
              <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase text-[var(--ink-muted)]">
                REQUESTER
              </span>
              <p className="mt-0.5 font-medium">
                {ticket.requesterName} · {ticket.requesterDepartment}
              </p>
            </div>
            <div>
              <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase text-[var(--ink-muted)]">
                SLA_DEADLINE
              </span>
              <p className="tabular mt-0.5 font-[family-name:var(--font-mono)]">
                {new Date(ticket.slaDueAt).toLocaleString("pt-BR", {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </p>
            </div>
          </div>

          {/* Description */}
          <div>
            <h3 className="mb-1.5 font-[family-name:var(--font-mono)] text-[10.5px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              PAYLOAD // RELATO &amp; EVIDÊNCIA TÉCNICA
            </h3>
            <p className="whitespace-pre-line border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-3 font-[family-name:var(--font-mono)] text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">
              {ticket.description}
            </p>
          </div>

          {/* Comments */}
          <div>
            <h3 className="mb-2 font-[family-name:var(--font-mono)] text-[10.5px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              WORKLOG // HISTÓRICO DE ATENDIMENTO ({comments.length})
            </h3>
            {comments.length === 0 ? (
              <p className="font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                Sem apontamentos registrados neste protocolo.
              </p>
            ) : (
              <div className="space-y-3 border-l-2 border-[var(--border-hairline)] pl-3.5">
                {comments.map((c) => (
                  <div key={c.id} className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 p-2.5">
                    <div className="flex items-center justify-between font-[family-name:var(--font-mono)] text-[10.5px] text-[var(--ink-muted)]">
                      <span>
                        <strong className="font-semibold text-[var(--ink-primary)]">
                          {c.authorName}
                        </strong>{" "}
                        [{c.authorRole}]
                        {c.internal && (
                          <span className="ml-1.5 border border-amber-500/40 bg-amber-500/10 px-1 text-[9.5px] text-amber-500">
                            INTERNAL_NOTE
                          </span>
                        )}
                      </span>
                      <span>
                        {new Date(c.createdAt).toLocaleTimeString("pt-BR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[var(--ink-secondary)]">{c.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {canComment && (
          <form
            onSubmit={handleSend}
            className="space-y-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 text-xs"
          >
            <textarea
              rows={2}
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder={
                canOperate
                  ? "Registrar worklog técnico, comando executado ou retorno ao solicitante..."
                  : "Enviar mensagem ou informação complementar para a equipe de TI..."
              }
              className="w-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent-primary)]"
            />
            <div className="flex items-center justify-between font-[family-name:var(--font-mono)]">
              {canOperate ? (
                <label className="flex items-center gap-1.5 text-[10.5px] text-[var(--ink-secondary)]">
                  <input
                    type="checkbox"
                    checked={internalNote}
                    onChange={(e) => setInternalNote(e.target.checked)}
                  />
                  NOTA INTERNA (OCULTA DO SOLICITANTE)
                </label>
              ) : (
                <span className="text-[10.5px] text-[var(--ink-muted)]">
                  CANAL DIRETO COM NOC / SERVICE DESK
                </span>
              )}
              <button
                type="submit"
                disabled={sending || !commentBody.trim()}
                className="bg-[var(--accent-primary)] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-white hover:bg-[var(--accent-hover)] disabled:opacity-40"
              >
                {canOperate ? "COMMIT LOG" : "ENVIAR"}
              </button>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
