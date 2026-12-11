"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  Copy,
  Loader2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type {
  CustomerInput,
  PredictionResultPayload,
  RegionValue,
  SavedPredictionDTO,
  SensitivityPoint,
  SexValue,
  SmokerValue,
} from "@/lib/ml/types";
import {
  formatCompactUSD,
  formatSignedUSD,
  formatUSD,
  getBmiCategory,
} from "@/lib/validation";

interface CompareWorkbenchProps {
  initialA: CustomerInput;
  initialB: CustomerInput;
  initialResultA: PredictionResultPayload;
  initialResultB: PredictionResultPayload;
  initialSensitivity: SensitivityPoint[];
  savedPredictions: SavedPredictionDTO[];
}

export function CompareWorkbench({
  initialA,
  initialB,
  initialResultA,
  initialResultB,
  initialSensitivity,
  savedPredictions,
}: CompareWorkbenchProps) {
  const [scenarioA, setScenarioA] = useState<CustomerInput>(initialA);
  const [scenarioB, setScenarioB] = useState<CustomerInput>(initialB);
  const [resultA, setResultA] = useState<PredictionResultPayload>(initialResultA);
  const [resultB, setResultB] = useState<PredictionResultPayload>(initialResultB);
  const [sweepFeature, setSweepFeature] = useState<"age" | "bmi">("age");
  const [sensitivity, setSensitivity] = useState<SensitivityPoint[]>(initialSensitivity);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const isFirstRender = useRef(true);
  const [savingKey, setSavingKey] = useState<"A" | "B" | null>(null);
  const [savedNotice, setSavedNotice] = useState<{
    key: "A" | "B";
    id: number;
    ref: string;
  } | null>(null);

  const fetchPreview = useCallback(
    async (a: CustomerInput, b: CustomerInput, feature: "age" | "bmi") => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/predict-preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scenarios: [a, b],
            sweepFeature: feature,
            sweepBaseIndex: 0,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.results) {
          setError(data?.error ?? "Unable to refresh preview.");
          return;
        }
        setResultA(data.results[0]);
        setResultB(data.results[1]);
        if (data.sensitivity?.points) {
          setSensitivity(data.sensitivity.points);
        }
      } catch {
        setError("Network error while recalculating predictions.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Debounced live refresh whenever Scenario A, B, or sweep feature changes (skip initial SSR mount)
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void fetchPreview(scenarioA, scenarioB, sweepFeature);
    }, 140);
    return () => clearTimeout(timer);
  }, [scenarioA, scenarioB, sweepFeature, fetchPreview]);

  function loadSavedInto(target: "A" | "B", idStr: string) {
    const id = Number(idStr);
    const found = savedPredictions.find((p) => p.id === id);
    if (!found) return;
    const nextInput: CustomerInput = {
      age: found.age,
      sex: found.sex,
      bmi: found.bmi,
      children: found.children,
      smoker: found.smoker,
      region: found.region,
      customerLabel: found.customerLabel ?? found.referenceCode,
    };
    if (target === "A") setScenarioA(nextInput);
    else setScenarioB(nextInput);
  }

  async function saveScenarioToHistory(key: "A" | "B") {
    const input = key === "A" ? scenarioA : scenarioB;
    setSavingKey(key);
    setSavedNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/predictions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...input,
          customerLabel:
            input.customerLabel?.trim() ||
            `Comparison Scenario ${key} (${input.smoker === "yes" ? "Smoker" : "Non-Smoker"}, Age ${input.age})`,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.prediction?.id) {
        setError(data?.error ?? "Failed to save scenario.");
        return;
      }
      setSavedNotice({
        key,
        id: data.prediction.id,
        ref: data.prediction.referenceCode,
      });
    } catch {
      setError("Network error while saving scenario.");
    } finally {
      setSavingKey(null);
    }
  }

  const deltaAnnual = resultB.annualPremium - resultA.annualPremium;
  const deltaMonthly = resultB.monthlyPremium - resultA.monthlyPremium;
  const deltaPct =
    resultA.annualPremium > 0 ? (deltaAnnual / resultA.annualPremium) * 100 : 0;

  // Build factor-by-factor grouped bar chart data
  const orderedFeatures = ["smoker", "age", "bmi", "children", "region", "sex"] as const;
  const featureShortNames: Record<(typeof orderedFeatures)[number], string> = {
    smoker: "Smoker",
    age: "Age",
    bmi: "BMI",
    children: "Children",
    region: "Region",
    sex: "Gender",
  };
  const shapCompareData = orderedFeatures.map((feat) => {
    const cA = resultA.explanation.contributions.find((c) => c.feature === feat);
    const cB = resultB.explanation.contributions.find((c) => c.feature === feat);
    return {
      factor: featureShortNames[feat],
      scenarioA: cA?.impactUsd ?? 0,
      scenarioB: cB?.impactUsd ?? 0,
    };
  });

  const renderScenarioCard = (
    key: "A" | "B",
    title: string,
    accentClass: string,
    input: CustomerInput,
    setInput: (next: CustomerInput) => void,
    result: PredictionResultPayload
  ) => {
    const bmiCat = getBmiCategory(input.bmi);
    return (
      <div className="card-surface rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold text-white ${accentClass}`}
            >
              {key}
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">{title}</h2>
              <p className="text-xs text-slate-500">{result.riskTier} Cost Tier</p>
            </div>
          </div>

          {savedPredictions.length > 0 && (
            <select
              aria-label={`Load saved prediction into Scenario ${key}`}
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) loadSavedInto(key, e.target.value);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-blue-500"
            >
              <option value="" disabled>
                Load from History...
              </option>
              {savedPredictions.slice(0, 15).map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.customerLabel || sp.referenceCode} ({formatUSD(sp.annualPremium, 0)})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Live Result Header */}
        <div className="mt-4 flex items-baseline justify-between rounded-xl bg-slate-50 px-4 py-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Estimated Annual
            </p>
            <p className="text-2xl font-extrabold text-slate-900 tabular-nums sm:text-3xl">
              {formatUSD(result.annualPremium)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-medium text-slate-500">Monthly</p>
            <p className="text-base font-bold text-blue-700 tabular-nums">
              {formatUSD(result.monthlyPremium)}
            </p>
          </div>
        </div>

        {/* Editable Inputs */}
        <div className="mt-5 space-y-4">
          {/* Age Slider */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor={`cmp-age-${key}`}
                className="font-semibold text-slate-700"
              >
                Age
              </label>
              <span className="font-bold text-slate-900 tabular-nums">
                {input.age} years
              </span>
            </div>
            <input
              id={`cmp-age-${key}`}
              type="range"
              min={18}
              max={64}
              step={1}
              value={Math.min(64, Math.max(18, input.age))}
              onChange={(e) =>
                setInput({ ...input, age: Number(e.target.value) })
              }
              className="mt-1.5 w-full accent-blue-700"
            />
          </div>

          {/* BMI Slider */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor={`cmp-bmi-${key}`}
                className="font-semibold text-slate-700"
              >
                BMI
              </label>
              <span className="font-bold text-slate-900 tabular-nums">
                {input.bmi.toFixed(1)}{" "}
                <span className="font-normal text-slate-500">({bmiCat.label})</span>
              </span>
            </div>
            <input
              id={`cmp-bmi-${key}`}
              type="range"
              min={16}
              max={50}
              step={0.2}
              value={Math.min(50, Math.max(16, input.bmi))}
              onChange={(e) =>
                setInput({ ...input, bmi: Number(e.target.value) })
              }
              className="mt-1.5 w-full accent-blue-700"
            />
          </div>

          {/* 2x2 Selects */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor={`cmp-smoker-${key}`}
                className="block text-xs font-semibold text-slate-700"
              >
                Smoking Status
              </label>
              <select
                id={`cmp-smoker-${key}`}
                value={input.smoker}
                onChange={(e) =>
                  setInput({ ...input, smoker: e.target.value as SmokerValue })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600"
              >
                <option value="no">No (Non-Smoker)</option>
                <option value="yes">Yes (Smoker)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor={`cmp-children-${key}`}
                className="block text-xs font-semibold text-slate-700"
              >
                Children
              </label>
              <select
                id={`cmp-children-${key}`}
                value={input.children}
                onChange={(e) =>
                  setInput({ ...input, children: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600"
              >
                {[0, 1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "child" : "children"}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={`cmp-sex-${key}`}
                className="block text-xs font-semibold text-slate-700"
              >
                Gender
              </label>
              <select
                id={`cmp-sex-${key}`}
                value={input.sex}
                onChange={(e) =>
                  setInput({ ...input, sex: e.target.value as SexValue })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600"
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </div>

            <div>
              <label
                htmlFor={`cmp-region-${key}`}
                className="block text-xs font-semibold text-slate-700"
              >
                US Region
              </label>
              <select
                id={`cmp-region-${key}`}
                value={input.region}
                onChange={(e) =>
                  setInput({ ...input, region: e.target.value as RegionValue })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600"
              >
                <option value="southwest">Southwest</option>
                <option value="southeast">Southeast</option>
                <option value="northwest">Northwest</option>
                <option value="northeast">Northeast</option>
              </select>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          {key === "A" ? (
            <button
              type="button"
              onClick={() =>
                setScenarioB({ ...scenarioA, customerLabel: "Modified Scenario B" })
              }
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy A to Scenario B
            </button>
          ) : (
            <span className="text-xs text-slate-500">
              Model: {result.modelName}
            </span>
          )}

          <button
            type="button"
            onClick={() => void saveScenarioToHistory(key)}
            disabled={savingKey === key}
            className="btn-secondary px-3.5 py-1.5 text-xs"
          >
            {savingKey === key ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <BookmarkPlus className="h-3.5 w-3.5" />
            )}
            Save Scenario {key}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Live Delta Banner */}
      <div className="card-surface rounded-2xl p-5 sm:p-6">
        <div className="grid items-center gap-4 md:grid-cols-4">
          <div className="rounded-xl bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold text-slate-500">Scenario A (Baseline)</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums">
              {formatUSD(resultA.annualPremium)}
            </p>
            <p className="text-xs text-slate-500 tabular-nums">
              {formatUSD(resultA.monthlyPremium)} / month
            </p>
          </div>

          <div className="rounded-xl bg-blue-50/70 px-4 py-3">
            <p className="text-xs font-semibold text-blue-700">Scenario B (Modified)</p>
            <p className="mt-1 text-xl font-extrabold text-blue-900 tabular-nums">
              {formatUSD(resultB.annualPremium)}
            </p>
            <p className="text-xs text-blue-700/80 tabular-nums">
              {formatUSD(resultB.monthlyPremium)} / month
            </p>
          </div>

          <div
            className={`rounded-xl border px-4 py-3 md:col-span-2 ${
              deltaAnnual < -10
                ? "border-emerald-200 bg-emerald-50/80"
                : deltaAnnual > 10
                  ? "border-rose-200 bg-rose-50/80"
                  : "border-slate-200 bg-slate-50"
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Difference (Scenario B vs. A)
              </p>
              {loading && (
                <span className="inline-flex items-center gap-1 text-xs text-blue-700">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Updating...
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-3">
              <span
                className={`inline-flex items-center gap-1 text-2xl font-extrabold tabular-nums ${
                  deltaAnnual < -10
                    ? "text-emerald-700"
                    : deltaAnnual > 10
                      ? "text-rose-700"
                      : "text-slate-700"
                }`}
              >
                {deltaAnnual < -10 ? (
                  <TrendingDown className="h-5 w-5" />
                ) : deltaAnnual > 10 ? (
                  <TrendingUp className="h-5 w-5" />
                ) : null}
                {formatSignedUSD(deltaAnnual)} / yr
              </span>
              <span className="text-sm font-semibold text-slate-700 tabular-nums">
                ({formatSignedUSD(deltaMonthly)} / mo ·{" "}
                {deltaPct >= 0 ? "+" : ""}
                {deltaPct.toFixed(1)}%)
              </span>
            </div>
          </div>
        </div>

        {savedNotice && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Saved Scenario {savedNotice.key} to Prediction History as{" "}
              <strong className="font-mono">{savedNotice.ref}</strong>.
            </span>
            <Link
              href={`/predictions/${savedNotice.id}`}
              className="inline-flex items-center gap-1 font-bold text-emerald-800 underline hover:text-emerald-950"
            >
              View Report
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {error && (
          <p className="mt-3 text-xs font-medium text-rose-600">{error}</p>
        )}
      </div>

      {/* Side-by-side Scenario Cards */}
      <div className="grid gap-6 lg:grid-cols-2">
        {renderScenarioCard(
          "A",
          "Scenario A — Baseline",
          "bg-slate-800",
          scenarioA,
          setScenarioA,
          resultA
        )}
        {renderScenarioCard(
          "B",
          "Scenario B — Modified",
          "bg-blue-700",
          scenarioB,
          setScenarioB,
          resultB
        )}
      </div>

      {/* Comparison Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* SHAP Factor Comparison */}
        <div className="card-surface rounded-2xl p-6">
          <h3 className="text-base font-bold text-slate-900">
            Factor Impact Comparison (USD vs. Baseline)
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Side-by-side exact Shapley contributions for Scenario A vs. Scenario B.
          </p>

          <div className="mt-4 h-[290px] w-full">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={shapCompareData}
                  margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="factor"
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
                  <ReferenceLine y={0} stroke="#64748b" />
                  <Tooltip
                    formatter={(value) => formatSignedUSD(Number(value))}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar
                    dataKey="scenarioA"
                    name="Scenario A"
                    fill="#334155"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="scenarioB"
                    name="Scenario B"
                    fill="#2563eb"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-400">
                Loading comparison chart...
              </div>
            )}
          </div>
        </div>

        {/* Sensitivity Curve */}
        <div className="card-surface rounded-2xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Live Model Sensitivity Curve
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Predicted annual charges across {sweepFeature === "age" ? "Age (18–64)" : "BMI (16–48)"} using Scenario A&apos;s other traits.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSweepFeature("age")}
                className={`rounded-md px-3 py-1 font-semibold transition ${
                  sweepFeature === "age"
                    ? "bg-blue-700 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                By Age
              </button>
              <button
                type="button"
                onClick={() => setSweepFeature("bmi")}
                className={`rounded-md px-3 py-1 font-semibold transition ${
                  sweepFeature === "bmi"
                    ? "bg-blue-700 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                By BMI
              </button>
            </div>
          </div>

          <div className="mt-4 h-[290px] w-full">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={sensitivity}
                  margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: "#64748b", fontSize: 11 }}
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
                    formatter={(value) => formatUSD(Number(value))}
                    labelFormatter={(label) =>
                      sweepFeature === "age" ? `Age: ${label} years` : `BMI: ${label}`
                    }
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Line
                    type="monotone"
                    dataKey="smoker"
                    name="Smoker (Yes)"
                    stroke="#dc2626"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="nonSmoker"
                    name="Non-Smoker (No)"
                    stroke="#1d4ed8"
                    strokeWidth={2.5}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-400">
                Loading sensitivity curve...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
