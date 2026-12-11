import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, products, stockMovements } from "@/db/schema";
import { Frame } from "@/components/frame";
import { Icon } from "@/components/icon";
import { StockForm } from "@/components/stock-form";
import {
  rupiah,
  stockStatus,
  STATUS_CLASS,
  STATUS_LABEL,
  waktu,
} from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata = { title: "Inventaris" };

const MOVE: Record<string, { icon: string; label: string; cls: string }> = {
  in: { icon: "add_circle", label: "Masuk", cls: "text-primary bg-secondary-container" },
  out: { icon: "remove_circle", label: "Keluar", cls: "text-error bg-error-container" },
  sale: { icon: "shopping_cart", label: "Terjual", cls: "text-on-surface bg-surface-container-high" },
  adjust: { icon: "rule", label: "Opname", cls: "text-on-surface-variant bg-surface-container-high" },
};

export default async function InventarisPage() {
  const rows = await db
    .select({
      id: products.id,
      sku: products.sku,
      name: products.name,
      stock: products.stock,
      minStock: products.minStock,
      unit: products.unit,
      purchasePrice: products.purchasePrice,
      sellingPrice: products.sellingPrice,
      categoryName: categories.name,
    })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(eq(products.active, true))
    .orderBy(asc(products.name));

  const agg = (
    await db.execute(sql`
      SELECT COALESCE(sum(stock * purchase_price), 0)::int AS value,
             count(*)::int AS total,
             count(*) FILTER (WHERE stock <= 0)::int AS empty,
             count(*) FILTER (WHERE stock > 0 AND stock <= min_stock)::int AS low
      FROM products WHERE active = true`)
  ).rows[0] as { value: number; total: number; empty: number; low: number };

  const movements = await db
    .select({
      id: stockMovements.id,
      type: stockMovements.type,
      qty: stockMovements.qty,
      note: stockMovements.note,
      actor: stockMovements.actor,
      createdAt: stockMovements.createdAt,
      productName: products.name,
      unit: products.unit,
    })
    .from(stockMovements)
    .leftJoin(products, eq(products.id, stockMovements.productId))
    .orderBy(desc(stockMovements.createdAt))
    .limit(9);

  const cards = [
    { label: "Nilai persediaan", value: rupiah(agg.value), sub: "harga beli × stok", icon: "savings" },
    { label: "Produk terpantau", value: String(agg.total), sub: "barang aktif di katalog", icon: "inventory_2" },
    { label: "Stok menipis", value: String(agg.low), sub: "di bawah batas minimum", icon: "warning" },
    { label: "Stok habis", value: String(agg.empty), sub: "perlu restock segera", icon: "remove_shopping_cart" },
  ];

  return (
    <Frame>
      <div className="space-y-5 p-4 md:p-6">
        <div>
          <h1 className="text-headline-lg text-on-surface">Inventaris &amp; Kartu Stok</h1>
          <p className="text-body-md text-on-surface-variant">
            Pantau persediaan tiap barang dan catat setiap barang masuk, keluar, maupun hasil opname.
          </p>
        </div>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((c) => (
            <div
              key={c.label}
              className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-label-md text-on-surface-variant">{c.label}</p>
                  <p className="mt-1 font-mono text-headline-lg num text-on-surface">{c.value}</p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-container-high text-on-surface-variant">
                  <Icon name={c.icon} className="text-[20px]" />
                </span>
              </div>
              <p className="mt-3 border-t border-dashed border-outline-variant pt-2 text-body-sm text-on-surface-variant">
                {c.sub}
              </p>
            </div>
          ))}
        </section>

        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* tabel stok */}
          <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm lg:col-span-2">
            <div className="flex items-center justify-between border-b border-outline-variant px-5 py-4">
              <h2 className="text-headline-md text-on-surface">Posisi stok</h2>
              <span className="text-body-sm text-on-surface-variant">
                {rows.length} barang aktif
              </span>
            </div>
            <div className="max-h-[560px] overflow-auto">
              <table className="w-full border-collapse text-left">
                <thead className="sticky top-0 z-10">
                  <tr className="border-b border-outline-variant bg-surface-container-low text-label-md text-on-surface-variant">
                    <th className="px-4 py-3">Produk</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3 text-center">Stok</th>
                    <th className="px-4 py-3 text-center">Min.</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-right">Nilai stok</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant text-body-md">
                  {rows.map((p) => {
                    const st = stockStatus(p.stock, p.minStock);
                    return (
                      <tr key={p.id} className="transition-colors hover:bg-surface-container-low">
                        <td className="px-4 py-3">
                          <p className="text-on-surface">{p.name}</p>
                          <p className="font-mono text-label-sm text-on-surface-variant">{p.sku}</p>
                        </td>
                        <td className="px-4 py-3 text-body-sm text-on-surface-variant">
                          {p.categoryName ?? "—"}
                        </td>
                        <td
                          className={`px-4 py-3 text-center font-mono num font-semibold ${
                            st === "aman" ? "text-on-surface" : "text-error"
                          }`}
                        >
                          {p.stock}
                        </td>
                        <td className="px-4 py-3 text-center font-mono num text-on-surface-variant">
                          {p.minStock}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`inline-flex rounded px-2 py-0.5 text-label-sm ${STATUS_CLASS[st]}`}
                          >
                            {STATUS_LABEL[st]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono num text-on-surface">
                          {rupiah(p.stock * p.purchasePrice)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* form + mutasi */}
          <div className="space-y-4">
            <StockForm
              options={rows.map((r) => ({ id: r.id, name: r.name, unit: r.unit, stock: r.stock }))}
            />

            <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
              <div className="border-b border-outline-variant px-5 py-4">
                <h2 className="text-headline-md text-on-surface">Mutasi terakhir</h2>
              </div>
              <ul className="max-h-[320px] divide-y divide-outline-variant overflow-y-auto">
                {movements.map((m) => {
                  const meta = MOVE[m.type] ?? MOVE.adjust;
                  return (
                    <li key={m.id} className="flex items-start gap-3 px-5 py-3">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${meta.cls}`}
                      >
                        <Icon name={meta.icon} className="text-[16px]" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-body-md text-on-surface">
                          {m.productName ?? "Produk terhapus"}
                        </p>
                        <p className="text-label-sm text-on-surface-variant">
                          {m.note} · {m.actor}
                        </p>
                        <p className="text-label-sm text-outline">{waktu(m.createdAt)}</p>
                      </div>
                      <span
                        className={`font-mono num text-body-md font-semibold ${
                          m.qty >= 0 ? "text-primary" : "text-error"
                        }`}
                      >
                        {m.qty >= 0 ? "+" : ""}
                        {m.qty}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>
      </div>
    </Frame>
  );
}
