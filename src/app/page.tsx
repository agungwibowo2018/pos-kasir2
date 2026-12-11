import Link from "next/link";
import { count, desc, sql, sum } from "drizzle-orm";
import { db } from "@/db";
import { categories, products, sales } from "@/db/schema";
import { Frame } from "@/components/frame";
import { Icon } from "@/components/icon";
import {
  rupiah,
  rupiahSingkat,
  stockStatus,
  STATUS_CLASS,
  STATUS_LABEL,
  tanggalPanjang,
  jam,
} from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [today] = await db
    .select({ revenue: sum(sales.total), notes: count() })
    .from(sales)
    .where(sql`date_trunc('day', ${sales.createdAt}) = date_trunc('day', now())`);

  const [yesterday] = await db
    .select({ revenue: sum(sales.total) })
    .from(sales)
    .where(sql`date_trunc('day', ${sales.createdAt}) = date_trunc('day', now() - interval '1 day')`);

  const [stockAgg] = await db
    .select({ n: count() })
    .from(products)
    .where(sql`${products.active} = true`);

  const lowStock = await db
    .select({
      id: products.id,
      name: products.name,
      stock: products.stock,
      minStock: products.minStock,
      unit: products.unit,
      categoryName: categories.name,
    })
    .from(products)
    .leftJoin(categories, sql`${categories.id} = ${products.categoryId}`)
    .where(sql`${products.active} = true AND ${products.stock} <= ${products.minStock}`)
    .orderBy(sql`${products.stock} asc`)
    .limit(6);

  const recent = await db
    .select()
    .from(sales)
    .orderBy(desc(sales.createdAt))
    .limit(6);

  const daily = (
    await db.execute(sql`
      SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
             sum(total)::int AS revenue,
             count(*)::int AS notes
      FROM sales
      WHERE created_at >= date_trunc('day', now()) - interval '13 days'
      GROUP BY 1
      ORDER BY 1`)
  ).rows as { day: string; revenue: number; notes: number }[];

  const inventoryValue = await db.execute(sql`
    SELECT COALESCE(sum(p.stock * p.purchase_price), 0)::int AS value,
           COALESCE(sum(p.stock * p.selling_price), 0)::int AS retail
    FROM products p WHERE p.active = true`);

  const byCategory = (
    await db.execute(sql`
      SELECT COALESCE(c.name, 'Tanpa kategori') AS name,
             count(p.id)::int AS products,
             sum(p.stock * p.purchase_price)::int AS value
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE p.active = true
      GROUP BY 1 ORDER BY value DESC`)
  ).rows as { name: string; products: number; value: number }[];

  const revenueToday = Number(today?.revenue ?? 0);
  const revenueYesterday = Number(yesterday?.revenue ?? 0);
  const delta =
    revenueYesterday > 0
      ? Math.round(((revenueToday - revenueYesterday) / revenueYesterday) * 100)
      : null;
  const value = Number((inventoryValue.rows[0] as { value: number })?.value ?? 0);
  const maxDaily = Math.max(...daily.map((d) => d.revenue), 1);
  const hour = new Date().getHours();
  const salam = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 18 ? "Selamat sore" : "Selamat malam";

  const stats = [
    {
      label: "Penjualan hari ini",
      value: rupiah(revenueToday),
      sub:
        delta === null
          ? "Belum ada pembanding"
          : `${delta >= 0 ? "▲" : "▼"} ${Math.abs(delta)}% vs kemarin (${rupiahSingkat(revenueYesterday)})`,
      icon: "trending_up",
      tone: "text-primary bg-secondary-container text-on-secondary-container",
    },
    {
      label: "Transaksi hari ini",
      value: String(today?.notes ?? 0),
      sub: "nota tercetak sejak pukul 00.00",
      icon: "receipt_long",
      tone: "bg-surface-container-high text-on-surface",
    },
    {
      label: "Produk aktif",
      value: String(stockAgg?.n ?? 0),
      sub: `${byCategory.length} kategori terdaftar`,
      icon: "inventory_2",
      tone: "bg-surface-container-high text-on-surface",
    },
    {
      label: "Stok menipis",
      value: String(lowStock.length),
      sub: "perlu segera dipesan ulang",
      icon: "warning",
      tone: lowStock.length ? "bg-error-container text-on-error-container" : "bg-surface-container-high text-on-surface",
    },
  ];

  return (
    <Frame>
      <div className="space-y-5 p-4 md:p-6">
        {/* ---- hero ---- */}
        <section className="relative overflow-hidden rounded-xl border border-outline-variant">
          <img
            src="/images/toko.jpg"
            alt="Interior Toko Jaya Abadi"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-primary via-primary/95 to-primary/45" />
          <div className="relative flex flex-col gap-5 p-6 md:flex-row md:items-end md:justify-between md:p-8">
            <div className="max-w-xl">
              <p className="text-label-md uppercase tracking-[0.2em] text-on-primary-container/80">
                {tanggalPanjang(new Date())} · {jam(new Date())} WIB
              </p>
              <h1 className="mt-2 text-headline-xl text-white">
                {salam}, Siti Rahma.
              </h1>
              <p className="mt-2 max-w-md text-body-lg text-on-primary-container/90">
                Nilai inventaris Toko Jaya Abadi hari ini{" "}
                <span className="font-semibold text-white">{rupiah(value)}</span>.{" "}
                {lowStock.length > 0
                  ? `${lowStock.length} barang perlu restock sebelum akhir pekan.`
                  : "Semua stok berada di atas batas minimum."}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link
                  href="/kasir"
                  className="flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-label-lg text-primary shadow-sm transition hover:bg-secondary-container"
                >
                  <Icon name="point_of_sale" className="text-[18px]" />
                  Mulai Transaksi
                </Link>
                <Link
                  href="/produk?new=1"
                  className="flex items-center gap-2 rounded-lg border border-white/50 px-4 py-2.5 text-label-lg text-white transition hover:bg-white/10"
                >
                  <Icon name="add" className="text-[18px]" />
                  Tambah Produk
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 md:w-64">
              <div className="rounded-lg border border-white/30 bg-primary-container/90 p-3 backdrop-blur-sm">
                <p className="text-label-sm text-on-primary-container">Rata-rata / nota</p>
                <p className="mt-1 font-mono text-headline-sm num text-white">
                  {rupiahSingkat(
                    (today?.notes ?? 0) > 0 ? revenueToday / Number(today!.notes) : 0
                  )}
                </p>
              </div>
              <div className="rounded-lg border border-white/30 bg-primary-container/90 p-3 backdrop-blur-sm">
                <p className="text-label-sm text-on-primary-container">Nota kemarin</p>
                <p className="mt-1 font-mono text-headline-sm num text-white">
                  {rupiahSingkat(revenueYesterday)}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ---- statistik ---- */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-label-md text-on-surface-variant">{s.label}</p>
                  <p className="mt-1 font-mono text-headline-lg num text-on-surface">{s.value}</p>
                </div>
                <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${s.tone}`}>
                  <Icon name={s.icon} className="text-[20px]" />
                </span>
              </div>
              <p className="mt-3 border-t border-dashed border-outline-variant pt-2 text-body-sm text-on-surface-variant">
                {s.sub}
              </p>
            </div>
          ))}
        </section>

        {/* ---- grafik + stok ---- */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm lg:col-span-2">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-headline-md text-on-surface">Penjualan 14 hari terakhir</h2>
                <p className="text-body-sm text-on-surface-variant">
                  Total {rupiah(daily.reduce((s, d) => s + d.revenue, 0))} dari{" "}
                  {daily.reduce((s, d) => s + d.notes, 0)} nota
                </p>
              </div>
              <Link
                href="/laporan"
                className="flex items-center gap-1 rounded-lg border border-outline-variant px-3 py-1.5 text-label-md text-on-surface hover:bg-surface-container-high"
              >
                Laporan lengkap
                <Icon name="arrow_forward" className="text-[16px]" />
              </Link>
            </div>

            <div className="mt-5 flex h-48 items-end gap-1.5">
              {daily.map((d) => (
                <div
                  key={d.day}
                  title={`${d.day} — ${rupiah(d.revenue)} · ${d.notes} nota`}
                  style={{ height: `${Math.max(5, (d.revenue / maxDaily) * 100)}%` }}
                  className="flex-1 rounded-t bg-primary-container transition hover:bg-primary"
                />
              ))}
            </div>
            <div className="mt-2 flex gap-1.5">
              {daily.map((d, i) => (
                <span
                  key={d.day}
                  className="flex-1 text-center font-mono text-[10px] text-on-surface-variant"
                >
                  {i % 2 === 0 ? d.day.slice(8) : ""}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
            <div className="flex items-center justify-between border-b border-outline-variant px-5 py-4">
              <h2 className="text-headline-md text-on-surface">Perlu restock</h2>
              <Link href="/inventaris" className="text-label-md text-primary hover:underline">
                Lihat semua
              </Link>
            </div>
            {lowStock.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
                <Icon name="verified" className="text-[36px] text-primary" />
                <p className="text-body-md text-on-surface-variant">
                  Semua stok di atas batas minimum.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-outline-variant">
                {lowStock.map((p) => {
                  const st = stockStatus(p.stock, p.minStock);
                  return (
                    <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-container-high text-on-surface-variant">
                        <Icon name="remove_shopping_cart" className="text-[18px]" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-body-md text-on-surface">{p.name}</p>
                        <p className="text-label-sm text-on-surface-variant">
                          {p.categoryName ?? "Tanpa kategori"} · min. {p.minStock}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono num text-body-md font-semibold text-error">
                          {p.stock}
                        </p>
                        <span
                          className={`rounded px-1.5 py-0.5 text-label-sm ${STATUS_CLASS[st]}`}
                        >
                          {STATUS_LABEL[st]}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* ---- transaksi terbaru + komposisi ---- */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm lg:col-span-2">
            <div className="flex items-center justify-between border-b border-outline-variant px-5 py-4">
              <h2 className="text-headline-md text-on-surface">Transaksi terakhir</h2>
              <Link href="/laporan" className="text-label-md text-primary hover:underline">
                Semua laporan
              </Link>
            </div>
            <ul className="divide-y divide-outline-variant">
              {recent.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary-container text-on-secondary-container">
                    <Icon name="receipt" className="text-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-body-md text-on-surface">
                      {s.invoiceNo}
                    </p>
                    <p className="text-label-sm text-on-surface-variant">
                      {s.cashier} · {s.itemCount} barang ·{" "}
                      {new Intl.DateTimeFormat("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(s.createdAt))}{" "}
                      WIB
                    </p>
                  </div>
                  <span className="rounded-full bg-surface-container-high px-2 py-0.5 text-label-sm capitalize text-on-surface-variant">
                    {s.paymentMethod}
                  </span>
                  <span className="font-mono num text-body-md font-semibold text-primary">
                    {rupiah(s.total)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
            <h2 className="text-headline-md text-on-surface">Nilai stok per kategori</h2>
            <p className="text-body-sm text-on-surface-variant">
              Berdasarkan harga beli seluruh barang aktif.
            </p>
            <ul className="mt-4 space-y-3">
              {byCategory.map((c) => {
                const pct = value > 0 ? Math.round((c.value / value) * 100) : 0;
                return (
                  <li key={c.name}>
                    <div className="flex items-baseline justify-between text-body-sm">
                      <span className="truncate text-on-surface">{c.name}</span>
                      <span className="ml-2 font-mono num text-on-surface-variant">
                        {rupiahSingkat(c.value)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-container-high">
                        <div
                          className="h-full rounded-full bg-primary-container"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-8 text-right font-mono text-label-sm num text-outline">
                        {pct}%
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>
    </Frame>
  );
}
