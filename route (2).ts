import { NextRequest, NextResponse } from "next/server";
import { computeSensitivityCurve, runPrediction } from "@/lib/ml/engine";
import { previewRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = previewRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid scenario inputs.",
        },
        { status: 400 }
      );
    }

    const { scenarios, sweepFeature, sweepBaseIndex } = parsed.data;
    const results = scenarios.map((input) => runPrediction(input));

    let sensitivity = null;
    if (sweepFeature) {
      const baseIdx = Math.min(sweepBaseIndex ?? 0, scenarios.length - 1);
      sensitivity = {
        feature: sweepFeature,
        points: computeSensitivityCurve(scenarios[baseIdx], sweepFeature),
      };
    }

    return NextResponse.json({ results, sensitivity });
  } catch (err) {
    console.error("POST /api/predict-preview error:", err);
    return NextResponse.json(
      { error: "Failed to run comparison preview." },
      { status: 500 }
    );
  }
}
