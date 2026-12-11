export type SexValue = "male" | "female";
export type SmokerValue = "yes" | "no";
export type RegionValue = "southwest" | "southeast" | "northwest" | "northeast";
export type RiskTier = "Low" | "Moderate" | "Elevated" | "High";

export interface CustomerInput {
  age: number;
  sex: SexValue;
  bmi: number;
  children: number;
  smoker: SmokerValue;
  region: RegionValue;
  customerLabel?: string | null;
}

export interface FeatureContribution {
  feature: "age" | "sex" | "bmi" | "children" | "smoker" | "region";
  label: string;
  displayValue: string;
  impactUsd: number;
  absSharePct: number;
  direction: "increases" | "decreases" | "neutral";
  note: string;
}

export interface CounterfactualInsight {
  id: string;
  title: string;
  scenarioLabel: string;
  estimatedAnnual: number;
  deltaAnnual: number;
  deltaMonthly: number;
  description: string;
}

export interface ModelConsensusItem {
  key: string;
  name: string;
  shortName: string;
  annualPremium: number;
  monthlyPremium: number;
  isSelected: boolean;
  testR2: number;
  cvRmse: number;
}

export interface StoredExplanation {
  baseValue: number;
  rawPrediction: number;
  datasetPercentile: number;
  datasetMean: number;
  datasetMedian: number;
  bmiCategory: string;
  summaryText: string;
  contributions: FeatureContribution[];
  counterfactuals: CounterfactualInsight[];
  modelConsensus: ModelConsensusItem[];
}

export interface PredictionResultPayload {
  annualPremium: number;
  monthlyPremium: number;
  modelKey: string;
  modelName: string;
  modelVersion: string;
  riskTier: RiskTier;
  baseValue: number;
  explanation: StoredExplanation;
  outOfTrainingRangeNotes: string[];
}

export interface SavedPredictionDTO {
  id: number;
  referenceCode: string;
  customerLabel: string | null;
  age: number;
  sex: SexValue;
  bmi: number;
  children: number;
  smoker: SmokerValue;
  region: RegionValue;
  annualPremium: number;
  monthlyPremium: number;
  modelName: string;
  modelVersion: string;
  riskTier: RiskTier;
  baseValue: number;
  explanation: StoredExplanation;
  createdAt: string;
}

export interface ModelMetricRecord {
  key: string;
  name: string;
  shortName: string;
  description: string;
  preprocessing: string;
  candidatesEvaluated: number;
  bestParams: Record<string, string | number | boolean>;
  cvRmseMean: number;
  cvRmseStd: number;
  cvRmseFolds: number[];
  cvMaeMean: number;
  cvR2Mean: number;
  cvR2Std: number;
  mae: number;
  mse: number;
  rmse: number;
  r2Score: number;
  trainR2Score: number;
  exportMaxError: number;
  isSelected: boolean;
}

export interface ModelMetadata {
  version: string;
  trainedAt: string;
  sklearnVersion: string;
  joblibArtifact: string;
  joblibSizeBytes: number;
  selectedModelKey: string;
  selectedModelName: string;
  selectionCriterion: string;
  dataset: {
    name: string;
    currency: string;
    country: string;
    rawRows: number;
    missingValues: number;
    missingByColumn: Record<string, number>;
    duplicatesRemoved: number;
    cleanRows: number;
    trainRows: number;
    testRows: number;
    testSplitRatio: number;
    cvFolds: number;
    randomState: number;
    chargesMean: number;
    chargesMedian: number;
    chargesStd: number;
    chargesMin: number;
    chargesMax: number;
    ageMin: number;
    ageMax: number;
    ageMean: number;
    bmiMin: number;
    bmiMax: number;
    bmiMean: number;
    childrenMin: number;
    childrenMax: number;
    smokerPct: number;
  };
  models: ModelMetricRecord[];
  featureImportances: Array<{
    feature: string;
    label: string;
    r2Drop: number;
    r2DropStd: number;
    sharePct: number;
  }>;
  actualVsPredicted: Array<{
    actual: number;
    predicted: number;
    smoker: string;
    age: number;
    bmi: number;
    region: string;
  }>;
  eda: {
    bySmoker: Array<{
      smoker: string;
      key: string;
      count: number;
      sharePct: number;
      mean: number;
      median: number;
    }>;
    byRegion: Array<{
      region: string;
      key: string;
      count: number;
      mean: number;
      median: number;
    }>;
    byAge: Array<{
      bracket: string;
      count: number;
      mean: number;
      nonSmokerMean: number;
      smokerMean: number;
    }>;
    byBmi: Array<{
      category: string;
      count: number;
      mean: number;
      nonSmokerMean: number;
      smokerMean: number;
    }>;
    byChildren: Array<{
      children: string;
      count: number;
      mean: number;
    }>;
    chargesHistogram: Array<{
      range: string;
      count: number;
    }>;
  };
}

export interface SensitivityPoint {
  x: number;
  label: string;
  nonSmoker: number;
  smoker: number;
  activeProfile: number;
}
