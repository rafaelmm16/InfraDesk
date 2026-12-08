"use client";

import React from "react";
import { Server, Terminal, X } from "lucide-react";
import { TelemetryChart } from "./TelemetryChart";
import type { Asset, AssetStatus, Role, TelemetrySample, Ticket } from "@/lib/types";

const STATUS_BADGE: Record<AssetStatus, { label: string; cls: string; dot: string }> = {
  online: {
    label: "ONLINE",
    cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    dot: "bg-emerald-500",
  },
  idle: {
    label: "IDLE",
    cls: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
    dot: "bg-amber-500",
  },
  warning: {
    label: "CRITICAL",
    cls: "border-red-500/40 bg-red-500/15 text-red-600 dark:text-red-400 font-semibold",
    dot: "bg-red-500 animate-pulse",
  },
  offline: {
    label: "OFFLINE",
    cls: "border-slate-500/40 bg-slate-500/10 text-[var(--ink-muted)]",
    dot: "bg-slate-400",
  },
  maintenance: {
    label: "MAINTENANCE",
    cls: "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-400",
    dot: "bg-sky-500",
  },
};

interface AssetDetailModalProps {
  asset: Asset;
  telemetry: TelemetrySample[];
  tickets: Ticket[];
  userRole: Role;
  busy: boolean;
  onClose: () => void;
  onSimulatePulse: (mode: "healthy" | "critical") => void;
  onOpenCreateTicketForAsset: (asset: Asset) => void;
}

export function AssetDetailModal({
  asset,
  telemetry,
  tickets,
  userRole,
  busy,
  onClose,
  onSimulatePulse,
  onOpenCreateTicketForAsset,
}: AssetDetailModalProps) {
  const canOperate = userRole === "admin" || userRole === "technician";
  const st = STATUS_BADGE[asset.status];

  const meterColor = (v: number, crit = 90) =>
    v >= crit ? "bg-red-500" : v >= 75 ? "bg-amber-500" : "bg-sky-500";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="flex items-start justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-4">
          <div>
            <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-[10.5px] uppercase tracking-wider text-[var(--ink-muted)]">
              <Server className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <span>NODE_INSPECTOR // {asset.assetTag}</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
              <h2 className="font-[family-name:var(--font-mono)] text-base font-bold text-[var(--ink-primary)]">
                {asset.hostname}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-[family-name:var(--font-mono)] text-[10.5px] ${st.cls}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                {st.label}
              </span>
            </div>
            <p className="mt-1 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
              {asset.adOu}
            </p>
          </div>
          <button
            onClick={onClose}
            className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            aria-label="Fechar painel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Compact 4-column metric strip with progress bars */}
          <div className="grid grid-cols-4 divide-x divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
            <div className="p-2.5">
              <div className="font-[family-name:var(--font-mono)] text-[10px] text-[var(--ink-muted)]">
                CPU_LOAD
              </div>
              <div
                className={`tabular mt-0.5 font-[family-name:var(--font-mono)] text-sm font-semibold ${
                  asset.cpuPercent >= 90 ? "text-red-500" : ""
                }`}
              >
                {asset.cpuPercent}%
              </div>
              <div className="mt-1.5 h-1 w-full bg-slate-500/20">
                <div
                  className={`h-full ${meterColor(asset.cpuPercent)}`}
                  style={{ width: `${Math.min(100, asset.cpuPercent)}%` }}
                />
              </div>
            </div>

            <div className="p-2.5">
              <div className="font-[family-name:var(--font-mono)] text-[10px] text-[var(--ink-muted)]">
                MEM_ALLOC
              </div>
              <div className="tabular mt-0.5 font-[family-name:var(--font-mono)] text-sm font-semibold">
                {asset.ramPercent}%
              </div>
              <div className="mt-1.5 h-1 w-full bg-slate-500/20">
                <div
                  className={`h-full ${meterColor(asset.ramPercent, 92)}`}
                  style={{ width: `${Math.min(100, asset.ramPercent)}%` }}
                />
              </div>
            </div>

            <div className="p-2.5">
              <div className="font-[family-name:var(--font-mono)] text-[10px] text-[var(--ink-muted)]">
                DISK_VOL
              </div>
              <div
                className={`tabular mt-0.5 font-[family-name:var(--font-mono)] text-sm font-semibold ${
                  asset.diskPercent >= 90 ? "text-red-500" : ""
                }`}
              >
                {asset.diskPercent}%
              </div>
              <div className="mt-1.5 h-1 w-full bg-slate-500/20">
                <div
                  className={`h-full ${meterColor(asset.diskPercent)}`}
                  style={{ width: `${Math.min(100, asset.diskPercent)}%` }}
                />
              </div>
            </div>

            <div className="p-2.5">
              <div className="font-[family-name:var(--font-mono)] text-[10px] text-[var(--ink-muted)]">
                USER_IDLE
              </div>
              <div className="tabular mt-0.5 font-[family-name:var(--font-mono)] text-sm font-semibold">
                {asset.idleMinutes}m
              </div>
              <div className="mt-1.5 font-[family-name:var(--font-mono)] text-[9.5px] text-[var(--ink-muted)]">
                UP {asset.uptimeHours}h
              </div>
            </div>
          </div>

          <TelemetryChart samples={telemetry} />

          {/* Property Table */}
          <div>
            <h3 className="mb-2 font-[family-name:var(--font-mono)] text-[10.5px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              CMDB_SPECS // HARDWARE &amp; REDE
            </h3>
            <dl className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 px-3 text-xs">
              {[
                ["SESSÃO ATIVA", asset.loggedUser, true],
                ["UNIDADE / SETOR", asset.department, false],
                ["IPV4 / MAC", `${asset.ipAddress} · ${asset.macAddress}`, true],
                ["SISTEMA OPERACIONAL", `${asset.osName} (${asset.osVersion})`, true],
                ["CPU SPEC", asset.cpuModel, true],
                ["CAPACIDADE FÍSICA", `${asset.ramTotalGb} GB RAM · ${asset.diskTotalGb} GB SSD`, true],
                [
                  "LAST_HEARTBEAT",
                  new Date(asset.lastSeenAt).toLocaleString("pt-BR", {
                    dateStyle: "short",
                    timeStyle: "medium",
                  }),
                  true,
                ],
              ].map(([label, val, mono]) => (
                <div key={String(label)} className="flex justify-between gap-4 py-2">
                  <dt className="font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                    {label}
                  </dt>
                  <dd
                    className={`truncate text-right font-medium text-[var(--ink-primary)] ${
                      mono ? "font-[family-name:var(--font-mono)] text-[11.5px]" : ""
                    }`}
                  >
                    {val}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Terminal Top Processes */}
          <div className="border border-slate-800 bg-[#070b12] p-3">
            <div className="mb-2 flex items-center gap-1.5 font-[family-name:var(--font-mono)] text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              <Terminal className="h-3.5 w-3.5 text-sky-400" />
              <span>TOP_PROCESSES (WORKING_SET_DESC)</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Array.from(
                asset.topProcesses.reduce((acc, proc) => {
                  acc.set(proc, (acc.get(proc) ?? 0) + 1);
                  return acc;
                }, new Map<string, number>())
              ).map(([proc, count], idx) => (
                <span
                  key={`${proc}-${idx}`}
                  className="border border-slate-800 bg-[#0b111d] px-2 py-0.5 font-[family-name:var(--font-mono)] text-[11px] text-emerald-400"
                >
                  {count > 1 ? `${proc} (×${count})` : proc}
                </span>
              ))}
            </div>
          </div>

          {/* Linked Tickets */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-[family-name:var(--font-mono)] text-[10.5px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                LINKED_INCIDENTS ({tickets.length})
              </h3>
              {canOperate && (
                <button
                  onClick={() => onOpenCreateTicketForAsset(asset)}
                  className="font-[family-name:var(--font-mono)] text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
                >
                  + ABRIR CHAMADO NESTE NODE
                </button>
              )}
            </div>
            {tickets.length === 0 ? (
              <p className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                Nenhum incidente vinculado a este equipamento.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)]">
                {tickets.map((t) => (
                  <div key={t.id} className="flex items-center justify-between px-3 py-2 text-xs">
                    <div className="truncate pr-3">
                      <span className="mr-2 font-[family-name:var(--font-mono)] text-[var(--accent-primary)]">
                        {t.code}
                      </span>
                      <span>{t.title}</span>
                    </div>
                    <span className="shrink-0 font-[family-name:var(--font-mono)] text-[10.5px] uppercase text-[var(--ink-muted)]">
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-3 font-[family-name:var(--font-mono)]">
          <span className="text-[10.5px] uppercase text-[var(--ink-muted)]">
            {canOperate ? "INJECT_TELEMETRY:" : "READ_ONLY_MODE"}
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={!canOperate || busy}
              onClick={() => onSimulatePulse("healthy")}
              className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[11px] font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)] disabled:opacity-40"
            >
              PULSE NOMINAL
            </button>
            <button
              disabled={!canOperate || busy}
              onClick={() => onSimulatePulse("critical")}
              className="bg-red-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-40"
            >
              STRESS &gt;92%
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
