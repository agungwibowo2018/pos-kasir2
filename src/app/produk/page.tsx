import { Suspense } from "react";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import { Frame } from "@/components/frame";
import { Icon } from "@/components/icon";
import { ProductTable } from "@/components/product-table";

export const dynamic = "force-dynamic";

export const metadata = { title: "Manajemen Produk" };

export default async function ProdukPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;

  const [rows, cats] = await Promise.all([
    db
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
      .leftJoin(categories, eq(categories.id, products.categoryId))
      .where(eq(products.active, true))
      .orderBy(asc(products.name)),
    db.select().from(categories).orderBy(asc(categories.name)),
  ]);

  return (
    <Frame>
      <div className="space-y-5 p-4 md:p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="text-headline-lg text-on-surface">Manajemen Produk</h1>
            <p className="text-body-md text-on-surface-variant">
              Kelola daftar produk, harga, kategori, dan pemantauan stok barang secara real-time.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="produk-import"
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-outline-variant bg-surface px-4 py-2 text-label-lg text-on-surface transition hover:bg-surface-container-high"
            >
              <Icon name="file_upload" className="text-[18px]" />
              Impor CSV
            </label>
            <a
              href="/api/products?format=csv"
              className="flex items-center gap-2 rounded-lg border border-outline-variant bg-surface px-4 py-2 text-label-lg text-on-surface transition hover:bg-surface-container-high"
            >
              <Icon name="download" className="text-[18px]" />
              Ekspor CSV
            </a>
            <a
              href="/produk?new=1"
              className="flex items-center gap-2 rounded-lg bg-primary-container px-4 py-2 text-label-lg text-on-primary-container shadow-sm transition hover:opacity-90"
            >
              <Icon name="add" className="text-[18px]" />
              Tambah Produk Baru
            </a>
          </div>
        </div>

        <Suspense fallback={null}>
          <ProductTable
            products={rows}
            categories={cats.map((c) => ({ id: c.id, name: c.name, slug: c.slug }))}
            initialQuery={q ?? ""}
          />
        </Suspense>
      </div>
    </Frame>
  );
}
