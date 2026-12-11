import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Cpu,
  Database,
  FileDown,
  GitCompareArrows,
  History,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { getModelMetadata } from "@/lib/ml/engine";
import { formatUSD } from "@/lib/validation";

export default function HomePage() {
  const meta = getModelMetadata();
  const winner = meta.models.find((m) => m.isSelected) ?? meta.models[0];

  const steps = [
    {
      step: "01",
      title: "Enter Personal & Health Details",
      description:
        "Provide age, gender, BMI (with built-in calculator), number of children, smoking status, and US region.",
      icon: ClipboardList,
    },
    {
      step: "02",
      title: "Validated Preprocessing",
      description:
        "Inputs are validated and transformed using the exact training-only imputer, encoder, and feature schema—zero data leakage.",
      icon: Database,
    },
    {
      step: "03",
      title: "Instant ML Model Inference",
      description: `The validation-selected ${winner.name} calculates your estimated annual US insurance charge and monthly equivalent.`,
      icon: Cpu,
    },
    {
      step: "04",
      title: "Explain, Compare & Export",
      description:
        "Inspect exact USD factor contributions (SHAP), compare what-if scenarios, review saved history, and download a PDF report.",
      icon: FileDown,
    },
  ];

  const features = [
    {
      title: "Annual & Monthly USD Estimates",
      description:
        "Real-time inference from a saved, pre-trained Scikit-learn pipeline—displaying both the estimated annual charge and exact ÷12 monthly equivalent.",
      icon: ShieldCheck,
    },
    {
      title: "Explainable Factor Breakdown",
      description:
        "Exact 6-feature Shapley (SHAP) attributions quantify how much each factor (smoking, age, BMI, children, region, gender) pushes your estimate in USD.",
      icon: Sparkles,
    },
    {
      title: "Interactive What-If Comparison",
      description:
        "Modify inputs side-by-side in our Scenario Workbench and explore live Age & BMI sensitivity curves to see how changes impact charges.",
      icon: GitCompareArrows,
    },
    {
      title: "4-Algorithm ML Benchmark",
      description:
        "Transparent comparison of Linear Regression, Decision Tree, Random Forest, and Gradient Boosting across MAE, MSE, RMSE, R², and 5-fold CV.",
      icon: BarChart3,
    },
    {
      title: "Persistent Prediction History",
      description:
        "Every submitted estimate is stored in the PostgreSQL database with search, filters, sorting, profile labels, CSV export, and one-click replay.",
      icon: History,
    },
    {
      title: "Downloadable PDF Reports",
      description:
        "Export a clean, executive-formatted PDF report summarizing customer inputs, predicted charges, SHAP impact bars, and all-model comparison.",
      icon: FileDown,
    },
  ];

  return (
    <div className="flex flex-col">
      {/* HERO SECTION */}
      <section className="hero-wash border-b border-blue-100/80">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="animate-fade-up lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-blue-700 shadow-xs">
                <ShieldCheck className="h-3.5 w-3.5" />
                InsureIQ – Smart Insurance Premium Prediction
              </div>

              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.35rem] lg:leading-[1.1]">
                Predict Your Annual Health Insurance Premium{" "}
                <span className="text-blue-700">with AI</span>
              </h1>

              <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">
                Enter your details and discover your estimated annual insurance cost
                using Machine Learning. Trained and cross-validated on the US Medical
                Cost Personal Dataset, with full USD explainability and instant PDF
                reports.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/predict"
                  className="btn-primary px-6 py-3.5 text-base"
                >
                  Predict My Premium
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#how-it-works"
                  className="btn-secondary px-6 py-3.5 text-base"
                >
                  Learn How It Works
                </a>
              </div>

              <p className="mt-5 text-xs text-slate-500">
                Displays estimated annual US insurance charges in US Dollars ($). Not
                an official insurer quote.
              </p>
            </div>

            <div className="animate-fade-up lg:col-span-5">
              <div className="card-surface overflow-hidden rounded-3xl p-3">
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#eef5fe]">
                  <Image
                    src="/images/hero-shield.png"
                    alt="InsureIQ protective glass shield and data wave illustration"
                    fill
                    priority
                    className="object-cover"
                    sizes="(max-width: 1024px) 100vw, 480px"
                  />
                </div>
                <div className="mt-3 grid grid-cols-3 divide-x divide-slate-100 rounded-2xl bg-slate-50/90 px-2 py-3 text-center">
                  <div className="px-2">
                    <p className="text-[11px] font-medium text-slate-500">
                      Active Model
                    </p>
                    <p className="mt-0.5 truncate text-xs font-bold text-slate-900 sm:text-sm">
                      {winner.shortName}
                    </p>
                  </div>
                  <div className="px-2">
                    <p className="text-[11px] font-medium text-slate-500">
                      Test R² Score
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-blue-700 tabular-nums">
                      {winner.r2Score.toFixed(4)}
                    </p>
                  </div>
                  <div className="px-2">
                    <p className="text-[11px] font-medium text-slate-500">
                      Test MAE
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
                      {formatUSD(winner.mae, 0)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* KPI STRIP */}
          <div className="mt-14 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="card-surface rounded-2xl px-5 py-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Clean US Records
              </p>
              <p className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">
                {meta.dataset.cleanRows.toLocaleString()}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {meta.dataset.rawRows.toLocaleString()} raw · {meta.dataset.duplicatesRemoved} duplicate removed
              </p>
            </div>

            <div className="card-surface rounded-2xl px-5 py-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Models Compared
              </p>
              <p className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">
                {meta.models.length} Algorithms
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                80:20 split · {meta.dataset.cvFolds}-fold CV tuned
              </p>
            </div>

            <div className="card-surface rounded-2xl px-5 py-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Held-Out R² Score
              </p>
              <p className="mt-1.5 text-2xl font-extrabold text-blue-700 tabular-nums">
                {(winner.r2Score * 100).toFixed(2)}%
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Variance explained on unseen data
              </p>
            </div>

            <div className="card-surface rounded-2xl px-5 py-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Dataset Average (USD)
              </p>
              <p className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">
                {formatUSD(meta.dataset.chargesMean, 0)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Median: {formatUSD(meta.dataset.chargesMedian, 0)} / year
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ABOUT INSUREIQ */}
      <section id="about" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="card-surface overflow-hidden rounded-3xl p-2.5">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl">
                <Image
                  src="/images/about-wellness.jpg"
                  alt="Smiling family walking outdoors representing proactive health coverage planning"
                  fill
                  className="object-cover"
                  sizes="(max-width: 1024px) 100vw, 480px"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <p className="text-xs font-bold uppercase tracking-widest text-blue-700">
              About InsureIQ
            </p>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Transparent, Data-Driven Health Insurance Cost Estimation
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              InsureIQ transforms six everyday demographic and health attributes—age,
              gender, Body Mass Index (BMI), number of dependents, smoking status, and
              US geographic region—into an interpretable estimate of annual medical
              insurance charges in US Dollars ($).
            </p>
            <p className="mt-3 text-base leading-relaxed text-slate-600">
              Instead of relying on static rules or black-box numbers, every estimate
              comes from a genuinely trained Machine Learning pipeline evaluated across
              four distinct regression algorithms. Users see both annual and monthly
              equivalents alongside exact factor-level explanations showing why the
              model arrived at that amount.
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                "Trained on real US insurance.csv records",
                "Zero data leakage inside CV pipelines",
                "Exact Shapley (SHAP) USD explanations",
                "Saved model artifacts—no retraining per click",
              ].map((point) => (
                <div key={point} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <span className="text-sm font-medium text-slate-700">{point}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section
        id="how-it-works"
        className="scroll-mt-20 border-y border-slate-200/80 bg-white py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-blue-700">
              How It Works
            </p>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              From Customer Profile to Explainable Estimate in Four Steps
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Clean validation, deterministic model preprocessing, and instant
              visual reporting in less than a second.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="card-surface card-surface-hover rounded-2xl p-6"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-2xl font-extrabold text-blue-100 tabular-nums">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-5 text-base font-bold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* MACHINE LEARNING TECHNOLOGY */}
      <section id="ml-technology" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-blue-700">
              Machine Learning Technology
            </p>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Four Algorithms Rigorously Trained, Tuned &amp; Compared
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Using Python, Scikit-learn, Pandas, NumPy, and Joblib, we evaluated all
              four models with an 80:20 split ({meta.dataset.trainRows} train /{" "}
              {meta.dataset.testRows} test) and 5-fold cross-validation. The winning
              model—<strong className="text-slate-900">{winner.name}</strong>—was
              selected strictly by lowest cross-validation RMSE (
              {formatUSD(winner.cvRmseMean)}), and also leads on held-out MAE, RMSE,
              and R².
            </p>
          </div>
          <Link
            href="/models"
            className="btn-secondary shrink-0 self-start px-5 py-2.5 text-sm md:self-auto"
          >
            Explore Full Analytics
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="card-surface mt-8 overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Algorithm</th>
                  <th className="px-4 py-3.5 text-right">5-Fold CV RMSE</th>
                  <th className="px-4 py-3.5 text-right">Test MAE</th>
                  <th className="px-4 py-3.5 text-right">Test RMSE</th>
                  <th className="px-4 py-3.5 text-right">Test MSE</th>
                  <th className="px-4 py-3.5 text-right">Test R²</th>
                  <th className="px-6 py-3.5 text-right">Selection</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {meta.models.map((m) => (
                  <tr
                    key={m.key}
                    className={
                      m.isSelected
                        ? "bg-blue-50/65"
                        : "hover:bg-slate-50/70 transition-colors"
                    }
                  >
                    <td className="px-6 py-4 font-semibold text-slate-900">
                      {m.name}
                    </td>
                    <td className="px-4 py-4 text-right font-semibold text-slate-800 tabular-nums">
                      {formatUSD(m.cvRmseMean)}
                    </td>
                    <td className="px-4 py-4 text-right text-slate-700 tabular-nums">
                      {formatUSD(m.mae)}
                    </td>
                    <td className="px-4 py-4 text-right text-slate-700 tabular-nums">
                      {formatUSD(m.rmse)}
                    </td>
                    <td className="px-4 py-4 text-right text-slate-600 tabular-nums">
                      {Math.round(m.mse).toLocaleString()}
                    </td>
                    <td className="px-4 py-4 text-right font-bold text-blue-700 tabular-nums">
                      {m.r2Score.toFixed(4)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {m.isSelected ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-700 px-2.5 py-1 text-xs font-semibold text-white">
                          <CheckCircle2 className="h-3 w-3" />
                          Selected
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                          Compared
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 bg-slate-50/60 px-6 py-3 text-xs text-slate-500">
            Complete trained pipeline saved to{" "}
            <span className="font-mono text-slate-700">{meta.joblibArtifact}</span>{" "}
            (Scikit-learn {meta.sklearnVersion}) and exported with verified max
            parity error of{" "}
            <span className="font-mono text-slate-700">
              ${winner.exportMaxError.toFixed(8)}
            </span>{" "}
            for instant, zero-retraining inference.
          </div>
        </div>
      </section>

      {/* KEY FEATURES */}
      <section id="features" className="border-t border-slate-200/80 bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-blue-700">
              Key Features
            </p>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Built Like a Modern Insurance Technology Platform
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Everything needed to estimate, interpret, compare, save, and share
              health insurance charge predictions.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="card-surface card-surface-hover rounded-2xl p-6"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* PROJECT DISCLAIMER & CTA */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-blue-200/90 bg-blue-50/70 p-6 sm:p-8">
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Project Disclaimer &amp; Dataset Scope
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                InsureIQ is trained on the historical US{" "}
                <strong>Medical Cost Personal Dataset (insurance.csv)</strong>, which
                records annual US medical insurance charges in{" "}
                <strong>US Dollars ($)</strong>. All predictions generated by this
                application are <strong>estimated annual insurance charges</strong> for
                educational and analytical demonstration—they are{" "}
                <strong>not</strong> official insurer quotes, binding underwriting
                offers, medical advice, or actual membership fees. This model reflects
                US insurance charge patterns only and does <strong>not</strong> predict
                Indian insurance prices or coverage rates for other countries.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 rounded-3xl bg-gradient-to-r from-blue-700 to-blue-800 px-6 py-10 text-center text-white shadow-lg shadow-blue-900/15 sm:px-12">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Ready to Estimate Your Annual Insurance Charge?
          </h2>
          <p className="mx-auto mt-2.5 max-w-xl text-sm text-blue-100 sm:text-base">
            Enter six simple details to get your AI-generated annual and monthly USD
            estimate with full factor-by-factor explainability.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/predict"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-blue-800 shadow-sm transition hover:bg-blue-50"
            >
              Predict My Premium
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/compare"
              className="inline-flex items-center gap-2 rounded-xl border border-blue-400/60 bg-blue-800/40 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-800/70"
            >
              Compare Scenarios
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
