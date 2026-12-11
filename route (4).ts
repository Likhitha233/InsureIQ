import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { predictions } from "@/db/schema";
import { toPredictionDTO } from "@/lib/prediction-mapper";
import { updateLabelSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

function parseId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n <= 0) return null;
  return n;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await context.params;
    const id = parseId(rawId);
    if (!id) {
      return NextResponse.json({ error: "Invalid prediction ID." }, { status: 400 });
    }

    const [row] = await db.select().from(predictions).where(eq(predictions.id, id)).limit(1);
    if (!row) {
      return NextResponse.json({ error: "Prediction not found." }, { status: 404 });
    }

    return NextResponse.json({ prediction: toPredictionDTO(row) });
  } catch (err) {
    console.error("GET /api/predictions/[id] error:", err);
    return NextResponse.json({ error: "Failed to load prediction." }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await context.params;
    const id = parseId(rawId);
    if (!id) {
      return NextResponse.json({ error: "Invalid prediction ID." }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    const parsed = updateLabelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid label." },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(predictions)
      .set({ customerLabel: parsed.data.customerLabel })
      .where(eq(predictions.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Prediction not found." }, { status: 404 });
    }

    return NextResponse.json({ prediction: toPredictionDTO(updated) });
  } catch (err) {
    console.error("PATCH /api/predictions/[id] error:", err);
    return NextResponse.json({ error: "Failed to update prediction." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await context.params;
    const id = parseId(rawId);
    if (!id) {
      return NextResponse.json({ error: "Invalid prediction ID." }, { status: 400 });
    }

    const [deleted] = await db
      .delete(predictions)
      .where(eq(predictions.id, id))
      .returning({ id: predictions.id });

    if (!deleted) {
      return NextResponse.json({ error: "Prediction not found." }, { status: 404 });
    }

    return NextResponse.json({ deletedId: deleted.id });
  } catch (err) {
    console.error("DELETE /api/predictions/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete prediction." }, { status: 500 });
  }
}
