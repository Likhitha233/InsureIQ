import "dotenv/config";
import { db, pool } from "@/db";
import { modelRuns, predictions } from "@/db/schema";
import { getModelMetadata, runPrediction, verifyParityWithSklearn } from "@/lib/ml/engine";
import type { CustomerInput } from "@/lib/ml/types";

const SAMPLE_PROFILES: Array<{
  referenceCode: string;
  input: CustomerInput;
  daysAgo: number;
}> = [
  {
    referenceCode: "IQ-DEMO-1001",
    daysAgo: 6,
    input: {
      age: 26,
      sex: "female",
      bmi: 22.8,
      children: 0,
      smoker: "no",
      region: "northwest",
      customerLabel: "Young Adult (Healthy BMI)",
    },
  },
  {
    referenceCode: "IQ-DEMO-1002",
    daysAgo: 4,
    input: {
      age: 38,
      sex: "male",
      bmi: 27.4,
      children: 2,
      smoker: "no",
      region: "northeast",
      customerLabel: "Mid-Career Parent (2 Kids)",
    },
  },
  {
    referenceCode: "IQ-DEMO-1003",
    daysAgo: 3,
    input: {
      age: 32,
      sex: "female",
      bmi: 26.2,
      children: 1,
      smoker: "yes",
      region: "southwest",
      customerLabel: "Adult Smoker (Moderate BMI)",
    },
  },
  {
    referenceCode: "IQ-DEMO-1004",
    daysAgo: 2,
    input: {
      age: 54,
      sex: "male",
      bmi: 33.6,
      children: 2,
      smoker: "yes",
      region: "southeast",
      customerLabel: "Higher-Risk Smoker Profile",
    },
  },
  {
    referenceCode: "IQ-DEMO-1005",
    daysAgo: 1,
    input: {
      age: 58,
      sex: "female",
      bmi: 28.9,
      children: 0,
      smoker: "no",
      region: "southwest",
      customerLabel: "Pre-Retirement Non-Smoker",
    },
  },
];

async function main() {
  const parity = verifyParityWithSklearn();
  console.log(
    `TypeScript <-> Scikit-learn parity: ok=${parity.ok}, maxError=$${parity.maxErrorUsd.toFixed(8)} (${parity.samplesChecked} samples x 4 models)`
  );
  if (!parity.ok) {
    throw new Error(`Parity check failed: maxError=${parity.maxErrorUsd}`);
  }

  const meta = getModelMetadata();
  const trainedDate = new Date(meta.trainedAt);

  for (const m of meta.models) {
    await db
      .insert(modelRuns)
      .values({
        modelKey: m.key,
        modelName: m.name,
        mae: m.mae,
        mse: m.mse,
        rmse: m.rmse,
        r2Score: m.r2Score,
        cvRmseMean: m.cvRmseMean,
        cvRmseStd: m.cvRmseStd,
        cvR2Mean: m.cvR2Mean,
        isSelected: m.isSelected,
        bestParamsJson: m.bestParams,
        trainedAt: trainedDate,
      })
      .onConflictDoUpdate({
        target: modelRuns.modelKey,
        set: {
          modelName: m.name,
          mae: m.mae,
          mse: m.mse,
          rmse: m.rmse,
          r2Score: m.r2Score,
          cvRmseMean: m.cvRmseMean,
          cvRmseStd: m.cvRmseStd,
          cvR2Mean: m.cvR2Mean,
          isSelected: m.isSelected,
          bestParamsJson: m.bestParams,
          trainedAt: trainedDate,
        },
      });
  }
  console.log(`Synced ${meta.models.length} trained model benchmarks in model_runs.`);

  const now = Date.now();
  for (const sample of SAMPLE_PROFILES) {
    const result = runPrediction(sample.input);
    const createdAt = new Date(now - sample.daysAgo * 24 * 60 * 60 * 1000);
    await db
      .insert(predictions)
      .values({
        referenceCode: sample.referenceCode,
        customerLabel: sample.input.customerLabel ?? null,
        age: sample.input.age,
        sex: sample.input.sex,
        bmi: sample.input.bmi,
        children: sample.input.children,
        smoker: sample.input.smoker,
        region: sample.input.region,
        annualPremium: result.annualPremium,
        monthlyPremium: result.monthlyPremium,
        modelName: result.modelName,
        modelVersion: result.modelVersion,
        riskTier: result.riskTier,
        baseValue: result.baseValue,
        explanationJson: result.explanation,
        createdAt,
      })
      .onConflictDoNothing({ target: predictions.referenceCode });
  }
  console.log(`Seeded sample prediction records (idempotent).`);
}

main()
  .then(async () => {
    await pool.end();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("Seed failed:", err);
    await pool.end();
    process.exit(1);
  });
