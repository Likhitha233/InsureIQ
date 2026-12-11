import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";
import type { StoredExplanation } from "@/lib/ml/types";

export const predictions = pgTable("predictions", {
  id: serial("id").primaryKey(),
  referenceCode: varchar("reference_code", { length: 32 }).notNull().unique(),
  customerLabel: varchar("customer_label", { length: 120 }),
  age: integer("age").notNull(),
  sex: varchar("sex", { length: 16 }).notNull(),
  bmi: doublePrecision("bmi").notNull(),
  children: integer("children").notNull(),
  smoker: varchar("smoker", { length: 8 }).notNull(),
  region: varchar("region", { length: 24 }).notNull(),
  annualPremium: doublePrecision("annual_premium").notNull(),
  monthlyPremium: doublePrecision("monthly_premium").notNull(),
  modelName: varchar("model_name", { length: 80 }).notNull(),
  modelVersion: varchar("model_version", { length: 32 }).notNull().default("1.0.0"),
  riskTier: varchar("risk_tier", { length: 24 }).notNull(),
  baseValue: doublePrecision("base_value").notNull(),
  explanationJson: jsonb("explanation_json").$type<StoredExplanation>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const modelRuns = pgTable("model_runs", {
  id: serial("id").primaryKey(),
  modelKey: varchar("model_key", { length: 48 }).notNull().unique(),
  modelName: varchar("model_name", { length: 80 }).notNull(),
  mae: doublePrecision("mae").notNull(),
  mse: doublePrecision("mse").notNull(),
  rmse: doublePrecision("rmse").notNull(),
  r2Score: doublePrecision("r2_score").notNull(),
  cvRmseMean: doublePrecision("cv_rmse_mean").notNull(),
  cvRmseStd: doublePrecision("cv_rmse_std").notNull(),
  cvR2Mean: doublePrecision("cv_r2_mean").notNull(),
  isSelected: boolean("is_selected").notNull().default(false),
  bestParamsJson: jsonb("best_params_json")
    .$type<Record<string, string | number | boolean>>()
    .notNull(),
  trainedAt: timestamp("trained_at", { withTimezone: true }).defaultNow().notNull(),
});

export type PredictionRow = typeof predictions.$inferSelect;
export type NewPredictionRow = typeof predictions.$inferInsert;
export type ModelRunRow = typeof modelRuns.$inferSelect;
