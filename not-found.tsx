import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
        <ShieldAlert className="h-7 w-7" />
      </div>
      <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900">
        Page or Prediction Not Found
      </h1>
      <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
        The record you requested may have been deleted or the URL may be incorrect.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-secondary px-5 py-2.5 text-sm">
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
        <Link href="/predict" className="btn-primary px-5 py-2.5 text-sm">
          Predict My Premium
        </Link>
      </div>
    </div>
  );
}
