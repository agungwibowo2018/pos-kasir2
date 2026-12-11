import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { products, stockMovements } from "@/db/schema";

export const dynamic = "force-dynamic";

/** Mutasi stok manual: masuk (restock), keluar (rusak/hilang), atau penyesuaian. */
export async function POST(req: NextRequest) {
  try {
    const b = await req.json().catch(() => ({}));
    const productId = Number(b.productId);
    const type = String(b.type ?? "");
    const qty = Math.round(Number(b.qty));
    const note = String(b.note ?? "").trim();
    const actor = String(b.actor ?? "Siti Rahma").trim() || "Siti Rahma";

    if (!Number.isFinite(productId) || productId <= 0)
      return NextResponse.json({ error: "Pilih produk terlebih dahulu" }, { status: 400 });
    if (!["in", "out", "adjust"].includes(type))
      return NextResponse.json({ error: "Jenis mutasi tidak dikenal" }, { status: 400 });
    if (!Number.isFinite(qty) || qty < 0)
      return NextResponse.json({ error: "Jumlah tidak valid" }, { status: 400 });

    const [existing] = await db.select().from(products).where(eq(products.id, productId));
    if (!existing) return NextResponse.json({ error: "Produk tidak ditemukan" }, { status: 404 });

    let delta = 0;
    if (type === "in") delta = qty;
    else if (type === "out") {
      if (existing.stock < qty)
        return NextResponse.json(
          { error: `Stok ${existing.name} kurang — tersisa ${existing.stock}` },
          { status: 409 }
        );
      delta = -qty;
    } else {
      delta = qty - existing.stock;
    }

    if (delta === 0 && type !== "adjust")
      return NextResponse.json({ error: "Jumlah tidak boleh 0" }, { status: 400 });

    const [row] = await db
      .update(products)
      .set({ stock: sql`greatest(${products.stock} + ${delta}, 0)` })
      .where(eq(products.id, productId))
      .returning();

    await db.insert(stockMovements).values({
      productId,
      type,
      qty: delta,
      note:
        note ||
        (type === "in"
          ? "Penerimaan barang"
          : type === "out"
            ? "Pengeluaran barang"
            : "Penyesuaian stok"),
      actor,
    });

    return NextResponse.json({ product: row, delta });
  } catch (e) {
    console.error("POST /api/stock", e);
    return NextResponse.json({ error: "Gagal memperbarui stok" }, { status: 500 });
  }
}
