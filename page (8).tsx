import Link from "next/link";
import { ArrowRight, BarChart3, CheckCircle2, Database, ShieldCheck } from "lucide-react";
import { getModelMetadata, verifyParityWithSklearn } from "@/lib/ml/engine";
import { formatUSD } from "@/lib/validation";
import { ModelsExplorerCharts } from "@/components/ModelsExplorerCharts";

export const metadata = {
  title: "ML Models & Dataset Explorer | InsureIQ",
  description:
    "Full validation comparison of Linear Regression, Decision Tree, Random Forest, and Gradient Boosting trained on the US Medical Cost Personal Dataset.",
};

export default function ModelsPage() {
  const meta = getModelMetadata();
  const parity = verifyParityWithSklearn();
  const winner = meta.models.find((m) => m.isSelected) ?? meta.models[0];
  const runnerUp = meta.models[1];

  const pipelineSteps = [
    {
      label: "Raw Dataset",
      value: `${meta.dataset.rawRows.toLocaleString()} rows`,
      sub: "insurance.csv (US charges)",
    },
    {
      label: "Missing Values",
      value: `${meta.dataset.missingValues} missing`,
      sub: "SimpleImputer inside pipeline",
    },
    {
      label: "Duplicates Removed",
      value: `${meta.dataset.duplicatesRemoved} exact row`,
      sub: `${meta.dataset.cleanRows.toLocaleString()} clean records retained`,
    },
    {
      label: "Train / Test Split",
      value: `${meta.dataset.trainRows} / ${meta.dataset.testRows}`,
      sub: "80:20 split · zero leakage",
    },
    {
      label: "Cross-Validation",
      value: `${meta.dataset.cvFolds}-Fold CV`,
      sub: "GridSearchCV on train only",
    },
    {
      label: "Saved Pipeline",
      value: "Joblib + JSON",
      sub: `Parity err: $${parity.maxErrorUsd.toFixed(6)}`,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-semibold text-blue-700">
            <BarChart3 className="h-3.5 w-3.5" />
            Scikit-learn {meta.sklearnVersion} · Verified Evaluation
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            ML Model Benchmarks &amp; Dataset Insights
          </h1>
          <p className="mt-2 text-base text-slate-600">
            Full transparency into data cleaning, zero-leakage preprocessing,
            hyperparameter tuning, cross-validation selection, and exploratory US
            dataset patterns.
          </p>
        </div>

        <Link
          href="/predict"
          className="btn-primary shrink-0 self-start px-5 py-2.5 text-sm md:self-auto"
        >
          Run a Prediction
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Pipeline Summary Strip */}
      <div className="mt-8 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        {pipelineSteps.map((s) => (
          <div key={s.label} className="card-surface rounded-2xl px-4 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {s.label}
            </p>
            <p className="mt-1 text-base font-extrabold text-slate-900 tabular-nums">
              {s.value}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Selection Rationale Banner */}
      <div className="mt-6 rounded-2xl border border-blue-200 bg-blue-50/70 p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
          <div className="text-sm text-slate-700">
            <p className="font-bold text-slate-900">
              Validation-Based Selection: {winner.name}
            </p>
            <p className="mt-1 leading-relaxed">
              All four models were tuned with 5-fold cross-validation strictly on the
              80% training set ({meta.dataset.trainRows} rows) with preprocessing fitted
              inside each fold to prevent data leakage.{" "}
              <strong className="text-slate-900">{winner.name}</strong> achieved the
              lowest mean CV RMSE ({formatUSD(winner.cvRmseMean)} vs.{" "}
              {formatUSD(runnerUp.cvRmseMean)} for {runnerUp.name}) and confirmed top
              generalization on the held-out 20% test set (MAE{" "}
              {formatUSD(winner.mae)}, RMSE {formatUSD(winner.rmse)}, R²{" "}
              {winner.r2Score.toFixed(4)}).
            </p>
          </div>
        </div>
      </div>

      {/* Full Evaluation Table */}
      <section className="card-surface mt-8 overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-blue-700" />
            <h2 className="text-base font-bold text-slate-900">
              Complete 4-Algorithm Evaluation &amp; Tuned Hyperparameters
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            All error metrics in US Dollars ($)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Model &amp; Preprocessing</th>
                <th className="px-3 py-3.5 text-right">CV RMSE (± Std)</th>
                <th className="px-3 py-3.5 text-right">CV R²</th>
                <th className="px-3 py-3.5 text-right">Test MAE</th>
                <th className="px-3 py-3.5 text-right">Test MSE</th>
                <th className="px-3 py-3.5 text-right">Test RMSE</th>
                <th className="px-3 py-3.5 text-right">Test R²</th>
                <th className="px-6 py-3.5">Best Hyperparameters</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {meta.models.map((m) => (
                <tr
                  key={m.key}
                  className={m.isSelected ? "bg-blue-50/60" : "hover:bg-slate-50/60"}
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{m.name}</span>
                      {m.isSelected && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-700 px-2 py-0.5 text-[10px] font-semibold text-white">
                          <CheckCircle2 className="h-3 w-3" />
                          Selected
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{m.preprocessing}</p>
                  </td>
                  <td className="px-3 py-4 text-right font-semibold text-slate-900 tabular-nums">
                    {formatUSD(m.cvRmseMean)}
                    <span className="block text-[11px] font-normal text-slate-500">
                      ± {formatUSD(m.cvRmseStd, 0)}
                    </span>
                  </td>
                  <td className="px-3 py-4 text-right text-slate-700 tabular-nums">
                    {m.cvR2Mean.toFixed(4)}
                  </td>
                  <td className="px-3 py-4 text-right text-slate-800 tabular-nums">
                    {formatUSD(m.mae)}
                  </td>
                  <td className="px-3 py-4 text-right text-xs text-slate-600 tabular-nums">
                    {Math.round(m.mse).toLocaleString()}
                  </td>
                  <td className="px-3 py-4 text-right text-slate-800 tabular-nums">
                    {formatUSD(m.rmse)}
                  </td>
                  <td className="px-3 py-4 text-right font-extrabold text-blue-700 tabular-nums">
                    {m.r2Score.toFixed(4)}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(m.bestParams).map(([pk, pv]) => (
                        <span
                          key={pk}
                          className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-700"
                        >
                          {pk}={String(pv)}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive Charts */}
      <section className="mt-8">
        <ModelsExplorerCharts meta={meta} />
      </section>

      {/* Feature Schema Reference */}
      <section className="card-surface mt-8 rounded-2xl p-6">
        <h2 className="text-base font-bold text-slate-900">
          Dataset Feature Dictionary — Medical Cost Personal Dataset (US)
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Target variable: <span className="font-mono">charges</span> — annual US
          medical insurance charges in USD (Range: {formatUSD(meta.dataset.chargesMin)}{" "}
          to {formatUSD(meta.dataset.chargesMax)}, Mean:{" "}
          {formatUSD(meta.dataset.chargesMean)}).
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              col: "age",
              type: "Numeric (int)",
              desc: `Customer's age in years (${meta.dataset.ageMin}–${meta.dataset.ageMax}, mean ${meta.dataset.ageMean}).`,
            },
            {
              col: "sex",
              type: "Categorical",
              desc: "Gender category encoded via One-Hot Encoding (female, male).",
            },
            {
              col: "bmi",
              type: "Numeric (float)",
              desc: `Body Mass Index in kg/m² (${meta.dataset.bmiMin}–${meta.dataset.bmiMax}, mean ${meta.dataset.bmiMean}).`,
            },
            {
              col: "children",
              type: "Numeric (int)",
              desc: `Number of dependents covered (${meta.dataset.childrenMin}–${meta.dataset.childrenMax}).`,
            },
            {
              col: "smoker",
              type: "Categorical",
              desc: `Smoking status (yes / no). ${meta.dataset.smokerPct}% of clean records are smokers.`,
            },
            {
              col: "region",
              type: "Categorical",
              desc: "US geographic region (southwest, southeast, northwest, northeast).",
            },
          ].map((f) => (
            <div
              key={f.col}
              className="rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-blue-700">
                  {f.col}
                </span>
                <span className="text-[11px] font-medium text-slate-500">
                  {f.type}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
