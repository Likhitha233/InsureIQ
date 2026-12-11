"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Check, Pencil, X } from "lucide-react";
import type { FeatureContribution, ModelConsensusItem } from "@/lib/ml/types";
import { formatCompactUSD, formatSignedUSD, formatUSD } from "@/lib/validation";

const emptySubscribe = () => () => {};
function useIsClient() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export function ShapContributionChart({
  contributions,
}: {
  contributions: FeatureContribution[];
}) {
  const mounted = useIsClient();

  const chartData = contributions.map((c) => ({
    name: c.feature === "bmi" ? "BMI" : c.feature === "children" ? "Children" : c.label,
    impact: c.impactUsd,
    displayValue: c.displayValue,
  }));

  if (!mounted) {
    return (
      <div className="flex h-[280px] items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-400">
        Loading interactive chart...
      </div>
    );
  }

  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{ top: 8, right: 24, left: 16, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
          <XAxis
            type="number"
            tickFormatter={(v) => formatCompactUSD(Number(v))}
            tick={{ fill: "#64748b", fontSize: 12 }}
            axisLine={{ stroke: "#cbd5e1" }}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={108}
            tick={{ fill: "#0f172a", fontSize: 12, fontWeight: 600 }}
            axisLine={false}
            tickLine={false}
          />
          <ReferenceLine x={0} stroke="#64748b" strokeWidth={1.2} />
          <Tooltip
            cursor={{ fill: "rgba(219, 234, 254, 0.35)" }}
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const row = payload[0].payload as (typeof chartData)[number];
              return (
                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-lg">
                  <p className="font-bold text-slate-900">{row.name}</p>
                  <p className="mt-0.5 text-slate-500">Input: {row.displayValue}</p>
                  <p
                    className={`mt-1 font-bold tabular-nums ${
                      row.impact > 25
                        ? "text-rose-600"
                        : row.impact < -25
                          ? "text-emerald-600"
                          : "text-slate-600"
                    }`}
                  >
                    {formatSignedUSD(row.impact)} / year
                  </p>
                </div>
              );
            }}
          />
          <Bar dataKey="impact" radius={[6, 6, 6, 6]} barSize={24}>
            {chartData.map((entry) => (
              <Cell
                key={entry.name}
                fill={
                  entry.impact > 25
                    ? "#dc2626"
                    : entry.impact < -25
                      ? "#059669"
                      : "#64748b"
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ModelConsensusChart({
  models,
}: {
  models: ModelConsensusItem[];
}) {
  const mounted = useIsClient();

  if (!mounted) {
    return (
      <div className="flex h-[250px] items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-400">
        Loading model comparison chart...
      </div>
    );
  }

  return (
    <div className="h-[250px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={models}
          margin={{ top: 12, right: 16, left: 4, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="shortName"
            tick={{ fill: "#334155", fontSize: 12, fontWeight: 500 }}
            axisLine={{ stroke: "#cbd5e1" }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => formatCompactUSD(Number(v))}
            tick={{ fill: "#64748b", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "rgba(219, 234, 254, 0.35)" }}
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const m = payload[0].payload as ModelConsensusItem;
              return (
                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-lg">
                  <p className="font-bold text-slate-900">
                    {m.name} {m.isSelected ? "(Selected)" : ""}
                  </p>
                  <p className="mt-1 font-semibold text-blue-700 tabular-nums">
                    Annual: {formatUSD(m.annualPremium)}
                  </p>
                  <p className="text-slate-600 tabular-nums">
                    Monthly: {formatUSD(m.monthlyPremium)}
                  </p>
                  <p className="mt-1 text-slate-500 tabular-nums">
                    Test R²: {m.testR2.toFixed(4)}
                  </p>
                </div>
              );
            }}
          />
          <Bar dataKey="annualPremium" radius={[8, 8, 0, 0]} maxBarSize={56}>
            {models.map((m) => (
              <Cell key={m.key} fill={m.isSelected ? "#1d4ed8" : "#93c5fd"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function EditableLabelBadge({
  predictionId,
  initialLabel,
}: {
  predictionId: number;
  initialLabel: string | null;
}) {
  const [label, setLabel] = useState<string | null>(initialLabel);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(initialLabel ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch(`/api/predictions/${predictionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerLabel: draft.trim() || null }),
      });
      if (res.ok) {
        const data = await res.json();
        setLabel(data.prediction.customerLabel ?? null);
        setEditing(false);
      }
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <input
          type="text"
          value={draft}
          maxLength={100}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add profile label..."
          className="rounded-lg border border-blue-300 bg-white px-2.5 py-1 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-blue-200"
          autoFocus
        />
        <button
          type="button"
          onClick={save}
          disabled={saving}
          aria-label="Save label"
          className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-blue-700 text-white hover:bg-blue-800"
        >
          <Check className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setDraft(label ?? "");
            setEditing(false);
          }}
          aria-label="Cancel edit"
          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setDraft(label ?? "");
        setEditing(true);
      }}
      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
    >
      <span>{label ? label : "Add profile label"}</span>
      <Pencil className="h-3 w-3 text-slate-400" />
    </button>
  );
}
