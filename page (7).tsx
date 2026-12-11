import { desc } from "drizzle-orm";
import { History } from "lucide-react";
import { db } from "@/db";
import { predictions } from "@/db/schema";
import { toPredictionDTO } from "@/lib/prediction-mapper";
import { HistoryTable } from "@/components/HistoryTable";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Prediction History | InsureIQ",
  description:
    "Browse, filter, compare, export, and download PDF reports for previously saved health insurance charge predictions.",
};

export default async function HistoryPage() {
  const rows = await db
    .select()
    .from(predictions)
    .orderBy(desc(predictions.createdAt), desc(predictions.id));

  const items = rows.map(toPredictionDTO);
  const count = items.length;
  const sum = items.reduce((acc, r) => acc + r.annualPremium, 0);
  const summary = {
    count,
    averageAnnual: count > 0 ? Math.round((sum / count) * 100) / 100 : 0,
    minAnnual: count > 0 ? Math.min(...items.map((r) => r.annualPremium)) : 0,
    maxAnnual: count > 0 ? Math.max(...items.map((r) => r.annualPremium)) : 0,
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-semibold text-blue-700">
          <History className="h-3.5 w-3.5" />
          PostgreSQL Prediction Log · USD ($)
        </div>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Previous Predictions History
        </h1>
        <p className="mt-2 text-base text-slate-600">
          Review past estimated annual US health insurance charges, reopen detailed
          explainability dashboards, launch what-if comparisons, or download PDF and
          CSV reports.
        </p>
      </div>

      <div className="mt-8">
        <HistoryTable initialPredictions={items} initialSummary={summary} />
      </div>
    </div>
  );
}
