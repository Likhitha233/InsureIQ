import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Calendar,
  Cpu,
  FileDown,
  GitCompareArrows,
  RotateCcw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { db } from "@/db";
import { predictions } from "@/db/schema";
import { toPredictionDTO } from "@/lib/prediction-mapper";
import {
  formatPredictionDate,
  formatRegion,
  formatSex,
  formatSignedUSD,
  formatSmoker,
  formatUSD,
  getOrdinal,
} from "@/lib/validation";
import {
  EditableLabelBadge,
  ModelConsensusChart,
  ShapContributionChart,
} from "@/components/PredictionResultCharts";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return {
    title: `Prediction Result #${id} | InsureIQ`,
    description: "Estimated annual US health insurance charge report and factor analysis.",
  };
}

export default async function PredictionResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: rawId } = await params;
  if (!/^\d+$/.test(rawId)) {
    notFound();
  }
  const id = Number(rawId);
  const [row] = await db.select().from(predictions).where(eq(predictions.id, id)).limit(1);
  if (!row) {
    notFound();
  }

  const p = toPredictionDTO(row);
  const exp = p.explanation;

  const riskBadgeStyle =
    p.riskTier === "Low"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : p.riskTier === "Moderate"
        ? "bg-blue-50 text-blue-700 border-blue-200"
        : p.riskTier === "Elevated"
          ? "bg-amber-50 text-amber-800 border-amber-200"
          : "bg-rose-50 text-rose-700 border-rose-200";

  const customerSummary = [
    { label: "Age", value: `${p.age} years` },
    { label: "Gender", value: formatSex(p.sex) },
    { label: "Body Mass Index (BMI)", value: `${p.bmi.toFixed(1)} · ${exp.bmiCategory}` },
    {
      label: "Number of Children",
      value: `${p.children} ${p.children === 1 ? "child" : "children"}`,
    },
    { label: "Smoking Status", value: formatSmoker(p.smoker) },
    { label: "US Region", value: formatRegion(p.region) },
  ];

  const pct = Math.max(1, Math.min(99, exp.datasetPercentile));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      {/* Top breadcrumb & reference */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/history"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Prediction History
          </Link>
          <span className="text-slate-300">/</span>
          <span className="font-mono text-xs font-semibold text-slate-700">
            {p.referenceCode}
          </span>
          <EditableLabelBadge predictionId={p.id} initialLabel={p.customerLabel} />
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${riskBadgeStyle}`}
        >
          <Activity className="h-3.5 w-3.5" />
          {p.riskTier} Cost Tier
        </span>
      </div>

      {/* HERO PREDICTION RESULT CARD */}
      <section className="animate-fade-up mt-5 overflow-hidden rounded-3xl border border-blue-200/90 bg-gradient-to-br from-white via-[#f5f9ff] to-[#e9f2fe] shadow-[0_12px_36px_-16px_rgba(29,78,216,0.22)]">
        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:p-10">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-blue-700">
              <ShieldCheck className="h-4 w-4" />
              YOUR ESTIMATED ANNUAL INSURANCE PREMIUM
            </div>

            <div className="mt-3 flex flex-wrap items-baseline gap-3">
              <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 tabular-nums sm:text-5xl lg:text-6xl">
                {formatUSD(p.annualPremium)}
              </h1>
              <span className="text-sm font-semibold text-slate-500">
                USD / year
              </span>
            </div>

            <p className="mt-2.5 text-sm text-slate-600">
              Estimated annual US medical insurance charge based on historical US
              data—not an official insurer quote or actual membership fee.
            </p>

            {/* Primary Action Buttons */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href={`/api/predictions/${p.id}/report`}
                className="btn-primary px-5 py-3 text-sm"
              >
                <FileDown className="h-4 w-4" />
                Download PDF Report
              </a>
              <Link
                href="/predict"
                className="btn-secondary px-5 py-3 text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                Predict Again
              </Link>
              <Link
                href={`/compare?baseId=${p.id}`}
                className="btn-secondary px-5 py-3 text-sm"
              >
                <GitCompareArrows className="h-4 w-4" />
                Compare What-If
              </Link>
            </div>
          </div>

          {/* 4 Structured Summary Rows */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-blue-200/70 bg-white/95 p-5 shadow-xs">
              <dl className="divide-y divide-slate-100 text-sm">
                <div className="flex items-center justify-between gap-4 py-3 first:pt-0">
                  <dt className="font-medium text-slate-500">Annual Premium</dt>
                  <dd className="text-base font-extrabold text-slate-900 tabular-nums">
                    {formatUSD(p.annualPremium)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="font-medium text-slate-500">Monthly Equivalent</dt>
                  <dd className="text-base font-bold text-blue-700 tabular-nums">
                    {formatUSD(p.monthlyPremium)}{" "}
                    <span className="text-xs font-normal text-slate-500">/ mo</span>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="inline-flex items-center gap-1.5 font-medium text-slate-500">
                    <Cpu className="h-3.5 w-3.5 text-blue-600" />
                    Prediction Model
                  </dt>
                  <dd className="text-right font-semibold text-slate-900">
                    {p.modelName}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-3 last:pb-0">
                  <dt className="inline-flex items-center gap-1.5 font-medium text-slate-500">
                    <Calendar className="h-3.5 w-3.5 text-blue-600" />
                    Prediction Date
                  </dt>
                  <dd className="font-semibold text-slate-900">
                    {formatPredictionDate(p.createdAt)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>

        {/* Dataset Percentile Bar */}
        <div className="border-t border-blue-100 bg-white/70 px-6 py-4 sm:px-8 lg:px-10">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700">
              Position vs. US Dataset (1,337 clean records):{" "}
              <strong className="text-blue-700">{getOrdinal(pct)} percentile</strong>
            </span>
            <span className="text-slate-500 tabular-nums">
              Dataset Median: {formatUSD(exp.datasetMedian, 0)} · Dataset Average:{" "}
              {formatUSD(exp.datasetMean, 0)}
            </span>
          </div>
          <div className="relative mt-2 h-2.5 w-full overflow-hidden rounded-full bg-blue-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-blue-700 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </section>

      {/* EXPLANATION & CUSTOMER SUMMARY */}
      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Customer Details Summary */}
        <section className="card-surface rounded-2xl p-6 lg:col-span-6">
          <h2 className="text-base font-bold text-slate-900">
            Customer Details Summary
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Input profile submitted to the saved ML model pipeline.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3.5 sm:grid-cols-3">
            {customerSummary.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-3"
              >
                <p className="text-[11px] font-medium text-slate-500">{item.label}</p>
                <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Short Explanation of the Result */}
        <section className="card-surface rounded-2xl p-6 lg:col-span-6">
          <h2 className="text-base font-bold text-slate-900">
            Explanation of the Result
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Generated from the trained model&apos;s exact feature contributions.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-slate-700">
            {exp.summaryText}
          </p>
          <div className="mt-4 flex flex-wrap gap-3 rounded-xl bg-blue-50/70 px-4 py-3 text-xs text-slate-700 tabular-nums">
            <span>
              Baseline:{" "}
              <strong className="text-slate-900">{formatUSD(exp.baseValue)}</strong>
            </span>
            <span className="text-slate-300">|</span>
            <span>
              Net Factor Shift:{" "}
              <strong
                className={
                  p.annualPremium - exp.baseValue >= 0
                    ? "text-rose-700"
                    : "text-emerald-700"
                }
              >
                {formatSignedUSD(p.annualPremium - exp.baseValue)}
              </strong>
            </span>
            <span className="text-slate-300">|</span>
            <span>
              Estimate:{" "}
              <strong className="text-blue-700">{formatUSD(p.annualPremium)}</strong>
            </span>
          </div>
        </section>
      </div>

      {/* IMPORTANT FACTORS INFLUENCING THE PREDICTION */}
      <section className="card-surface mt-8 rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Important Factors Influencing the Prediction
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Exact 6-feature Shapley (SHAP) values measuring how each input shifts
              your estimate above (red) or below (green) the{" "}
              <span className="font-semibold text-slate-800 tabular-nums">
                {formatUSD(exp.baseValue)}
              </span>{" "}
              training baseline.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
              Increases Estimate
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
              Lowers Estimate
            </span>
          </div>
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <ShapContributionChart contributions={exp.contributions} />
          </div>

          <div className="space-y-2.5 lg:col-span-6">
            {exp.contributions.map((c) => (
              <div
                key={c.feature}
                className="rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{c.label}</span>
                    <span className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-slate-600 border border-slate-200/70">
                      {c.displayValue}
                    </span>
                  </div>
                  <span
                    className={`text-sm font-extrabold tabular-nums ${
                      c.direction === "increases"
                        ? "text-rose-600"
                        : c.direction === "decreases"
                          ? "text-emerald-600"
                          : "text-slate-600"
                    }`}
                  >
                    {formatSignedUSD(c.impactUsd)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{c.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHAT-IF COUNTERFACTUALS & 4-MODEL CONSENSUS */}
      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        <section className="card-surface rounded-2xl p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                What-If Sensitivity Insights
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Computed by re-evaluating {p.modelName} with one changed input.
              </p>
            </div>
            <Link
              href={`/compare?baseId=${p.id}`}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800"
            >
              Open Full Compare →
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {exp.counterfactuals.map((cf) => {
              const isLower = cf.deltaAnnual < -10;
              const isHigher = cf.deltaAnnual > 10;
              return (
                <div
                  key={cf.id}
                  className="rounded-xl border border-slate-200/80 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{cf.title}</p>
                      <p className="text-xs text-slate-500">{cf.scenarioLabel}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-extrabold text-slate-900 tabular-nums">
                        {formatUSD(cf.estimatedAnnual)}
                      </p>
                      <p
                        className={`inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums ${
                          isLower
                            ? "text-emerald-600"
                            : isHigher
                              ? "text-rose-600"
                              : "text-slate-500"
                        }`}
                      >
                        {isLower ? (
                          <TrendingDown className="h-3 w-3" />
                        ) : isHigher ? (
                          <TrendingUp className="h-3 w-3" />
                        ) : null}
                        {formatSignedUSD(cf.deltaAnnual)}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {cf.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card-surface rounded-2xl p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                All 4 Trained Models Comparison
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                See how each evaluated algorithm estimates this exact profile.
              </p>
            </div>
            <Link
              href="/models"
              className="text-xs font-semibold text-blue-700 hover:text-blue-800"
            >
              View Metrics →
            </Link>
          </div>

          <div className="mt-4">
            <ModelConsensusChart models={exp.modelConsensus} />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            {exp.modelConsensus.map((m) => (
              <div
                key={m.key}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 ${
                  m.isSelected
                    ? "border-blue-300 bg-blue-50/80 font-semibold text-blue-900"
                    : "border-slate-100 bg-slate-50 text-slate-700"
                }`}
              >
                <span className="truncate">{m.shortName}</span>
                <span className="tabular-nums">{formatUSD(m.annualPremium, 0)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Disclaimer Footer Card */}
      <div className="mt-8 rounded-2xl border border-blue-200/80 bg-blue-50/70 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
          <p className="text-xs leading-relaxed text-slate-700">
            <strong>Disclaimer:</strong> This result displays an{" "}
            <strong>estimated annual US medical insurance charge</strong> in US
            Dollars ($), predicted from the historical US{" "}
            <em>Medical Cost Personal Dataset (insurance.csv)</em>. It is not an
            official insurer quote, medical advice, or actual membership fee, and does
            not predict Indian or non-US insurance prices.
          </p>
        </div>
      </div>
    </div>
  );
}
