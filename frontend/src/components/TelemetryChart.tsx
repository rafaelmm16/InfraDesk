"use client";

import React from "react";
import type { TelemetrySample } from "@/lib/types";

interface TelemetryChartProps {
  samples: TelemetrySample[];
}

export function TelemetryChart({ samples }: TelemetryChartProps) {
  if (samples.length === 0) {
    return (
      <div className="flex h-36 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-subtle)] font-[family-name:var(--font-mono)] text-xs text-[var(--ink-muted)]">
        [NO_TELEMETRY] Sem amostras recentes para este node.
      </div>
    );
  }

  const width = 560;
  const height = 152;
  const padLeft = 32;
  const padRight = 10;
  const padTop = 12;
  const padBottom = 22;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const toX = (idx: number) =>
    samples.length === 1 ? padLeft + innerW / 2 : padLeft + (idx / (samples.length - 1)) * innerW;
  const toY = (pct: number) =>
    padTop + innerH - (Math.min(100, Math.max(0, pct)) / 100) * innerH;

  const cpuPoints = samples.map((s, idx) => `${toX(idx)},${toY(s.cpuPercent)}`).join(" ");
  const ramPoints = samples.map((s, idx) => `${toX(idx)},${toY(s.ramPercent)}`).join(" ");
  const baseBottomY = padTop + innerH;
  const cpuAreaPoints =
    samples.length > 1
      ? `${toX(0)},${baseBottomY} ${cpuPoints} ${toX(samples.length - 1)},${baseBottomY}`
      : "";
  const criticalY = toY(90);

  const firstTime = new Date(samples[0].recordedAt).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const lastTime = new Date(samples[samples.length - 1].recordedAt).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
      <div className="mb-2 flex items-center justify-between font-[family-name:var(--font-mono)] text-[10.5px]">
        <span className="font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
          TELEMETRY_SERIES // {samples.length} SAMPLES
        </span>
        <div className="flex items-center gap-3.5">
          <span className="flex items-center gap-1.5 text-sky-500">
            <span className="inline-block h-[2px] w-3 bg-sky-500" />
            CPU
          </span>
          <span className="flex items-center gap-1.5 text-emerald-500">
            <span className="inline-block h-[2px] w-3 border-t border-dashed border-emerald-500" />
            RAM
          </span>
          <span className="flex items-center gap-1.5 text-red-500">
            <span className="inline-block h-[1px] w-3 bg-red-500" />
            CRIT 90%
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="h-36 w-full overflow-visible">
        <defs>
          <linearGradient id="cpuAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {[0, 25, 50, 75, 100].map((grid) => {
          const y = toY(grid);
          return (
            <g key={grid}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="var(--border-hairline)"
                strokeWidth="1"
              />
              {grid % 50 === 0 && (
                <text
                  x={0}
                  y={y + 3}
                  fill="var(--ink-muted)"
                  fontSize="9"
                  fontFamily="var(--font-mono)"
                >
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
          stroke="#ef4444"
          strokeDasharray="3 3"
          strokeOpacity="0.7"
          strokeWidth="1"
        />

        {cpuAreaPoints && <polygon points={cpuAreaPoints} fill="url(#cpuAreaGrad)" />}

        <polyline
          fill="none"
          stroke="#10b981"
          strokeWidth="1.5"
          strokeDasharray="3 3"
          points={ramPoints}
        />

        <polyline fill="none" stroke="#0ea5e9" strokeWidth="2" points={cpuPoints} />

        {samples.map((s, idx) => (
          <circle
            key={s.id}
            cx={toX(idx)}
            cy={toY(s.cpuPercent)}
            r={s.cpuPercent >= 90 ? "3.2" : "2.2"}
            fill={s.cpuPercent >= 90 ? "#ef4444" : "#0ea5e9"}
          >
            <title>
              {new Date(s.recordedAt).toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit",
              })}{" "}
              · CPU {s.cpuPercent}% · RAM {s.ramPercent}%
            </title>
          </circle>
        ))}

        <text
          x={padLeft}
          y={height - 3}
          fill="var(--ink-muted)"
          fontSize="9"
          fontFamily="var(--font-mono)"
        >
          {firstTime}
        </text>
        <text
          x={width - padRight}
          y={height - 3}
          textAnchor="end"
          fill="var(--ink-muted)"
          fontSize="9"
          fontFamily="var(--font-mono)"
        >
          {lastTime}
        </text>
      </svg>
    </div>
  );
}
