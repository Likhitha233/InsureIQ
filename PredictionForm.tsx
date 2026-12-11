"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Calculator,
  ChevronDown,
  ChevronUp,
  Loader2,
  Sparkles,
} from "lucide-react";
import type { RegionValue, SexValue, SmokerValue } from "@/lib/ml/types";
import { getBmiCategory } from "@/lib/validation";

interface PresetProfile {
  label: string;
  age: string;
  sex: SexValue;
  bmi: string;
  children: string;
  smoker: SmokerValue;
  region: RegionValue;
}

const PRESETS: PresetProfile[] = [
  {
    label: "Young Non-Smoker",
    age: "25",
    sex: "female",
    bmi: "22.4",
    children: "0",
    smoker: "no",
    region: "northwest",
  },
  {
    label: "Family Profile",
    age: "39",
    sex: "male",
    bmi: "27.8",
    children: "2",
    smoker: "no",
    region: "northeast",
  },
  {
    label: "Smoker Profile",
    age: "42",
    sex: "male",
    bmi: "31.9",
    children: "1",
    smoker: "yes",
    region: "southeast",
  },
  {
    label: "Age 58 Non-Smoker",
    age: "58",
    sex: "female",
    bmi: "26.5",
    children: "0",
    smoker: "no",
    region: "southwest",
  },
];

export function PredictionForm({
  datasetRanges,
}: {
  datasetRanges: {
    ageMin: number;
    ageMax: number;
    bmiMin: number;
    bmiMax: number;
    childrenMin: number;
    childrenMax: number;
  };
}) {
  const router = useRouter();

  const [age, setAge] = useState("34");
  const [sex, setSex] = useState<SexValue>("female");
  const [bmi, setBmi] = useState("26.5");
  const [children, setChildren] = useState("1");
  const [smoker, setSmoker] = useState<SmokerValue>("no");
  const [region, setRegion] = useState<RegionValue>("southwest");
  const [customerLabel, setCustomerLabel] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Built-in BMI calculator state
  const [showBmiCalc, setShowBmiCalc] = useState(false);
  const [calcUnit, setCalcUnit] = useState<"metric" | "imperial">("metric");
  const [heightCm, setHeightCm] = useState("170");
  const [weightKg, setWeightKg] = useState("72");
  const [heightFt, setHeightFt] = useState("5");
  const [heightIn, setHeightIn] = useState("7");
  const [weightLbs, setWeightLbs] = useState("160");

  const parsedBmi = Number(bmi);
  const bmiInfo =
    bmi.trim() !== "" && Number.isFinite(parsedBmi) && parsedBmi >= 12 && parsedBmi <= 60
      ? getBmiCategory(parsedBmi)
      : null;

  const parsedAge = Number(age);
  const parsedChildren = Number(children);
  const outOfRangeWarnings: string[] = [];
  if (Number.isFinite(parsedAge) && parsedAge > datasetRanges.ageMax && parsedAge <= 100) {
    outOfRangeWarnings.push(
      `Age ${parsedAge} is above the dataset's training maximum (${datasetRanges.ageMax} yrs); tree models flatten above age ${datasetRanges.ageMax}.`
    );
  }
  if (
    Number.isFinite(parsedBmi) &&
    parsedBmi >= 12 &&
    (parsedBmi < datasetRanges.bmiMin || parsedBmi > datasetRanges.bmiMax)
  ) {
    outOfRangeWarnings.push(
      `BMI ${parsedBmi.toFixed(1)} lies outside the dataset's observed range (${datasetRanges.bmiMin}–${datasetRanges.bmiMax}).`
    );
  }
  if (
    Number.isFinite(parsedChildren) &&
    parsedChildren > datasetRanges.childrenMax &&
    parsedChildren <= 10
  ) {
    outOfRangeWarnings.push(
      `${parsedChildren} children exceeds the dataset's training maximum (${datasetRanges.childrenMax}).`
    );
  }

  function applyPreset(p: PresetProfile) {
    setAge(p.age);
    setSex(p.sex);
    setBmi(p.bmi);
    setChildren(p.children);
    setSmoker(p.smoker);
    setRegion(p.region);
    setCustomerLabel(p.label);
    setFieldErrors({});
    setFormError(null);
  }

  function applyCalculatedBmi() {
    let computed: number | null = null;
    if (calcUnit === "metric") {
      const cm = Number(heightCm);
      const kg = Number(weightKg);
      if (cm > 50 && cm < 260 && kg > 20 && kg < 350) {
        const m = cm / 100;
        computed = kg / (m * m);
      }
    } else {
      const ft = Number(heightFt);
      const inches = Number(heightIn);
      const lbs = Number(weightLbs);
      const totalIn = ft * 12 + inches;
      if (totalIn > 24 && totalIn < 108 && lbs > 45 && lbs < 750) {
        computed = (lbs / (totalIn * totalIn)) * 703;
      }
    }

    if (computed !== null && Number.isFinite(computed)) {
      const clamped = Math.max(12, Math.min(60, computed));
      setBmi(clamped.toFixed(1));
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.bmi;
        return next;
      });
      setShowBmiCalc(false);
    }
  }

  function validateClient(): Record<string, string> {
    const errors: Record<string, string> = {};
    const ageNum = Number(age);
    if (age.trim() === "" || !Number.isFinite(ageNum) || !Number.isInteger(ageNum)) {
      errors.age = "Please enter a whole number for age.";
    } else if (ageNum < 18 || ageNum > 100) {
      errors.age = "Age must be between 18 and 100 years.";
    }

    const bmiNum = Number(bmi);
    if (bmi.trim() === "" || !Number.isFinite(bmiNum)) {
      errors.bmi = "Please enter a valid BMI number.";
    } else if (bmiNum < 12 || bmiNum > 60) {
      errors.bmi = "BMI must be between 12.0 and 60.0.";
    }

    const childNum = Number(children);
    if (
      children.trim() === "" ||
      !Number.isFinite(childNum) ||
      !Number.isInteger(childNum)
    ) {
      errors.children = "Please enter a whole number of children.";
    } else if (childNum < 0 || childNum > 10) {
      errors.children = "Number of children must be between 0 and 10.";
    }

    if (customerLabel.trim().length > 100) {
      errors.customerLabel = "Profile label must be 100 characters or fewer.";
    }

    return errors;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setFormError("Please fix the highlighted fields before submitting.");
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const response = await fetch("/api/predictions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          age: Number(age),
          sex,
          bmi: Number(bmi),
          children: Number(children),
          smoker,
          region,
          customerLabel: customerLabel.trim() || null,
        }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        if (data?.fieldErrors && typeof data.fieldErrors === "object") {
          setFieldErrors(data.fieldErrors);
        }
        setFormError(
          data?.error ?? "Unable to generate prediction. Please check your inputs."
        );
        setSubmitting(false);
        return;
      }

      const id = data?.prediction?.id;
      if (!id) {
        setFormError("Prediction succeeded but returned an unexpected response.");
        setSubmitting(false);
        return;
      }

      router.push(`/predictions/${id}`);
    } catch {
      setFormError("Network error while contacting the prediction server. Please try again.");
      setSubmitting(false);
    }
  }

  const bmiBadgeTone =
    bmiInfo?.tone === "emerald"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : bmiInfo?.tone === "amber"
        ? "bg-amber-50 text-amber-700 border-amber-200"
        : bmiInfo?.tone === "rose"
          ? "bg-rose-50 text-rose-700 border-rose-200"
          : "bg-blue-50 text-blue-700 border-blue-200";

  return (
    <div className="card-surface rounded-3xl p-6 sm:p-8">
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            Enter Your Details to Predict Your Annual Premium
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            All six attributes are validated and passed directly into our saved ML
            pipeline.
          </p>
        </div>
      </div>

      {/* Quick Presets */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
          <Sparkles className="h-3.5 w-3.5 text-blue-600" />
          Quick-fill sample:
        </span>
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => applyPreset(p)}
            className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
          >
            {p.label}
          </button>
        ))}
      </div>

      {formError && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
        <div className="grid gap-6 sm:grid-cols-2">
          {/* AGE */}
          <div>
            <label
              htmlFor="field-age"
              className="block text-sm font-semibold text-slate-800"
            >
              Age <span className="text-rose-500">*</span>
            </label>
            <div className="relative mt-1.5">
              <input
                id="field-age"
                name="age"
                type="number"
                min={18}
                max={100}
                step={1}
                required
                value={age}
                onChange={(e) => {
                  setAge(e.target.value);
                  if (fieldErrors.age) setFieldErrors((p) => ({ ...p, age: "" }));
                }}
                placeholder="e.g. 34"
                className={`w-full rounded-xl border bg-white px-4 py-3 pr-16 text-sm text-slate-900 tabular-nums shadow-2xs outline-none transition focus:ring-2 ${
                  fieldErrors.age
                    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-200"
                    : "border-slate-300 focus:border-blue-600 focus:ring-blue-100"
                }`}
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">
                years
              </span>
            </div>
            {fieldErrors.age ? (
              <p className="mt-1.5 text-xs font-medium text-rose-600">
                {fieldErrors.age}
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500">
                Customer&apos;s age in years (dataset range: {datasetRanges.ageMin}–
                {datasetRanges.ageMax}).
              </p>
            )}
          </div>

          {/* GENDER */}
          <div>
            <label
              htmlFor="field-sex"
              className="block text-sm font-semibold text-slate-800"
            >
              Gender <span className="text-rose-500">*</span>
            </label>
            <select
              id="field-sex"
              name="sex"
              value={sex}
              onChange={(e) => setSex(e.target.value as SexValue)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            >
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
            <p className="mt-1.5 text-xs text-slate-500">
              Biological sex category as encoded in{" "}
              <span className="font-mono">insurance.csv</span>.
            </p>
          </div>

          {/* BMI */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="field-bmi"
                className="block text-sm font-semibold text-slate-800"
              >
                BMI (Body Mass Index) <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setShowBmiCalc((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
              >
                <Calculator className="h-3.5 w-3.5" />
                Calculate BMI
                {showBmiCalc ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </button>
            </div>
            <div className="relative mt-1.5">
              <input
                id="field-bmi"
                name="bmi"
                type="number"
                min={12}
                max={60}
                step={0.1}
                required
                value={bmi}
                onChange={(e) => {
                  setBmi(e.target.value);
                  if (fieldErrors.bmi) setFieldErrors((p) => ({ ...p, bmi: "" }));
                }}
                placeholder="e.g. 26.5"
                className={`w-full rounded-xl border bg-white px-4 py-3 pr-16 text-sm text-slate-900 tabular-nums shadow-2xs outline-none transition focus:ring-2 ${
                  fieldErrors.bmi
                    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-200"
                    : "border-slate-300 focus:border-blue-600 focus:ring-blue-100"
                }`}
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">
                kg/m²
              </span>
            </div>
            {fieldErrors.bmi ? (
              <p className="mt-1.5 text-xs font-medium text-rose-600">
                {fieldErrors.bmi}
              </p>
            ) : (
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <p className="text-xs text-slate-500">
                  Healthy range: 18.5–24.9
                </p>
                {bmiInfo && (
                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${bmiBadgeTone}`}
                  >
                    {bmiInfo.label}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* NUMBER OF CHILDREN */}
          <div>
            <label
              htmlFor="field-children"
              className="block text-sm font-semibold text-slate-800"
            >
              Number of Children <span className="text-rose-500">*</span>
            </label>
            <div className="relative mt-1.5">
              <input
                id="field-children"
                name="children"
                type="number"
                min={0}
                max={10}
                step={1}
                required
                value={children}
                onChange={(e) => {
                  setChildren(e.target.value);
                  if (fieldErrors.children)
                    setFieldErrors((p) => ({ ...p, children: "" }));
                }}
                placeholder="0"
                className={`w-full rounded-xl border bg-white px-4 py-3 pr-24 text-sm text-slate-900 tabular-nums shadow-2xs outline-none transition focus:ring-2 ${
                  fieldErrors.children
                    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-200"
                    : "border-slate-300 focus:border-blue-600 focus:ring-blue-100"
                }`}
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">
                dependents
              </span>
            </div>
            {fieldErrors.children ? (
              <p className="mt-1.5 text-xs font-medium text-rose-600">
                {fieldErrors.children}
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500">
                Covered dependents (dataset range: {datasetRanges.childrenMin}–
                {datasetRanges.childrenMax}).
              </p>
            )}
          </div>

          {/* COLLAPSIBLE BMI CALCULATOR */}
          {showBmiCalc && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-800">
                  Quick BMI Calculator
                </p>
                <div className="inline-flex rounded-lg border border-blue-200 bg-white p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setCalcUnit("metric")}
                    className={`rounded-md px-2.5 py-1 font-semibold transition ${
                      calcUnit === "metric"
                        ? "bg-blue-700 text-white"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Metric (cm / kg)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalcUnit("imperial")}
                    className={`rounded-md px-2.5 py-1 font-semibold transition ${
                      calcUnit === "imperial"
                        ? "bg-blue-700 text-white"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Imperial (ft / lbs)
                  </button>
                </div>
              </div>

              {calcUnit === "metric" ? (
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="text-xs font-medium text-slate-700">
                      Height (cm)
                    </label>
                    <input
                      type="number"
                      min={100}
                      max={240}
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-700">
                      Weight (kg)
                    </label>
                    <input
                      type="number"
                      min={30}
                      max={300}
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={applyCalculatedBmi}
                      className="btn-primary w-full px-4 py-2 text-xs"
                    >
                      Apply BMI to Form
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-4">
                  <div>
                    <label className="text-xs font-medium text-slate-700">Feet</label>
                    <input
                      type="number"
                      min={3}
                      max={8}
                      value={heightFt}
                      onChange={(e) => setHeightFt(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-700">Inches</label>
                    <input
                      type="number"
                      min={0}
                      max={11}
                      value={heightIn}
                      onChange={(e) => setHeightIn(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-700">
                      Weight (lbs)
                    </label>
                    <input
                      type="number"
                      min={60}
                      max={650}
                      value={weightLbs}
                      onChange={(e) => setWeightLbs(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={applyCalculatedBmi}
                      className="btn-primary w-full px-3 py-2 text-xs"
                    >
                      Apply BMI
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SMOKING STATUS */}
          <div>
            <label
              htmlFor="field-smoker"
              className="block text-sm font-semibold text-slate-800"
            >
              Smoking Status <span className="text-rose-500">*</span>
            </label>
            <select
              id="field-smoker"
              name="smoker"
              value={smoker}
              onChange={(e) => setSmoker(e.target.value as SmokerValue)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            >
              <option value="no">No</option>
              <option value="yes">Yes</option>
            </select>
            <p className="mt-1.5 text-xs text-slate-500">
              Strongest predictor of annual medical charges in the dataset.
            </p>
          </div>

          {/* REGION */}
          <div>
            <label
              htmlFor="field-region"
              className="block text-sm font-semibold text-slate-800"
            >
              Region (United States) <span className="text-rose-500">*</span>
            </label>
            <select
              id="field-region"
              name="region"
              value={region}
              onChange={(e) => setRegion(e.target.value as RegionValue)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            >
              <option value="southwest">Southwest</option>
              <option value="southeast">Southeast</option>
              <option value="northwest">Northwest</option>
              <option value="northeast">Northeast</option>
            </select>
            <p className="mt-1.5 text-xs text-slate-500">
              US residential region used for regional charge patterns.
            </p>
          </div>
        </div>

        {/* OPTIONAL LABEL */}
        <div>
          <label
            htmlFor="field-label"
            className="block text-sm font-semibold text-slate-800"
          >
            Profile Label{" "}
            <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="field-label"
            name="customerLabel"
            type="text"
            maxLength={100}
            value={customerLabel}
            onChange={(e) => setCustomerLabel(e.target.value)}
            placeholder="e.g. 2026 Personal Estimate or Non-Smoker Goal"
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
          <p className="mt-1.5 text-xs text-slate-500">
            Helps identify this record later in your Prediction History and PDF report.
          </p>
        </div>

        {outOfRangeWarnings.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900">
            <p className="font-semibold">Dataset Range Note</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {outOfRangeWarnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full px-6 py-4 text-sm tracking-wide uppercase sm:text-base"
          >
            {submitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Running ML Model &amp; Saving Estimate...
              </>
            ) : (
              <>
                PREDICT MY ANNUAL PREMIUM
                <ArrowRight className="h-5 w-5" />
              </>
            )}
          </button>
          <p className="mt-3 text-center text-xs text-slate-500">
            Output is displayed in US Dollars ($) and automatically saved to your
            prediction history.
          </p>
        </div>
      </form>
    </div>
  );
}
