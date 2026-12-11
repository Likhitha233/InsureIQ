import rawModelsBundle from "@/lib/ml/trained-models.json";
import rawMetadata from "@/lib/ml/model-metadata.json";
import type {
  CounterfactualInsight,
  CustomerInput,
  FeatureContribution,
  ModelConsensusItem,
  ModelMetadata,
  PredictionResultPayload,
  RegionValue,
  SensitivityPoint,
  SexValue,
  SmokerValue,
} from "@/lib/ml/types";
import {
  formatRegion,
  formatSex,
  formatUSD,
  getBmiCategory,
  getRiskTier,
} from "@/lib/validation";

interface ExportedTree {
  feature: number[];
  threshold: number[];
  childrenLeft: number[];
  childrenRight: number[];
  value: number[];
}

interface ExportedPreprocessor {
  numericFeatures: string[];
  categoricalFeatures: string[];
  numericMedians: number[];
  categoricalModes: string[];
  scaled: boolean;
  dropFirst: boolean;
  categories: string[][];
  featureNames: string[];
  means?: number[];
  scales?: number[];
}

interface ExportedModel {
  key: string;
  name: string;
  shortName: string;
  type: "linear" | "decision_tree" | "random_forest" | "gradient_boosting";
  preprocessor: ExportedPreprocessor;
  intercept?: number;
  coefficients?: number[];
  tree?: ExportedTree;
  trees?: ExportedTree[];
  initPrediction?: number;
  learningRate?: number;
}

interface RawFeatureRow {
  age: number;
  sex: SexValue;
  bmi: number;
  children: number;
  smoker: SmokerValue;
  region: RegionValue;
}

interface TrainedModelsBundle {
  version: string;
  trainedAt: string;
  selectedModelKey: string;
  selectedModelName: string;
  joblibArtifact: string;
  trainTargetMean: number;
  percentiles: number[];
  shapBackground: RawFeatureRow[];
  models: Record<string, ExportedModel>;
  paritySamples: Array<{
    input: RawFeatureRow;
    expected: Record<string, number>;
  }>;
}

const bundle = rawModelsBundle as unknown as TrainedModelsBundle;
const metadata = rawMetadata as unknown as ModelMetadata;

const FEATURE_KEYS = ["age", "sex", "bmi", "children", "smoker", "region"] as const;
type FeatureKey = (typeof FEATURE_KEYS)[number];

const FEATURE_LABELS: Record<FeatureKey, string> = {
  age: "Age",
  sex: "Gender",
  bmi: "Body Mass Index (BMI)",
  children: "Number of Children",
  smoker: "Smoking Status",
  region: "US Region",
};

// Precompute exact Shapley coalition weights for n = 6 features (2^6 = 64 subsets)
const FACTORIAL = [1, 1, 2, 6, 24, 120, 720];
const N_FEATURES = FEATURE_KEYS.length;
const SHAP_WEIGHTS: number[] = [];
for (let k = 0; k < N_FEATURES; k++) {
  SHAP_WEIGHTS.push((FACTORIAL[k] * FACTORIAL[N_FEATURES - k - 1]) / FACTORIAL[N_FEATURES]);
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function evalTree(tree: ExportedTree, row: number[]): number {
  let node = 0;
  const feature = tree.feature;
  const threshold = tree.threshold;
  const left = tree.childrenLeft;
  const right = tree.childrenRight;
  const value = tree.value;
  while (feature[node] >= 0) {
    // Match Scikit-learn Cython tree float32 sample cast against float64 threshold
    if (Math.fround(row[feature[node]]) <= threshold[node]) {
      node = left[node];
    } else {
      node = right[node];
    }
  }
  return value[node];
}

function transformRow(prep: ExportedPreprocessor, input: RawFeatureRow): number[] {
  const vec: number[] = [];
  const nums = [input.age, input.bmi, input.children];
  for (let i = 0; i < nums.length; i++) {
    let v = Number.isFinite(nums[i]) ? nums[i] : prep.numericMedians[i];
    if (prep.scaled && prep.means && prep.scales) {
      v = (v - prep.means[i]) / prep.scales[i];
    }
    vec.push(v);
  }
  const catsRaw = [input.sex, input.smoker, input.region];
  for (let i = 0; i < catsRaw.length; i++) {
    const val = (catsRaw[i] || prep.categoricalModes[i]).toLowerCase();
    const cats = prep.categories[i];
    const startIdx = prep.dropFirst ? 1 : 0;
    for (let j = startIdx; j < cats.length; j++) {
      vec.push(val === cats[j] ? 1 : 0);
    }
  }
  return vec;
}

export function predictRawWithModel(modelKey: string, input: RawFeatureRow): number {
  const model = bundle.models[modelKey];
  if (!model) {
    throw new Error(`Unknown ML model key: ${modelKey}`);
  }
  const x = transformRow(model.preprocessor, input);
  switch (model.type) {
    case "linear": {
      let sum = model.intercept ?? 0;
      const coefs = model.coefficients ?? [];
      for (let i = 0; i < coefs.length; i++) {
        sum += coefs[i] * x[i];
      }
      return sum;
    }
    case "decision_tree": {
      if (!model.tree) throw new Error("Missing decision tree payload");
      return evalTree(model.tree, x);
    }
    case "random_forest": {
      const trees = model.trees ?? [];
      let sum = 0;
      for (let i = 0; i < trees.length; i++) {
        sum += evalTree(trees[i], x);
      }
      return sum / trees.length;
    }
    case "gradient_boosting": {
      let sum = model.initPrediction ?? 0;
      const lr = model.learningRate ?? 0.1;
      const trees = model.trees ?? [];
      for (let i = 0; i < trees.length; i++) {
        sum += lr * evalTree(trees[i], x);
      }
      return sum;
    }
  }
}

function clampCharge(raw: number): number {
  // Floor negative linear-model extrapolations cleanly to $0 while preserving realistic positive estimates
  return round2(Math.max(0, raw));
}

function computeDatasetPercentile(amount: number): number {
  const pcts = bundle.percentiles;
  if (amount <= pcts[0]) return 1;
  if (amount >= pcts[pcts.length - 1]) return 99;
  for (let p = 0; p < pcts.length; p++) {
    if (amount <= pcts[p]) {
      return Math.max(1, Math.min(99, p));
    }
  }
  return 99;
}

/**
 * Exact 6-feature Shapley (SHAP) attribution over all 2^6 = 64 feature coalitions
 * evaluated against the 24-sample quantile-stratified training background.
 * Satisfies efficiency: baseValue + sum(shap[i]) === f(input).
 */
function computeExactShap(
  modelKey: string,
  input: RawFeatureRow
): { baseValue: number; shap: Record<FeatureKey, number> } {
  const bg = bundle.shapBackground;
  const totalMasks = 1 << N_FEATURES; // 64
  const subsetExpectations = new Float64Array(totalMasks);

  for (let mask = 0; mask < totalMasks; mask++) {
    let sum = 0;
    for (let b = 0; b < bg.length; b++) {
      const ref = bg[b];
      const hybrid: RawFeatureRow = {
        age: (mask & 1) !== 0 ? input.age : ref.age,
        sex: (mask & 2) !== 0 ? input.sex : ref.sex,
        bmi: (mask & 4) !== 0 ? input.bmi : ref.bmi,
        children: (mask & 8) !== 0 ? input.children : ref.children,
        smoker: (mask & 16) !== 0 ? input.smoker : ref.smoker,
        region: (mask & 32) !== 0 ? input.region : ref.region,
      };
      sum += predictRawWithModel(modelKey, hybrid);
    }
    subsetExpectations[mask] = sum / bg.length;
  }

  const shapValues: Record<FeatureKey, number> = {
    age: 0,
    sex: 0,
    bmi: 0,
    children: 0,
    smoker: 0,
    region: 0,
  };

  for (let i = 0; i < N_FEATURES; i++) {
    const bit = 1 << i;
    let phi = 0;
    for (let mask = 0; mask < totalMasks; mask++) {
      if ((mask & bit) !== 0) continue;
      // Popcount of mask (0..5)
      let k = 0;
      let tmp = mask;
      while (tmp > 0) {
        k += tmp & 1;
        tmp >>= 1;
      }
      phi += SHAP_WEIGHTS[k] * (subsetExpectations[mask | bit] - subsetExpectations[mask]);
    }
    shapValues[FEATURE_KEYS[i]] = phi;
  }

  return {
    baseValue: subsetExpectations[0],
    shap: shapValues,
  };
}

function buildFeatureNote(feature: FeatureKey, input: RawFeatureRow, impact: number): string {
  const dir = impact > 25 ? "raises" : impact < -25 ? "lowers" : "has minimal effect on";
  switch (feature) {
    case "smoker":
      return input.smoker === "yes"
        ? "Tobacco use is the strongest risk multiplier in US medical charge data."
        : "Non-smoker status substantially reduces expected annual medical charges.";
    case "age":
      return input.age < 35
        ? `Age ${input.age} is below the dataset average (${metadata.dataset.ageMean} yrs) and ${dir} the estimate.`
        : input.age >= 50
          ? `Age ${input.age} is above the dataset average (${metadata.dataset.ageMean} yrs), reflecting higher utilization risk.`
          : `Age ${input.age} sits near the dataset midpoint and ${dir} the estimate.`;
    case "bmi": {
      const cat = getBmiCategory(input.bmi).label;
      if (input.bmi >= 30 && input.smoker === "yes") {
        return `BMI ${input.bmi.toFixed(1)} (${cat}) interacts strongly with smoking status in the tree ensemble.`;
      }
      return `BMI ${input.bmi.toFixed(1)} (${cat}) ${dir} the predicted charge relative to baseline.`;
    }
    case "children":
      return input.children === 0
        ? "Zero covered dependents keeps the estimate slightly closer to baseline."
        : `${input.children} dependent${input.children === 1 ? "" : "s"} ${dir} expected annual charges.`;
    case "region":
      return `The US ${formatRegion(input.region)} region ${dir} the estimate compared to the national sample.`;
    case "sex":
      return `Gender (${formatSex(input.sex)}) typically has a very small marginal effect in this dataset.`;
  }
}

function buildDisplayValue(feature: FeatureKey, input: RawFeatureRow): string {
  switch (feature) {
    case "age":
      return `${input.age} years`;
    case "sex":
      return formatSex(input.sex);
    case "bmi":
      return `${input.bmi.toFixed(1)} (${getBmiCategory(input.bmi).label})`;
    case "children":
      return input.children === 0
        ? "0 children"
        : `${input.children} ${input.children === 1 ? "child" : "children"}`;
    case "smoker":
      return input.smoker === "yes" ? "Yes (Smoker)" : "No (Non-Smoker)";
    case "region":
      return formatRegion(input.region);
  }
}

export function getModelMetadata(): ModelMetadata {
  return metadata;
}

export function runPrediction(customer: CustomerInput): PredictionResultPayload {
  const cleanRow: RawFeatureRow = {
    age: Math.round(customer.age),
    sex: customer.sex,
    bmi: Math.round(customer.bmi * 100) / 100,
    children: Math.round(customer.children),
    smoker: customer.smoker,
    region: customer.region,
  };

  const selectedKey = bundle.selectedModelKey;
  const rawPred = predictRawWithModel(selectedKey, cleanRow);
  const annualPremium = clampCharge(rawPred);
  const monthlyPremium = round2(annualPremium / 12);
  const riskTier = getRiskTier(annualPremium);
  const bmiInfo = getBmiCategory(cleanRow.bmi);
  const percentile = computeDatasetPercentile(annualPremium);

  // Exact Shapley contributions
  const { baseValue, shap } = computeExactShap(selectedKey, cleanRow);
  const totalAbs =
    FEATURE_KEYS.reduce((acc, k) => acc + Math.abs(shap[k]), 0) || 1;

  const contributions: FeatureContribution[] = FEATURE_KEYS.map((feat): FeatureContribution => {
    const val = shap[feat];
    const absShare = round2((Math.abs(val) / totalAbs) * 100);
    const direction: FeatureContribution["direction"] =
      val > 25 ? "increases" : val < -25 ? "decreases" : "neutral";
    return {
      feature: feat,
      label: FEATURE_LABELS[feat],
      displayValue: buildDisplayValue(feat, cleanRow),
      impactUsd: round2(val),
      absSharePct: absShare,
      direction,
      note: buildFeatureNote(feat, cleanRow, val),
    };
  }).sort((a, b) => Math.abs(b.impactUsd) - Math.abs(a.impactUsd));

  // Counterfactual what-if simulations directly from the live trained model
  const counterfactuals: CounterfactualInsight[] = [];

  const toggledSmoker: SmokerValue = cleanRow.smoker === "yes" ? "no" : "yes";
  const smokerPred = clampCharge(
    predictRawWithModel(selectedKey, { ...cleanRow, smoker: toggledSmoker })
  );
  const smokerDelta = round2(smokerPred - annualPremium);
  counterfactuals.push({
    id: "smoker-toggle",
    title: cleanRow.smoker === "yes" ? "If Non-Smoker" : "If Smoker",
    scenarioLabel:
      cleanRow.smoker === "yes" ? "Smoking Status: Yes -> No" : "Smoking Status: No -> Yes",
    estimatedAnnual: smokerPred,
    deltaAnnual: smokerDelta,
    deltaMonthly: round2(smokerDelta / 12),
    description:
      cleanRow.smoker === "yes"
        ? `Changing smoking status to No lowers the model's annual estimate by ${formatUSD(Math.abs(smokerDelta))}.`
        : `Changing smoking status to Yes would raise the model's annual estimate by ${formatUSD(Math.abs(smokerDelta))}.`,
  });

  if (cleanRow.bmi >= 25) {
    const healthyBmi = 22.0;
    const bmiPred = clampCharge(
      predictRawWithModel(selectedKey, { ...cleanRow, bmi: healthyBmi })
    );
    const bmiDelta = round2(bmiPred - annualPremium);
    counterfactuals.push({
      id: "bmi-healthy",
      title: "At Healthy BMI (22.0)",
      scenarioLabel: `BMI: ${cleanRow.bmi.toFixed(1)} -> 22.0`,
      estimatedAnnual: bmiPred,
      deltaAnnual: bmiDelta,
      deltaMonthly: round2(bmiDelta / 12),
      description:
        Math.abs(bmiDelta) < 25
          ? "At BMI 22.0, the tree ensemble predicts nearly the same annual charge for this profile."
          : bmiDelta < 0
            ? `Lowering BMI to 22.0 reduces the estimated annual charge by ${formatUSD(Math.abs(bmiDelta))}.`
            : `Adjusting BMI to 22.0 shifts the estimated annual charge by ${formatUSD(bmiDelta)}.`,
    });
  } else {
    const higherBmi = 31.5;
    const bmiPred = clampCharge(
      predictRawWithModel(selectedKey, { ...cleanRow, bmi: higherBmi })
    );
    const bmiDelta = round2(bmiPred - annualPremium);
    counterfactuals.push({
      id: "bmi-obese",
      title: "If BMI Reached 31.5",
      scenarioLabel: `BMI: ${cleanRow.bmi.toFixed(1)} -> 31.5`,
      estimatedAnnual: bmiPred,
      deltaAnnual: bmiDelta,
      deltaMonthly: round2(bmiDelta / 12),
      description:
        bmiDelta > 0
          ? `A BMI in the obese range (31.5) increases this estimate by ${formatUSD(bmiDelta)}/year.`
          : "Your current BMI range keeps projected charges close to the 31.5 threshold for non-smokers.",
    });
  }

  const futureAge = Math.min(64, cleanRow.age + 5);
  const compareAge = cleanRow.age >= 64 ? 54 : futureAge;
  const agePred = clampCharge(
    predictRawWithModel(selectedKey, { ...cleanRow, age: compareAge })
  );
  const ageDelta = round2(agePred - annualPremium);
  counterfactuals.push({
    id: "age-shift",
    title: cleanRow.age >= 64 ? "10 Years Younger (Age 54)" : `In 5 Years (Age ${compareAge})`,
    scenarioLabel: `Age: ${cleanRow.age} -> ${compareAge}`,
    estimatedAnnual: agePred,
    deltaAnnual: ageDelta,
    deltaMonthly: round2(ageDelta / 12),
    description:
      ageDelta >= 0
        ? `At age ${compareAge} with all other inputs unchanged, the estimate increases by ${formatUSD(ageDelta)}/year.`
        : `At age ${compareAge} with all other inputs unchanged, the estimate is ${formatUSD(Math.abs(ageDelta))}/year lower.`,
  });

  // Consensus predictions across all 4 genuinely trained algorithms
  const modelConsensus: ModelConsensusItem[] = metadata.models.map((m) => {
    const pred = clampCharge(predictRawWithModel(m.key, cleanRow));
    return {
      key: m.key,
      name: m.name,
      shortName: m.shortName,
      annualPremium: pred,
      monthlyPremium: round2(pred / 12),
      isSelected: m.isSelected,
      testR2: m.r2Score,
      cvRmse: m.cvRmseMean,
    };
  });

  // Dynamic plain-English explanation grounded in exact SHAP contributions
  const diffFromMean = annualPremium - metadata.dataset.chargesMean;
  const relText =
    Math.abs(diffFromMean) < 400
      ? `very close to the US dataset average of ${formatUSD(metadata.dataset.chargesMean)}`
      : diffFromMean < 0
        ? `${formatUSD(Math.abs(diffFromMean))} below the US dataset average of ${formatUSD(metadata.dataset.chargesMean)}`
        : `${formatUSD(diffFromMean)} above the US dataset average of ${formatUSD(metadata.dataset.chargesMean)}`;

  const top1 = contributions[0];
  const top2 = contributions[1];
  const top1Phrase = `${top1.label} (${top1.displayValue}, ${top1.impactUsd >= 0 ? "+" : "-"}${formatUSD(Math.abs(top1.impactUsd))})`;
  const top2Phrase = `${top2.label} (${top2.displayValue}, ${top2.impactUsd >= 0 ? "+" : "-"}${formatUSD(Math.abs(top2.impactUsd))})`;

  const summaryText =
    `Based on your profile, the validation-selected ${bundle.selectedModelName} estimates an annual US medical insurance charge of ${formatUSD(annualPremium)} (${formatUSD(monthlyPremium)}/month), which is ${relText} and sits near the ${percentile}th percentile of the 1,337 clean historical records. ` +
    `Relative to the model's training baseline (${formatUSD(round2(baseValue))}), the two largest drivers of this estimate are ${top1Phrase} and ${top2Phrase}. ` +
    (cleanRow.smoker === "yes" && cleanRow.bmi >= 30
      ? "Because both smoking status and BMI >= 30 are present, the ensemble captures their strong compounding risk pattern observed in the dataset."
      : cleanRow.smoker === "no"
        ? "Non-smoking status keeps your estimate substantially below comparable smoker profiles of the same age."
        : "Smoking status accounts for the largest upward shift in this estimate compared with non-smoking peers.");

  // Out-of-training-range advisory notes (honest ML transparency)
  const outOfTrainingRangeNotes: string[] = [];
  if (cleanRow.age > metadata.dataset.ageMax) {
    outOfTrainingRangeNotes.push(
      `Age ${cleanRow.age} exceeds the training dataset maximum (${metadata.dataset.ageMax}); tree models extrapolate flatly beyond age ${metadata.dataset.ageMax}.`
    );
  }
  if (cleanRow.bmi < metadata.dataset.bmiMin || cleanRow.bmi > metadata.dataset.bmiMax) {
    outOfTrainingRangeNotes.push(
      `BMI ${cleanRow.bmi.toFixed(1)} lies outside the training dataset range (${metadata.dataset.bmiMin}–${metadata.dataset.bmiMax}).`
    );
  }
  if (cleanRow.children > metadata.dataset.childrenMax) {
    outOfTrainingRangeNotes.push(
      `${cleanRow.children} children exceeds the training dataset maximum (${metadata.dataset.childrenMax}).`
    );
  }

  return {
    annualPremium,
    monthlyPremium,
    modelKey: selectedKey,
    modelName: bundle.selectedModelName,
    modelVersion: bundle.version,
    riskTier,
    baseValue: round2(baseValue),
    explanation: {
      baseValue: round2(baseValue),
      rawPrediction: round2(rawPred),
      datasetPercentile: percentile,
      datasetMean: metadata.dataset.chargesMean,
      datasetMedian: metadata.dataset.chargesMedian,
      bmiCategory: bmiInfo.label,
      summaryText,
      contributions,
      counterfactuals,
      modelConsensus,
    },
    outOfTrainingRangeNotes,
  };
}

export function computeSensitivityCurve(
  baseInput: CustomerInput,
  feature: "age" | "bmi"
): SensitivityPoint[] {
  const selectedKey = bundle.selectedModelKey;
  const row: RawFeatureRow = {
    age: Math.round(baseInput.age),
    sex: baseInput.sex,
    bmi: Math.round(baseInput.bmi * 100) / 100,
    children: Math.round(baseInput.children),
    smoker: baseInput.smoker,
    region: baseInput.region,
  };

  const points: SensitivityPoint[] = [];
  if (feature === "age") {
    for (let age = 18; age <= 64; age += 2) {
      const nonSmoker = clampCharge(
        predictRawWithModel(selectedKey, { ...row, age, smoker: "no" })
      );
      const smoker = clampCharge(
        predictRawWithModel(selectedKey, { ...row, age, smoker: "yes" })
      );
      points.push({
        x: age,
        label: `${age}`,
        nonSmoker,
        smoker,
        activeProfile: row.smoker === "yes" ? smoker : nonSmoker,
      });
    }
  } else {
    for (let bmi = 16; bmi <= 48; bmi += 1.5) {
      const b = Math.round(bmi * 10) / 10;
      const nonSmoker = clampCharge(
        predictRawWithModel(selectedKey, { ...row, bmi: b, smoker: "no" })
      );
      const smoker = clampCharge(
        predictRawWithModel(selectedKey, { ...row, bmi: b, smoker: "yes" })
      );
      points.push({
        x: b,
        label: b.toFixed(1),
        nonSmoker,
        smoker,
        activeProfile: row.smoker === "yes" ? smoker : nonSmoker,
      });
    }
  }
  return points;
}

export function verifyParityWithSklearn(): {
  ok: boolean;
  maxErrorUsd: number;
  samplesChecked: number;
} {
  let maxErr = 0;
  for (const sample of bundle.paritySamples) {
    for (const [modelKey, expected] of Object.entries(sample.expected)) {
      const actual = predictRawWithModel(modelKey, sample.input);
      const err = Math.abs(actual - expected);
      if (err > maxErr) maxErr = err;
    }
  }
  return {
    ok: maxErr < 1e-4,
    maxErrorUsd: maxErr,
    samplesChecked: bundle.paritySamples.length,
  };
}
