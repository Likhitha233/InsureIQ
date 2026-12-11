import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200/90 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <BrandLogo className="h-8 w-8" />
              <span className="text-base font-extrabold tracking-tight text-slate-900">
                Insure<span className="text-blue-700">IQ</span>
              </span>
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600">
              Smart Insurance Premium Prediction powered by genuinely trained and
              cross-validated Scikit-learn regression models on the US Medical Cost
              Personal Dataset (<span className="font-mono text-xs">insurance.csv</span>).
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Platform
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/" className="hover:text-blue-700 transition-colors">
                  Home Overview
                </Link>
              </li>
              <li>
                <Link href="/predict" className="hover:text-blue-700 transition-colors">
                  Predict My Premium
                </Link>
              </li>
              <li>
                <Link href="/compare" className="hover:text-blue-700 transition-colors">
                  Scenario Comparison
                </Link>
              </li>
              <li>
                <Link href="/models" className="hover:text-blue-700 transition-colors">
                  ML Models &amp; Dataset
                </Link>
              </li>
              <li>
                <Link href="/history" className="hover:text-blue-700 transition-colors">
                  Prediction History
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Important Notice (USD)
            </h3>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              All values are displayed in US Dollars ($) and represent{" "}
              <strong className="font-semibold text-slate-700">
                estimated annual US medical insurance charges
              </strong>
              , not official insurer quotes or actual membership fees. This model is
              trained strictly on historical US data and does not predict Indian or
              non-US insurance pricing.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} InsureIQ – Smart Insurance Premium Prediction.</p>
          <p>Educational &amp; Analytical ML Application · Currency: USD ($)</p>
        </div>
      </div>
    </footer>
  );
}
