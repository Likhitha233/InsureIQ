import { NextRequest, NextResponse } from "next/server";
import { and, asc, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { predictions } from "@/db/schema";
import { runPrediction } from "@/lib/ml/engine";
import { generateReferenceCode, toPredictionDTO } from "@/lib/prediction-mapper";
import { predictInputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const smokerParam = searchParams.get("smoker")?.trim().toLowerCase();
    const regionParam = searchParams.get("region")?.trim().toLowerCase();
    const queryParam = searchParams.get("q")?.trim();
    const sortParam = searchParams.get("sort")?.trim().toLowerCase() ?? "newest";

    const conditions: SQL[] = [];
    if (smokerParam === "yes" || smokerParam === "no") {
      conditions.push(eq(predictions.smoker, smokerParam));
    }
    if (
      regionParam === "southwest" ||
      regionParam === "southeast" ||
      regionParam === "northwest" ||
      regionParam === "northeast"
    ) {
      conditions.push(eq(predictions.region, regionParam));
    }
    if (queryParam && queryParam.length > 0) {
      const pattern = `%${queryParam}%`;
      const searchCond = or(
        ilike(predictions.referenceCode, pattern),
        ilike(predictions.customerLabel, pattern),
        ilike(predictions.region, pattern),
        ilike(predictions.modelName, pattern)
      );
      if (searchCond) conditions.push(searchCond);
    }

    let orderByClause = desc(predictions.createdAt);
    switch (sortParam) {
      case "oldest":
        orderByClause = asc(predictions.createdAt);
        break;
      case "highest":
        orderByClause = desc(predictions.annualPremium);
        break;
      case "lowest":
        orderByClause = asc(predictions.annualPremium);
        break;
      default:
        orderByClause = desc(predictions.createdAt);
        break;
    }

    const rows =
      conditions.length > 0
        ? await db
            .select()
            .from(predictions)
            .where(and(...conditions))
            .orderBy(orderByClause, desc(predictions.id))
        : await db
            .select()
            .from(predictions)
            .orderBy(orderByClause, desc(predictions.id));

    const items = rows.map(toPredictionDTO);
    const count = items.length;
    const sum = items.reduce((acc, r) => acc + r.annualPremium, 0);
    const summary = {
      count,
      averageAnnual: count > 0 ? Math.round((sum / count) * 100) / 100 : 0,
      minAnnual: count > 0 ? Math.min(...items.map((r) => r.annualPremium)) : 0,
      maxAnnual: count > 0 ? Math.max(...items.map((r) => r.annualPremium)) : 0,
    };

    return NextResponse.json({ predictions: items, summary });
  } catch (err) {
    console.error("GET /api/predictions error:", err);
    return NextResponse.json(
      { error: "Unable to fetch prediction history." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const parsed = predictInputSchema.safeParse(body);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }
      return NextResponse.json(
        {
          error: "Please correct the highlighted form fields.",
          fieldErrors,
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const result = runPrediction(input);
    const referenceCode = generateReferenceCode();

    const [created] = await db
      .insert(predictions)
      .values({
        referenceCode,
        customerLabel: input.customerLabel ?? null,
        age: input.age,
        sex: input.sex,
        bmi: Math.round(input.bmi * 100) / 100,
        children: input.children,
        smoker: input.smoker,
        region: input.region,
        annualPremium: result.annualPremium,
        monthlyPremium: result.monthlyPremium,
        modelName: result.modelName,
        modelVersion: result.modelVersion,
        riskTier: result.riskTier,
        baseValue: result.baseValue,
        explanationJson: result.explanation,
      })
      .returning();

    return NextResponse.json(
      {
        prediction: toPredictionDTO(created),
        outOfTrainingRangeNotes: result.outOfTrainingRangeNotes,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/predictions error:", err);
    return NextResponse.json(
      { error: "Failed to compute and save premium prediction." },
      { status: 500 }
    );
  }
}
