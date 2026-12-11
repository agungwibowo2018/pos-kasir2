import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const rows = await db.select().from(settings);
    const map: Record<string, string> = {};
    for (const r of rows) map[r.key] = r.value ?? "";
    return NextResponse.json({ settings: map });
  } catch (e) {
    console.error("GET /api/settings", e);
    return NextResponse.json({ error: "Gagal memuat pengaturan" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const entries = Object.entries(b).filter(([k]) => /^[a-z0-9_]+$/.test(k));
    if (entries.length === 0)
      return NextResponse.json({ error: "Tidak ada perubahan" }, { status: 400 });

    for (const [key, value] of entries) {
      await db
        .insert(settings)
        .values({ key, value: String(value ?? ""), updatedAt: new Date() })
        .onConflictDoUpdate({
          target: settings.key,
          set: { value: String(value ?? ""), updatedAt: new Date() },
        });
    }
    return NextResponse.json({ ok: true, updated: entries.map(([k]) => k) });
  } catch (e) {
    console.error("PATCH /api/settings", e);
    return NextResponse.json({ error: "Gagal menyimpan pengaturan" }, { status: 500 });
  }
}


