"use client";

import React from "react";
import type { TelemetrySample } from "@/lib/types";

interface TelemetryChartProps {
  samples: TelemetrySample[];
  title?: string;
}

export function TelemetryChart({ samples, title = "Perfil de carga" }: TelemetryChartProps) {
  if (samples.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-xl border border-(--border-hairline) bg-(--bg-subtle) text-xs text-(--ink-muted)">
        Sem amostras recentes de telemetria para este node.
      </div>
    );
  }

  const width = 560;
  const height = 160;
  const padLeft = 34;
  const padRight = 12;
  const padTop = 12;
  const padBottom = 24;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const toX = (idx: number) =>
    samples.length === 1 ? padLeft + innerW / 2 : padLeft + (idx / (samples.length - 1)) * innerW;
  const toY = (pct: number) =>
    padTop + innerH - (Math.min(100, Math.max(0, pct)) / 100) * innerH;

  const cpuPoints = samples.map((s, idx) => `${toX(idx)},${toY(s.cpuPercent)}`).join(" ");
  const ramPoints = samples.map((s, idx) => `${toX(idx)},${toY(s.ramPercent)}`).join(" ");
  const criticalY = toY(90);
  const baselineTopY = toY(65);
  const baselineBottomY = toY(20);

  const latest = samples[samples.length - 1];
  const peakCpu = Math.max(...samples.map((s) => s.cpuPercent));

  const firstTime = new Date(samples[0].recordedAt).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const lastTime = new Date(latest.recordedAt).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="rounded-xl border border-(--border-hairline) bg-(--bg-surface) p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-semibold tracking-[-0.01em] text-(--ink-primary)">
            {title}
          </span>
          <span className="tabular rounded-md bg-(--bg-subtle) px-1.5 py-0.5 text-[11px] font-medium text-(--ink-secondary)">
            {samples.length} leituras
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="tabular text-sm font-semibold text-(--ink-primary)">
            {latest.cpuPercent.toFixed(1)}%{" "}
            <span className="text-[11px] font-normal text-(--ink-muted)">CPU agora</span>
          </span>
          {peakCpu >= 85 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-1.5 py-0.5 text-[11px] font-medium text-red-600 dark:bg-red-500/15 dark:text-red-400">
              <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
              Pico {peakCpu.toFixed(0)}%
            </span>
          )}
        </div>
      </div>

      <div className="mt-2 mb-3 flex flex-wrap items-center gap-4 text-[11px] text-(--ink-muted)">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-3 rounded-full bg-[#4e82b4]" />
          CPU atual
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-3 border-t border-dashed border-[#9ca3af]" />
          RAM alocada
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[#fde8e8] ring-1 ring-[#f4b8b4] dark:bg-red-500/20 dark:ring-red-500/40" />
          Faixa crítica (&ge;90%)
        </span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="h-36 w-full overflow-visible">
        {/* Baseline range band */}
        <rect
          x={padLeft}
          y={baselineTopY}
          width={innerW}
          height={baselineBottomY - baselineTopY}
          fill="var(--bg-subtle)"
          opacity="0.7"
        />

        {/* Anomaly zone band (>= 90%) */}
        <rect
          x={padLeft}
          y={padTop}
          width={innerW}
          height={criticalY - padTop}
          fill="#fde8e8"
          className="dark:opacity-20"
          opacity="0.65"
        />

        {[0, 25, 50, 75, 100].map((grid) => {
          const y = toY(grid);
          return (
            <g key={grid}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="var(--border-subtle)"
                strokeWidth="1"
              />
              {grid % 50 === 0 && (
                <text x={0} y={y + 3} fill="var(--ink-muted)" fontSize="9.5">
                  {grid}%
                </text>
              )}
            </g>
          );
        })}

        <line
          x1={padLeft}
          y1={criticalY}
          x2={width - padRight}
          y2={criticalY}
          stroke="#e5484d"
          strokeDasharray="3 3"
          strokeOpacity="0.5"
          strokeWidth="1"
        />

        <polyline
          fill="none"
          stroke="#9ca3af"
          strokeWidth="1.4"
          strokeDasharray="3 3"
          points={ramPoints}
        />

        <polyline
          fill="none"
          stroke="var(--accent-blue)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={cpuPoints}
        />

        {samples.map((s, idx) => {
          const isLast = idx === samples.length - 1;
          const isCrit = s.cpuPercent >= 90;
          return (
            <circle
              key={s.id}
              cx={toX(idx)}
              cy={toY(s.cpuPercent)}
              r={isLast ? "3.6" : isCrit ? "3" : "2"}
              fill={isCrit ? "#dc2626" : "var(--accent-blue)"}
              stroke={isLast ? "var(--bg-surface)" : "none"}
              strokeWidth={isLast ? "1.5" : "0"}
            >
              <title>
                {new Date(s.recordedAt).toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                · CPU {s.cpuPercent}% · RAM {s.ramPercent}%
              </title>
            </circle>
          );
        })}

        <text x={padLeft} y={height - 4} fill="var(--ink-muted)" fontSize="9.5">
          {firstTime}
        </text>
        <text x={width - padRight} y={height - 4} textAnchor="end" fill="var(--ink-muted)" fontSize="9.5">
          {lastTime}
        </text>
      </svg>
    </div>
  );
}
