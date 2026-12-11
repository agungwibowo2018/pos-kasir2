import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { products, stockMovements } from "@/db/schema";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    const id = Number((await params).id);
    if (!Number.isFinite(id))
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 });

    const [existing] = await db.select().from(products).where(eq(products.id, id));
    if (!existing) return NextResponse.json({ error: "Produk tidak ditemukan" }, { status: 404 });

    const b = await req.json().catch(() => ({}));
    const patch: Partial<typeof products.$inferInsert> = {};

    if (b.name !== undefined) {
      const name = String(b.name).trim();
      if (!name) return NextResponse.json({ error: "Nama produk wajib diisi" }, { status: 400 });
      patch.name = name;
    }
    if (b.sku !== undefined) patch.sku = String(b.sku).trim() || existing.sku;
    if (b.barcode !== undefined) patch.barcode = String(b.barcode).trim() || null;
    if (b.categoryId !== undefined) patch.categoryId = b.categoryId ? Number(b.categoryId) : null;
    if (b.purchasePrice !== undefined) patch.purchasePrice = Math.round(Number(b.purchasePrice));
    if (b.sellingPrice !== undefined) {
      const p = Number(b.sellingPrice);
      if (!Number.isFinite(p) || p <= 0)
        return NextResponse.json({ error: "Harga jual harus lebih dari 0" }, { status: 400 });
      patch.sellingPrice = Math.round(p);
    }
    if (b.minStock !== undefined) patch.minStock = Math.max(0, Math.round(Number(b.minStock)));
    if (b.unit !== undefined) patch.unit = String(b.unit).trim() || "pcs";
    if (b.imageUrl !== undefined) patch.imageUrl = b.imageUrl ? String(b.imageUrl) : null;
    if (b.active !== undefined) patch.active = Boolean(b.active);

    let stockDelta: number | null = null;
    if (b.stock !== undefined) {
      const next = Math.max(0, Math.round(Number(b.stock)));
      patch.stock = next;
      if (next !== existing.stock) stockDelta = next - existing.stock;
    }

    const [row] = await db.update(products).set(patch).where(eq(products.id, id)).returning();

    if (stockDelta !== null && stockDelta !== 0) {
      await db.insert(stockMovements).values({
        productId: id,
        type: "adjust",
        qty: stockDelta,
        note: "Penyesuaian dari ubah produk",
        actor: "Siti Rahma",
      });
    }

    return NextResponse.json({ product: row });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "";
    if (msg.includes("unique") || msg.includes("duplicate"))
      return NextResponse.json({ error: "SKU sudah dipakai produk lain" }, { status: 409 });
    console.error("PATCH /api/products/[id]", e);
    return NextResponse.json({ error: "Gagal memperbarui produk" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  try {
    const id = Number((await params).id);
    if (!Number.isFinite(id))
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 });

    const [existing] = await db.select().from(products).where(eq(products.id, id));
    if (!existing) return NextResponse.json({ error: "Produk tidak ditemukan" }, { status: 404 });

    // Soft delete agar riwayat nota lama tetap utuh.
    const [row] = await db
      .update(products)
      .set({ active: false, stock: sql`0` })
      .where(eq(products.id, id))
      .returning();

    return NextResponse.json({ product: row, deleted: true });
  } catch (e) {
    console.error("DELETE /api/products/[id]", e);
    return NextResponse.json({ error: "Gagal menghapus produk" }, { status: 500 });
  }
}
