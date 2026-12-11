"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Download,
  Eye,
  FileDown,
  GitCompareArrows,
  Loader2,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import type { SavedPredictionDTO } from "@/lib/ml/types";
import {
  formatRegion,
  formatSex,
  formatShortDate,
  formatUSD,
} from "@/lib/validation";

interface HistorySummary {
  count: number;
  averageAnnual: number;
  minAnnual: number;
  maxAnnual: number;
}

export function HistoryTable({
  initialPredictions,
  initialSummary,
}: {
  initialPredictions: SavedPredictionDTO[];
  initialSummary: HistorySummary;
}) {
  const [items, setItems] = useState<SavedPredictionDTO[]>(initialPredictions);
  const [summary, setSummary] = useState<HistorySummary>(initialSummary);
  const [query, setQuery] = useState("");
  const [smokerFilter, setSmokerFilter] = useState("all");
  const [regionFilter, setRegionFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);

  const loadPredictions = useCallback(
    async (q: string, smoker: string, region: string, sortBy: string) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        if (smoker !== "all") params.set("smoker", smoker);
        if (region !== "all") params.set("region", region);
        params.set("sort", sortBy);

        const res = await fetch(`/api/predictions?${params.toString()}`, {
          cache: "no-store",
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !Array.isArray(data?.predictions)) {
          setError(data?.error ?? "Failed to filter prediction history.");
          return;
        }
        setItems(data.predictions);
        setSummary(data.summary);
      } catch {
        setError("Network error while loading prediction history.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!hasInteracted) return;
    const t = setTimeout(() => {
      void loadPredictions(query, smokerFilter, regionFilter, sort);
    }, 180);
    return () => clearTimeout(t);
  }, [query, smokerFilter, regionFilter, sort, hasInteracted, loadPredictions]);

  async function handleDelete(id: number) {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/predictions/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? "Unable to delete prediction.");
        return;
      }
      setConfirmDeleteId(null);
      await loadPredictions(query, smokerFilter, regionFilter, sort);
    } catch {
      setError("Network error while deleting record.");
    } finally {
      setDeletingId(null);
    }
  }

  function resetFilters() {
    setHasInteracted(true);
    setQuery("");
    setSmokerFilter("all");
    setRegionFilter("all");
    setSort("newest");
  }

  const isFiltered =
    query.trim().length > 0 || smokerFilter !== "all" || regionFilter !== "all";

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card-surface rounded-2xl px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Saved Estimates
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">
            {summary.count}
          </p>
        </div>
        <div className="card-surface rounded-2xl px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Average Annual
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-blue-700 tabular-nums">
            {summary.count > 0 ? formatUSD(summary.averageAnnual, 0) : "—"}
          </p>
        </div>
        <div className="card-surface rounded-2xl px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Lowest Estimate
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-700 tabular-nums">
            {summary.count > 0 ? formatUSD(summary.minAnnual, 0) : "—"}
          </p>
        </div>
        <div className="card-surface rounded-2xl px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Highest Estimate
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">
            {summary.count > 0 ? formatUSD(summary.maxAnnual, 0) : "—"}
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="card-surface rounded-2xl p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setHasInteracted(true);
                  setQuery(e.target.value);
                }}
                placeholder="Search ref code or label..."
                aria-label="Search prediction history"
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <select
              aria-label="Filter by smoking status"
              value={smokerFilter}
              onChange={(e) => {
                setHasInteracted(true);
                setSmokerFilter(e.target.value);
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-600"
            >
              <option value="all">All Smokers</option>
              <option value="no">Non-Smokers</option>
              <option value="yes">Smokers</option>
            </select>

            <select
              aria-label="Filter by US region"
              value={regionFilter}
              onChange={(e) => {
                setHasInteracted(true);
                setRegionFilter(e.target.value);
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-600"
            >
              <option value="all">All Regions</option>
              <option value="northeast">Northeast</option>
              <option value="northwest">Northwest</option>
              <option value="southeast">Southeast</option>
              <option value="southwest">Southwest</option>
            </select>

            <select
              aria-label="Sort predictions"
              value={sort}
              onChange={(e) => {
                setHasInteracted(true);
                setSort(e.target.value);
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-600"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="highest">Highest Charge</option>
              <option value="lowest">Lowest Charge</option>
            </select>

            {isFiltered && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                window.location.href = "/api/predictions/export";
              }}
              className="btn-secondary px-3.5 py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <Link href="/predict" className="btn-primary px-3.5 py-2 text-xs">
              <Plus className="h-3.5 w-3.5" />
              New Prediction
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {/* Table */}
      <div className="card-surface overflow-hidden rounded-2xl">
        {loading && (
          <div className="flex items-center gap-2 border-b border-slate-100 bg-blue-50/60 px-6 py-2 text-xs font-medium text-blue-700">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Refreshing records...
          </div>
        )}

        {items.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-base font-bold text-slate-900">
              {isFiltered
                ? "No predictions match your current filters."
                : "No saved predictions yet."}
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
              {isFiltered
                ? "Try clearing your search or filter selections to see all saved estimates."
                : "Submit customer details on the predictor page to calculate and store your first annual insurance estimate."}
            </p>
            <div className="mt-5">
              {isFiltered ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="btn-secondary px-5 py-2.5 text-sm"
                >
                  Reset Filters
                </button>
              ) : (
                <Link href="/predict" className="btn-primary px-5 py-2.5 text-sm">
                  Predict My Premium
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Reference &amp; Profile</th>
                  <th className="px-4 py-3.5">Customer Details</th>
                  <th className="px-4 py-3.5">Smoker</th>
                  <th className="px-4 py-3.5">Region</th>
                  <th className="px-4 py-3.5 text-right">Annual (USD)</th>
                  <th className="px-4 py-3.5 text-right">Monthly</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((p) => (
                  <tr
                    key={p.id}
                    className="transition-colors hover:bg-blue-50/35"
                  >
                    <td className="px-6 py-4">
                      <Link
                        href={`/predictions/${p.id}`}
                        className="font-bold text-slate-900 hover:text-blue-700"
                      >
                        {p.customerLabel || p.referenceCode}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono">{p.referenceCode}</span> ·{" "}
                        {formatShortDate(p.createdAt)}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-700 tabular-nums">
                      <span className="font-semibold">Age {p.age}</span> ·{" "}
                      {formatSex(p.sex)} · BMI {p.bmi.toFixed(1)} · {p.children}{" "}
                      {p.children === 1 ? "child" : "children"}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          p.smoker === "yes"
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        }`}
                      >
                        {p.smoker === "yes" ? "Smoker" : "Non-Smoker"}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-700">
                      {formatRegion(p.region)}
                    </td>
                    <td className="px-4 py-4 text-right font-extrabold text-slate-900 tabular-nums">
                      {formatUSD(p.annualPremium)}
                    </td>
                    <td className="px-4 py-4 text-right text-xs font-semibold text-blue-700 tabular-nums">
                      {formatUSD(p.monthlyPremium)}/mo
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/predictions/${p.id}`}
                          title="View prediction result"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Link>
                        <Link
                          href={`/compare?baseId=${p.id}`}
                          title="Compare what-if scenarios"
                          aria-label={`Compare ${p.referenceCode}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-blue-300 hover:text-blue-700"
                        >
                          <GitCompareArrows className="h-3.5 w-3.5" />
                        </Link>
                        <a
                          href={`/api/predictions/${p.id}/report`}
                          title="Download PDF report"
                          aria-label={`Download PDF for ${p.referenceCode}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-blue-300 hover:text-blue-700"
                        >
                          <FileDown className="h-3.5 w-3.5" />
                        </a>

                        {confirmDeleteId === p.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingId === p.id}
                              onClick={() => void handleDelete(p.id)}
                              className="inline-flex h-8 items-center rounded-lg bg-rose-600 px-2.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                            >
                              {deletingId === p.id ? "..." : "Confirm"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-600 hover:bg-slate-100"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.id)}
                            title="Delete record"
                            aria-label={`Delete ${p.referenceCode}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
