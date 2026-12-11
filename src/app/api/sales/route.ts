import { NextRequest, NextResponse } from "next/server";
import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { products, saleItems, sales, stockMovements } from "@/db/schema";

export const dynamic = "force-dynamic";

class Err extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

type Body = {
  items?: { productId: number; qty: number }[];
  paid?: number;
  paymentMethod?: string;
  cashier?: string;
};

const METHODS = ["tunai", "qris", "transfer"];

/** Checkout: nota + rincian + pengurangan stok + mutasi stok, dalam satu transaksi. */
export async function POST(req: NextRequest) {
  try {
    const b = (await req.json().catch(() => ({}))) as Body;
    const raw = Array.isArray(b.items) ? b.items : [];
    if (raw.length === 0) throw new Err(400, "Keranjang masih kosong");

    const items = raw
      .map((i) => ({ productId: Number(i.productId), qty: Math.round(Number(i.qty)) }))
      .filter((i) => Number.isFinite(i.productId) && i.productId > 0 && i.qty > 0);

    if (items.length === 0) throw new Err(400, "Item tidak valid");
    if (items.some((i) => i.qty > 999)) throw new Err(400, "Jumlah item terlalu besar");

    const method = METHODS.includes(String(b.paymentMethod)) ? String(b.paymentMethod) : "tunai";
    const cashier = String(b.cashier ?? "Siti Rahma").trim() || "Siti Rahma";

    const result = await db.transaction(async (tx) => {
      const ids = [...new Set(items.map((i) => i.productId))];
      const rows = await tx.select().from(products).where(inArray(products.id, ids));
      const byId = new Map(rows.map((r) => [r.id, r]));

      const lines = items.map((i) => {
        const p = byId.get(i.productId);
        if (!p) throw new Err(404, "Salah satu produk sudah tidak ada");
        if (!p.active) throw new Err(400, `${p.name} sudah tidak dijual`);
        if (p.stock < i.qty)
          throw new Err(409, `Stok ${p.name} kurang — tersisa ${p.stock} ${p.unit}`);
        return {
          productId: p.id,
          productName: p.name,
          price: p.sellingPrice,
          cost: p.purchasePrice,
          qty: i.qty,
        };
      });

      const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
      const itemCount = lines.reduce((s, l) => s + l.qty, 0);
      const paid = b.paid !== undefined ? Math.round(Number(b.paid)) : total;
      if (!Number.isFinite(paid) || paid < total)
        throw new Err(400, "Uang bayar kurang dari total belanja");

      const [{ maxId }] = await tx
        .select({ maxId: sql<number>`coalesce(max(${sales.id}), 0)` })
        .from(sales);
      const now = new Date();
      const yy = String(now.getFullYear()).slice(2);
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const invoiceNo = `JYA-${yy}${mm}-${Number(maxId) + 6001}`;

      const [sale] = await tx
        .insert(sales)
        .values({
          invoiceNo,
          itemCount,
          total,
          paid,
          change: paid - total,
          paymentMethod: method,
          cashier,
        })
        .returning();

      await tx.insert(saleItems).values(
        lines.map((l) => ({
          saleId: sale.id,
          productId: l.productId,
          productName: l.productName,
          price: l.price,
          cost: l.cost,
          qty: l.qty,
        }))
      );

      for (const l of lines) {
        await tx
          .update(products)
          .set({ stock: sql`${products.stock} - ${l.qty}` })
          .where(eq(products.id, l.productId));
        await tx.insert(stockMovements).values({
          productId: l.productId,
          type: "sale",
          qty: -l.qty,
          note: `Penjualan ${invoiceNo}`,
          actor: cashier,
        });
      }

      return { sale, lines, total, paid };
    });

    return NextResponse.json(
      { ok: true, sale: result.sale, lines: result.lines },
      { status: 201 }
    );
  } catch (e) {
    if (e instanceof Err)
      return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("POST /api/sales", e);
    return NextResponse.json({ error: "Transaksi gagal diproses" }, { status: 500 });
  }
}
