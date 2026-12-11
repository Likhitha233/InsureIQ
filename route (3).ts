import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { predictions } from "@/db/schema";
import { generatePredictionPdf } from "@/lib/pdf-report";
import { toPredictionDTO } from "@/lib/prediction-mapper";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await context.params;
    if (!/^\d+$/.test(rawId)) {
      return NextResponse.json({ error: "Invalid prediction ID." }, { status: 400 });
    }
    const id = Number(rawId);
    const [row] = await db.select().from(predictions).where(eq(predictions.id, id)).limit(1);
    if (!row) {
      return NextResponse.json({ error: "Prediction not found." }, { status: 404 });
    }

    const dto = toPredictionDTO(row);
    const pdfBytes = await generatePredictionPdf(dto);
    const safeFilename = `InsureIQ-Report-${dto.referenceCode.replace(/[^A-Za-z0-9_-]/g, "")}.pdf`;

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFilename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("GET /api/predictions/[id]/report error:", err);
    return NextResponse.json(
      { error: "Failed to generate PDF prediction report." },
      { status: 500 }
    );
  }
}
