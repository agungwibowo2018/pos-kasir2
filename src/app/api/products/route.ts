import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, products } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const q = sp.get("q")?.trim();
    const cat = sp.get("category");

    const conds = [eq(products.active, true)];
    if (q) {
      conds.push(
        or(
          ilike(products.name, `%${q}%`),
          ilike(products.sku, `%${q}%`),
          ilike(products.barcode, `%${q}%`)
        )!
      );
    }
    if (cat && cat !== "semua") conds.push(eq(categories.slug, cat));

    const rows = await db
      .select({
        id: products.id,
        sku: products.sku,
        barcode: products.barcode,
        name: products.name,
        purchasePrice: products.purchasePrice,
        sellingPrice: products.sellingPrice,
        stock: products.stock,
        minStock: products.minStock,
        unit: products.unit,
        imageUrl: products.imageUrl,
        categoryName: categories.name,
        categorySlug: categories.slug,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(and(...conds))
      .orderBy(asc(products.name));

    if (sp.get("format") === "csv") {
      const esc = (v: unknown) => {
        const s = String(v ?? "");
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const header = [
        "SKU",
        "Barcode",
        "Nama Produk",
        "Kategori",
        "Harga Beli",
        "Harga Jual",
        "Stok",
        "Satuan",
        "Stok Minimum",
      ];
      const body = rows.map((r) =>
        [
          r.sku,
          r.barcode ?? "",
          r.name,
          r.categoryName ?? "",
          r.purchasePrice,
          r.sellingPrice,
          r.stock,
          r.unit,
          r.minStock,
        ]
          .map(esc)
          .join(",")
      );
      return new NextResponse([header.join(","), ...body].join("\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="produk-toko-jaya-abadi.csv"',
        },
      });
    }

    return NextResponse.json({ products: rows });
  } catch (e) {
    console.error("GET /api/products", e);
    return NextResponse.json({ error: "Gagal memuat produk" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const b = await req.json().catch(() => ({}));
    const name = String(b.name ?? "").trim();
    const sellingPrice = Number(b.sellingPrice);
    const purchasePrice = Number(b.purchasePrice ?? 0);

    if (!name) return NextResponse.json({ error: "Nama produk wajib diisi" }, { status: 400 });
    if (!Number.isFinite(sellingPrice) || sellingPrice <= 0)
      return NextResponse.json({ error: "Harga jual harus lebih dari 0" }, { status: 400 });
    if (!Number.isFinite(purchasePrice) || purchasePrice < 0)
      return NextResponse.json({ error: "Harga beli tidak valid" }, { status: 400 });

    const sku = String(b.sku ?? "").trim() || `PRD-${Date.now().toString().slice(-6)}`;

    const [row] = await db
      .insert(products)
      .values({
        sku,
        barcode: b.barcode ? String(b.barcode).trim() : null,
        name,
        categoryId: b.categoryId ? Number(b.categoryId) : null,
        purchasePrice: Math.round(purchasePrice),
        sellingPrice: Math.round(sellingPrice),
        stock: Math.max(0, Math.round(Number(b.stock ?? 0))),
        minStock: Math.max(0, Math.round(Number(b.minStock ?? 10))),
        unit: String(b.unit ?? "pcs").trim() || "pcs",
        imageUrl: b.imageUrl ? String(b.imageUrl).trim() : null,
      })
      .returning();

    return NextResponse.json({ product: row }, { status: 201 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "";
    if (msg.includes("unique") || msg.includes("duplicate"))
      return NextResponse.json({ error: "SKU sudah dipakai produk lain" }, { status: 409 });
    console.error("POST /api/products", e);
    return NextResponse.json({ error: "Gagal menyimpan produk" }, { status: 500 });
  }
}
