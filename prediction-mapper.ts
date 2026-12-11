import crypto from "node:crypto";
import type { PredictionRow } from "@/db/schema";
import type {
  RegionValue,
  RiskTier,
  SavedPredictionDTO,
  SexValue,
  SmokerValue,
} from "@/lib/ml/types";

export function generateReferenceCode(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `IQ-${year}-${suffix}`;
}

export function toPredictionDTO(row: PredictionRow): SavedPredictionDTO {
  return {
    id: row.id,
    referenceCode: row.referenceCode,
    customerLabel: row.customerLabel ?? null,
    age: row.age,
    sex: row.sex as SexValue,
    bmi: row.bmi,
    children: row.children,
    smoker: row.smoker as SmokerValue,
    region: row.region as RegionValue,
    annualPremium: row.annualPremium,
    monthlyPremium: row.monthlyPremium,
    modelName: row.modelName,
    modelVersion: row.modelVersion,
    riskTier: row.riskTier as RiskTier,
    baseValue: row.baseValue,
    explanation: row.explanationJson,
    createdAt: row.createdAt.toISOString(),
  };
}
