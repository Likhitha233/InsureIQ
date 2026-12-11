import { NextResponse } from "next/server";
import { db } from "@/db";
import { modelRuns } from "@/db/schema";
import { asc } from "drizzle-orm";
import { getModelMetadata, verifyParityWithSklearn } from "@/lib/ml/engine";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const metadata = getModelMetadata();
    const parity = verifyParityWithSklearn();

    let dbRunsCount = 0;
    try {
      const existing = await db.select().from(modelRuns).orderBy(asc(modelRuns.cvRmseMean));
      if (existing.length === 0) {
        const trainedAt = new Date(metadata.trainedAt);
        for (const m of metadata.models) {
          await db
            .insert(modelRuns)
            .values({
              modelKey: m.key,
              modelName: m.name,
              mae: m.mae,
              mse: m.mse,
              rmse: m.rmse,
              r2Score: m.r2Score,
              cvRmseMean: m.cvRmseMean,
              cvRmseStd: m.cvRmseStd,
              cvR2Mean: m.cvR2Mean,
              isSelected: m.isSelected,
              bestParamsJson: m.bestParams,
              trainedAt,
            })
            .onConflictDoNothing({ target: modelRuns.modelKey });
        }
        dbRunsCount = metadata.models.length;
      } else {
        dbRunsCount = existing.length;
      }
    } catch {
      dbRunsCount = 0;
    }

    return NextResponse.json({
      ...metadata,
      dbRunsCount,
      parity,
    });
  } catch (err) {
    console.error("GET /api/models error:", err);
    return NextResponse.json(
      { error: "Failed to load model evaluation metadata." },
      { status: 500 }
    );
  }
}
