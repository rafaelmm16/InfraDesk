"use client";

import React from "react";
import { Server, Terminal, X } from "lucide-react";
import { TelemetryChart } from "./TelemetryChart";
import type { Asset, AssetStatus, Role, TelemetrySample, Ticket } from "@/lib/types";

const STATUS_BADGE: Record<AssetStatus, { label: string; cls: string; dot: string }> = {
  online: {
    label: "OK",
    cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
    dot: "bg-emerald-500",
  },
  idle: {
    label: "Ocioso",
    cls: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
    dot: "bg-amber-500",
  },
  warning: {
    label: "Alerta",
    cls: "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400 font-medium",
    dot: "bg-red-500 animate-pulse",
  },
  offline: {
    label: "Offline",
    cls: "bg-(--bg-subtle) text-(--ink-muted)",
    dot: "bg-neutral-400",
  },
  maintenance: {
    label: "Manutenção",
    cls: "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400",
    dot: "bg-blue-500",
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
    v >= crit ? "bg-red-500" : v >= 75 ? "bg-amber-500" : "bg-[#4e82b4]";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col border-l border-(--border-hairline) bg-(--bg-surface) shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="flex items-start justify-between border-b border-(--border-hairline) px-5 py-4">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-(--ink-muted)">
              <Server className="h-3.5 w-3.5 text-(--ink-secondary)" />
              <span>Detalhes do node · {asset.assetTag}</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold tracking-[-0.02em] text-(--ink-primary)">
                {asset.hostname}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium ${st.cls}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                {st.label}
              </span>
            </div>
            <p className="mt-1 font-mono text-[11px] text-(--ink-muted)">
              {asset.adOu}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-(--border-hairline) bg-(--bg-surface) text-(--ink-muted) transition hover:border-(--border-strong) hover:text-(--ink-primary)"
            aria-label="Fechar painel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-4 overflow-y-auto bg-(--bg-canvas)/50 p-5">
          {/* 4-column Takar mini KPI cards */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-(--border-hairline) bg-(--bg-surface) p-3">
              <div className="text-[11px] text-(--ink-muted)">Carga CPU</div>
              <div
                className={`tabular mt-1 text-lg font-semibold tracking-[-0.02em] ${
                  asset.cpuPercent >= 90 ? "text-red-600 dark:text-red-400" : "text-(--ink-primary)"
                }`}
              >
                {asset.cpuPercent}
                <span className="ml-0.5 text-[11px] font-normal text-(--ink-muted)">%</span>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-(--bg-subtle)">
                <div
                  className={`h-full rounded-full ${meterColor(asset.cpuPercent)}`}
                  style={{ width: `${Math.min(100, asset.cpuPercent)}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-(--border-hairline) bg-(--bg-surface) p-3">
              <div className="text-[11px] text-(--ink-muted)">Memória</div>
              <div className="tabular mt-1 text-lg font-semibold tracking-[-0.02em] text-(--ink-primary)">
                {asset.ramPercent}
                <span className="ml-0.5 text-[11px] font-normal text-(--ink-muted)">%</span>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-(--bg-subtle)">
                <div
                  className={`h-full rounded-full ${meterColor(asset.ramPercent, 92)}`}
                  style={{ width: `${Math.min(100, asset.ramPercent)}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-(--border-hairline) bg-(--bg-surface) p-3">
              <div className="text-[11px] text-(--ink-muted)">Disco</div>
              <div
                className={`tabular mt-1 text-lg font-semibold tracking-[-0.02em] ${
                  asset.diskPercent >= 90 ? "text-red-600 dark:text-red-400" : "text-(--ink-primary)"
                }`}
              >
                {asset.diskPercent}
                <span className="ml-0.5 text-[11px] font-normal text-(--ink-muted)">%</span>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-(--bg-subtle)">
                <div
                  className={`h-full rounded-full ${meterColor(asset.diskPercent)}`}
                  style={{ width: `${Math.min(100, asset.diskPercent)}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-(--border-hairline) bg-(--bg-surface) p-3">
              <div className="text-[11px] text-(--ink-muted)">Inatividade</div>
              <div className="tabular mt-1 text-lg font-semibold tracking-[-0.02em] text-(--ink-primary)">
                {asset.idleMinutes}
                <span className="ml-0.5 text-[11px] font-normal text-(--ink-muted)">min</span>
              </div>
              <div className="mt-1.5 text-[10.5px] text-(--ink-muted)">
                Uptime {asset.uptimeHours}h
              </div>
            </div>
          </div>

          <TelemetryChart samples={telemetry} title={`Perfil de carga · ${asset.hostname}`} />

          {/* Property Table */}
          <div className="rounded-xl border border-(--border-hairline) bg-(--bg-surface) p-4">
            <h3 className="mb-2.5 text-[13px] font-semibold tracking-[-0.01em] text-(--ink-primary)">
              Especificações &amp; rede
            </h3>
            <dl className="divide-y divide-(--border-subtle) text-xs">
              {[
                ["Sessão ativa", asset.loggedUser, true],
                ["Unidade / Setor", asset.department, false],
                ["IPv4 / MAC", `${asset.ipAddress} · ${asset.macAddress}`, true],
                ["Sistema operacional", `${asset.osName} (${asset.osVersion})`, false],
                ["Processador", asset.cpuModel, false],
                ["Capacidade", `${asset.ramTotalGb} GB RAM · ${asset.diskTotalGb} GB SSD`, false],
                [
                  "Última leitura",
                  new Date(asset.lastSeenAt).toLocaleString("pt-BR", {
                    dateStyle: "short",
                    timeStyle: "medium",
                  }),
                  true,
                ],
              ].map(([label, val, mono]) => (
                <div key={String(label)} className="flex justify-between gap-4 py-2">
                  <dt className="text-[11.5px] text-(--ink-muted)">{label}</dt>
                  <dd
                    className={`truncate text-right font-medium text-(--ink-primary) ${
                      mono ? "font-mono text-[11.5px]" : ""
                    }`}
                  >
                    {val}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Inverted Charcoal Top Processes Card */}
          <div className="rounded-xl bg-[#171717] p-4 text-neutral-200">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-medium text-neutral-300">
              <Terminal className="h-3.5 w-3.5 text-[#60a5fa]" />
              <span>Principais processos ativos</span>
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
                  className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] text-neutral-100"
                >
                  {count > 1 ? `${proc} ×${count}` : proc}
                </span>
              ))}
            </div>
          </div>

          {/* Linked Tickets */}
          <div className="rounded-xl border border-(--border-hairline) bg-(--bg-surface) p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-(--ink-primary)">
                  Chamados vinculados
                </h3>
                <span className="tabular rounded-md bg-(--bg-subtle) px-1.5 py-0.5 text-[11px] font-medium text-(--ink-secondary)">
                  {tickets.length}
                </span>
              </div>
              {canOperate && (
                <button
                  onClick={() => onOpenCreateTicketForAsset(asset)}
                  className="text-[11.5px] font-medium text-[#4e82b4] hover:underline"
                >
                  + Abrir chamado
                </button>
              )}
            </div>
            {tickets.length === 0 ? (
              <p className="rounded-lg bg-(--bg-subtle) px-3 py-2.5 text-xs text-(--ink-muted)">
                Nenhum incidente vinculado a este equipamento.
              </p>
            ) : (
              <div className="divide-y divide-(--border-subtle)">
                {tickets.map((t) => (
                  <div key={t.id} className="flex items-center justify-between py-2 text-xs">
                    <div className="truncate pr-3">
                      <span className="mr-2 font-mono font-medium text-[#4e82b4]">
                        {t.code}
                      </span>
                      <span className="text-(--ink-primary)">{t.title}</span>
                    </div>
                    <span className="shrink-0 rounded-md bg-(--bg-subtle) px-2 py-0.5 text-[10.5px] font-medium text-(--ink-secondary)">
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-(--border-hairline) bg-(--bg-surface) px-5 py-3">
          <span className="text-[11.5px] text-(--ink-muted)">
            {canOperate ? "Simular telemetria" : "Modo somente leitura"}
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={!canOperate || busy}
              onClick={() => onSimulatePulse("healthy")}
              className="rounded-lg border border-(--border-hairline) bg-(--bg-surface) px-3 py-1.5 text-xs font-medium text-(--ink-primary) transition hover:border-(--border-strong) hover:bg-(--bg-subtle) disabled:opacity-40"
            >
              Pulso normal
            </button>
            <button
              disabled={!canOperate || busy}
              onClick={() => onSimulatePulse("critical")}
              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-red-700 disabled:opacity-40"
            >
              Simular pico &gt;92%
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
