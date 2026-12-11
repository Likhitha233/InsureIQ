"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import type { ModelMetadata } from "@/lib/ml/types";
import { formatCompactUSD, formatUSD } from "@/lib/validation";

type MetricTab = "r2Score" | "cvRmseMean" | "rmse" | "mae";
const emptySubscribe = () => () => {};

export function ModelsExplorerCharts({ meta }: { meta: ModelMetadata }) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [metric, setMetric] = useState<MetricTab>("r2Score");

  const nonSmokerPoints = meta.actualVsPredicted.filter((p) => p.smoker === "no");
  const smokerPoints = meta.actualVsPredicted.filter((p) => p.smoker === "yes");

  const metricLabel: Record<MetricTab, string> = {
    r2Score: "Test R² Score (Higher is Better)",
    cvRmseMean: "5-Fold CV RMSE in USD (Lower is Better)",
    rmse: "Test RMSE in USD (Lower is Better)",
    mae: "Test MAE in USD (Lower is Better)",
  };

  if (!mounted) {
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="card-surface flex h-[340px] items-center justify-center rounded-2xl text-xs text-slate-400"
          >
            Loading interactive visualization...
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Row 1: Model Metric Comparison + Actual vs Predicted */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface rounded-2xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Algorithm Performance Comparison
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">{metricLabel[metric]}</p>
            </div>
            <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              {(
                [
                  ["r2Score", "R²"],
                  ["cvRmseMean", "CV RMSE"],
                  ["rmse", "RMSE"],
                  ["mae", "MAE"],
                ] as Array<[MetricTab, string]>
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setMetric(k)}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    metric === k
                      ? "bg-blue-700 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={meta.models}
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
                  domain={metric === "r2Score" ? [0.65, 0.95] : ["auto", "auto"]}
                  tickFormatter={(v) =>
                    metric === "r2Score"
                      ? Number(v).toFixed(2)
                      : formatCompactUSD(Number(v))
                  }
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(val) =>
                    metric === "r2Score"
                      ? [Number(val).toFixed(4), "Test R²"]
                      : [formatUSD(Number(val)), metric.toUpperCase()]
                  }
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey={metric} radius={[8, 8, 0, 0]} maxBarSize={54}>
                  {meta.models.map((m) => (
                    <Cell key={m.key} fill={m.isSelected ? "#1d4ed8" : "#93c5fd"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Actual vs Predicted Scatter */}
        <div className="card-surface rounded-2xl p-6">
          <h3 className="text-base font-bold text-slate-900">
            Actual vs. Predicted Charges (20% Test Set)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {meta.selectedModelName} evaluated on {meta.dataset.testRows} unseen US
            records. Points near the diagonal represent exact predictions.
          </p>

          <div className="mt-4 h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 12, right: 16, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  type="number"
                  dataKey="actual"
                  name="Actual"
                  domain={[0, 65000]}
                  tickFormatter={(v) => formatCompactUSD(Number(v))}
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  axisLine={{ stroke: "#cbd5e1" }}
                  tickLine={false}
                />
                <YAxis
                  type="number"
                  dataKey="predicted"
                  name="Predicted"
                  domain={[0, 65000]}
                  tickFormatter={(v) => formatCompactUSD(Number(v))}
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <ZAxis range={[28, 28]} />
                <ReferenceLine
                  segment={[
                    { x: 0, y: 0 },
                    { x: 64000, y: 64000 },
                  ]}
                  stroke="#0f172a"
                  strokeDasharray="4 4"
                  strokeWidth={1.2}
                />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3" }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const pt = payload[0].payload as ModelMetadata["actualVsPredicted"][number];
                    return (
                      <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
                        <p className="font-bold text-slate-900">
                          Age {pt.age} · BMI {pt.bmi} ·{" "}
                          {pt.smoker === "yes" ? "Smoker" : "Non-Smoker"}
                        </p>
                        <p className="mt-1 text-slate-600 tabular-nums">
                          Actual: <strong>{formatUSD(pt.actual)}</strong>
                        </p>
                        <p className="text-blue-700 tabular-nums">
                          Predicted: <strong>{formatUSD(pt.predicted)}</strong>
                        </p>
                      </div>
                    );
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Scatter
                  name="Non-Smoker"
                  data={nonSmokerPoints}
                  fill="#2563eb"
                  fillOpacity={0.68}
                />
                <Scatter
                  name="Smoker"
                  data={smokerPoints}
                  fill="#dc2626"
                  fillOpacity={0.78}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Permutation Feature Importance + Smoker vs Non-Smoker by Age */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface rounded-2xl p-6">
          <h3 className="text-base font-bold text-slate-900">
            Global Feature Importance (Permutation on Test Set)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Relative share of R² drop when each input feature is randomly shuffled
            (25 repeats).
          </p>

          <div className="mt-4 h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={meta.featureImportances}
                layout="vertical"
                margin={{ top: 8, right: 24, left: 20, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  axisLine={{ stroke: "#cbd5e1" }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={136}
                  tick={{ fill: "#0f172a", fontSize: 12, fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(val) => [`${Number(val).toFixed(2)}%`, "Importance Share"]}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="sharePct" fill="#1d4ed8" radius={[0, 6, 6, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface rounded-2xl p-6">
          <h3 className="text-base font-bold text-slate-900">
            Average Charges by Age Bracket &amp; Smoking Status
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Exploratory dataset view showing how annual US charges grow with age and
            smoking status.
          </p>

          <div className="mt-4 h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={meta.eda.byAge}
                margin={{ top: 8, right: 16, left: 4, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="bracket"
                  tick={{ fill: "#334155", fontSize: 12 }}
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
                  formatter={(val) => formatUSD(Number(val))}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar
                  dataKey="nonSmokerMean"
                  name="Non-Smoker Avg"
                  fill="#2563eb"
                  radius={[5, 5, 0, 0]}
                />
                <Bar
                  dataKey="smokerMean"
                  name="Smoker Avg"
                  fill="#dc2626"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Region & Charges Distribution */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface rounded-2xl p-6">
          <h3 className="text-base font-bold text-slate-900">
            Average &amp; Median Charges by US Region
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Regional comparison across {meta.dataset.cleanRows.toLocaleString()} clean
            US insurance records.
          </p>

          <div className="mt-4 h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={meta.eda.byRegion}
                margin={{ top: 8, right: 16, left: 4, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="region"
                  tick={{ fill: "#334155", fontSize: 12 }}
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
                  formatter={(val) => formatUSD(Number(val))}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="mean" name="Mean (USD)" fill="#1d4ed8" radius={[5, 5, 0, 0]} />
                <Bar dataKey="median" name="Median (USD)" fill="#93c5fd" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface rounded-2xl p-6">
          <h3 className="text-base font-bold text-slate-900">
            Annual Charges Distribution (USD)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Right-skewed distribution driven by higher-cost smoker and chronic-risk
            records.
          </p>

          <div className="mt-4 h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={meta.eda.chargesHistogram}
                margin={{ top: 8, right: 16, left: 4, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="range"
                  tick={{ fill: "#334155", fontSize: 11 }}
                  axisLine={{ stroke: "#cbd5e1" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(val) => [`${val} records`, "Count"]}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" fill="#3b82f6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
