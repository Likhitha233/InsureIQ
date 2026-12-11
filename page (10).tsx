import Link from "next/link";
import { AlertCircle, ArrowRight, CheckCircle2, Cpu, ShieldCheck } from "lucide-react";
import { PredictionForm } from "@/components/PredictionForm";
import { getModelMetadata } from "@/lib/ml/engine";
import { formatUSD } from "@/lib/validation";

export const metadata = {
  title: "Predict Annual Premium | InsureIQ",
  description:
    "Enter personal and health details to estimate your annual US health insurance charge in USD using our trained ML model.",
};

export default function PredictPage() {
  const meta = getModelMetadata();
  const winner = meta.models.find((m) => m.isSelected) ?? meta.models[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-semibold text-blue-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          Live ML Prediction Engine · USD ($)
        </div>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Smart Insurance Premium Predictor
        </h1>
        <p className="mt-2 text-base text-slate-600">
          Complete the customer details form below to calculate your estimated annual
          US health insurance charge, monthly equivalent, and exact factor-level
          explanation.
        </p>
      </div>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <PredictionForm
            datasetRanges={{
              ageMin: meta.dataset.ageMin,
              ageMax: meta.dataset.ageMax,
              bmiMin: meta.dataset.bmiMin,
              bmiMax: meta.dataset.bmiMax,
              childrenMin: meta.dataset.childrenMin,
              childrenMax: meta.dataset.childrenMax,
            }}
          />
        </div>

        <aside className="space-y-5 lg:col-span-4">
          {/* Active Model Card */}
          <div className="card-surface rounded-2xl p-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <Cpu className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                  Active Trained Model
                </p>
                <p className="text-sm font-bold text-slate-900">{winner.name}</p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                <p className="text-[11px] font-medium text-slate-500">Test R² Score</p>
                <p className="mt-0.5 text-lg font-extrabold text-blue-700 tabular-nums">
                  {winner.r2Score.toFixed(4)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                <p className="text-[11px] font-medium text-slate-500">Test MAE</p>
                <p className="mt-0.5 text-lg font-extrabold text-slate-900 tabular-nums">
                  {formatUSD(winner.mae, 0)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                <p className="text-[11px] font-medium text-slate-500">5-Fold CV RMSE</p>
                <p className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
                  {formatUSD(winner.cvRmseMean, 0)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                <p className="text-[11px] font-medium text-slate-500">Training Rows</p>
                <p className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
                  {meta.dataset.trainRows.toLocaleString()} (80%)
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              Selected automatically from 4 tuned algorithms using actual 5-fold
              cross-validation RMSE. No retraining happens when you submit.
            </p>

            <Link
              href="/models"
              className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
            >
              Inspect all 4 model metrics
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* What you'll get */}
          <div className="card-surface rounded-2xl p-5">
            <h3 className="text-sm font-bold text-slate-900">
              Included in Your Result Report
            </h3>
            <ul className="mt-3 space-y-2.5 text-xs text-slate-600">
              {[
                "Estimated annual charge ($) and monthly equivalent (÷ 12)",
                "Exact SHAP feature impact breakdown in USD",
                "What-if insights (smoking status, healthy BMI, age +5 yrs)",
                "Side-by-side comparison across all 4 ML algorithms",
                "Downloadable executive PDF report & history record",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Disclaimer note */}
          <div className="rounded-2xl border border-blue-200/80 bg-blue-50/70 p-4">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
              <p className="text-xs leading-relaxed text-slate-700">
                <strong>US Dollar Estimate:</strong> Values reflect historical US
                medical insurance charges (<span className="font-mono">insurance.csv</span>).
                Results are estimated annual insurance charges—not official insurer
                quotes, membership fees, or Indian insurance pricing.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
