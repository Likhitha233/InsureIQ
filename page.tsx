import { desc } from "drizzle-orm";
import { GitCompareArrows } from "lucide-react";
import { db } from "@/db";
import { predictions } from "@/db/schema";
import { computeSensitivityCurve, runPrediction } from "@/lib/ml/engine";
import type { CustomerInput } from "@/lib/ml/types";
import { toPredictionDTO } from "@/lib/prediction-mapper";
import { CompareWorkbench } from "@/components/CompareWorkbench";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Compare Scenarios | InsureIQ",
  description:
    "Adjust customer inputs side-by-side and compare estimated annual US health insurance charges in real time.",
};

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ baseId?: string }>;
}) {
  const { baseId } = await searchParams;

  const rows = await db
    .select()
    .from(predictions)
    .orderBy(desc(predictions.createdAt), desc(predictions.id))
    .limit(25);
  const saved = rows.map(toPredictionDTO);

  const baseMatch =
    baseId && /^\d+$/.test(baseId)
      ? saved.find((p) => p.id === Number(baseId))
      : undefined;

  const initialA: CustomerInput = baseMatch
    ? {
        age: baseMatch.age,
        sex: baseMatch.sex,
        bmi: baseMatch.bmi,
        children: baseMatch.children,
        smoker: baseMatch.smoker,
        region: baseMatch.region,
        customerLabel: baseMatch.customerLabel ?? baseMatch.referenceCode,
      }
    : {
        age: 38,
        sex: "male",
        bmi: 31.2,
        children: 1,
        smoker: "yes",
        region: "southeast",
        customerLabel: "Baseline Scenario A",
      };

  // Meaningful default comparison for Scenario B
  const initialB: CustomerInput = {
    ...initialA,
    smoker: initialA.smoker === "yes" ? "no" : "yes",
    bmi: initialA.smoker === "yes" && initialA.bmi >= 25 ? 23.5 : initialA.bmi,
    customerLabel: "Modified Scenario B",
  };

  const initialResultA = runPrediction(initialA);
  const initialResultB = runPrediction(initialB);
  const initialSensitivity = computeSensitivityCurve(initialA, "age");

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-semibold text-blue-700">
          <GitCompareArrows className="h-3.5 w-3.5" />
          Interactive What-If Simulator · USD ($)
        </div>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Compare Premium Estimates Side by Side
        </h1>
        <p className="mt-2 text-base text-slate-600">
          Adjust age, BMI, smoking status, dependents, gender, or US region to see
          exactly how our trained Machine Learning model responds—or load any saved
          prediction from history.
        </p>
      </div>

      <div className="mt-8">
        <CompareWorkbench
          initialA={initialA}
          initialB={initialB}
          initialResultA={initialResultA}
          initialResultB={initialResultB}
          initialSensitivity={initialSensitivity}
          savedPredictions={saved}
        />
      </div>
    </div>
  );
}
