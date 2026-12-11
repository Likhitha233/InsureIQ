import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { predictions } from "@/db/schema";

export const dynamic = "force-dynamic";

function escapeCsv(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET() {
  try {
    const rows = await db
      .select()
      .from(predictions)
      .orderBy(desc(predictions.createdAt), desc(predictions.id));

    const header = [
      "Reference Code",
      "Profile Label",
      "Date (UTC)",
      "Age",
      "Gender",
      "BMI",
      "Children",
      "Smoker",
      "US Region",
      "Estimated Annual Charge (USD)",
      "Monthly Equivalent (USD)",
      "Cost Tier",
      "Prediction Model",
    ];

    const lines = [header.map(escapeCsv).join(",")];
    for (const r of rows) {
      lines.push(
        [
          r.referenceCode,
          r.customerLabel ?? "",
          r.createdAt.toISOString(),
          r.age,
          r.sex,
          r.bmi.toFixed(2),
          r.children,
          r.smoker,
          r.region,
          r.annualPremium.toFixed(2),
          r.monthlyPremium.toFixed(2),
          r.riskTier,
          r.modelName,
        ]
          .map(escapeCsv)
          .join(",")
      );
    }

    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="InsureIQ-Prediction-History.csv"',
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("GET /api/predictions/export error:", err);
    return NextResponse.json({ error: "Failed to export CSV." }, { status: 500 });
  }
}
