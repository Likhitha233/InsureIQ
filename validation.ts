import { z } from "zod";
import type { RegionValue, RiskTier, SexValue, SmokerValue } from "@/lib/ml/types";

export const predictInputSchema = z.object({
  age: z.coerce
    .number()
    .finite("Please enter a valid age.")
    .int("Age must be a whole number.")
    .min(18, "Age must be at least 18 years.")
    .max(100, "Age cannot exceed 100 years."),
  sex: z.enum(["male", "female"], {
    message: "Please select Male or Female.",
  }),
  bmi: z.coerce
    .number()
    .finite("Please enter a valid BMI.")
    .min(12, "BMI must be at least 12.0.")
    .max(60, "BMI cannot exceed 60.0."),
  children: z.coerce
    .number()
    .finite("Please enter a valid number of children.")
    .int("Number of children must be a whole number.")
    .min(0, "Number of children cannot be negative.")
    .max(10, "Number of children cannot exceed 10."),
  smoker: z.enum(["yes", "no"], {
    message: "Please select Yes or No for smoking status.",
  }),
  region: z.enum(["southwest", "southeast", "northwest", "northeast"], {
    message: "Please select a valid US region.",
  }),
  customerLabel: z
    .string()
    .trim()
    .max(100, "Profile label must be 100 characters or fewer.")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const previewRequestSchema = z.object({
  scenarios: z.array(predictInputSchema).min(1).max(4),
  sweepFeature: z.enum(["age", "bmi"]).optional(),
  sweepBaseIndex: z.number().int().min(0).max(3).optional(),
});

export const updateLabelSchema = z.object({
  customerLabel: z
    .string()
    .trim()
    .max(100, "Profile label must be 100 characters or fewer.")
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export function formatUSD(amount: number, decimals = 2): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatSignedUSD(amount: number, decimals = 2): string {
  if (!Number.isFinite(amount) || Math.abs(amount) < 0.005) {
    return "$0.00";
  }
  const sign = amount > 0 ? "+" : "-";
  return `${sign}${formatUSD(Math.abs(amount), decimals)}`;
}

export function formatCompactUSD(amount: number): string {
  if (Math.abs(amount) >= 1000) {
    return `$${(amount / 1000).toFixed(amount % 1000 === 0 ? 0 : 1)}k`;
  }
  return `$${Math.round(amount)}`;
}

export function getBmiCategory(bmi: number): {
  label: string;
  tone: "blue" | "emerald" | "amber" | "rose";
} {
  if (bmi < 18.5) return { label: "Underweight", tone: "blue" };
  if (bmi < 25) return { label: "Healthy Weight", tone: "emerald" };
  if (bmi < 30) return { label: "Overweight", tone: "amber" };
  return { label: "Obese (30+)", tone: "rose" };
}

export function getRiskTier(annualPremium: number): RiskTier {
  if (annualPremium < 6500) return "Low";
  if (annualPremium < 14500) return "Moderate";
  if (annualPremium < 28000) return "Elevated";
  return "High";
}

export function capitalize(value: string): string {
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

export function formatSex(sex: SexValue): string {
  return sex === "male" ? "Male" : "Female";
}

export function formatSmoker(smoker: SmokerValue): string {
  return smoker === "yes" ? "Yes (Smoker)" : "No (Non-Smoker)";
}

export function formatRegion(region: RegionValue): string {
  const map: Record<RegionValue, string> = {
    southwest: "Southwest",
    southeast: "Southeast",
    northwest: "Northwest",
    northeast: "Northeast",
  };
  return map[region] ?? capitalize(region);
}

export function formatPredictionDate(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return "Unknown date";
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

export function formatShortDate(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

export function getOrdinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}
