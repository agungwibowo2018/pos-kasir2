import { sql } from "drizzle-orm";
import { Frame } from "@/components/frame";
import { Icon } from "@/components/icon";
import { db } from "@/db";
import { rupiah, rupiahSingkat, METHOD_LABEL } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata = { title: "Laporan Penjualan" };

export default async function LaporanPage() {
  const kpi = (
    await db.execute(sqlKpi())
  ).rows[0] as {
    revenue: number;
    notes: number;
    items: number;
    profit: number;
  };

  const daily = (
    await db.execute(sqlDaily())
  ).rows as { day: string; revenue: number; profit: number; notes: number }[];

  const top = (
    await db.execute(sqlTop())
  ).rows as {
    name: string;
    qty: number;
    revenue: number;
    profit: number;
    unit: string | null;
  }[];

  const methods = (
    await db.execute(sqlMethods())
  ).rows as { method: string; n: number; revenue: number }[];

  const byCat = (
    await db.execute(sqlCategory())
  ).rows as { name: string; revenue: number; qty: number }[];

  const maxDaily = Math.max(...daily.map((d) => d.revenue), 1);
  const avg = kpi.notes > 0 ? Math.round(kpi.revenue / kpi.notes) : 0;
  const margin = kpi.revenue > 0 ? Math.round((kpi.profit / kpi.revenue) * 100) : 0;
  const maxCat = Math.max(...byCat.map((c) => c.revenue), 1);
  const maxMethod = Math.max(...methods.map((m) => m.revenue), 1);

  const cards = [
    { label: "Pendapatan 14 hari", value: rupiah(kpi.revenue), sub: "bruto sebelum biaya operasional", icon: "payments" },
    { label: "Jumlah nota", value: String(kpi.notes), sub: `${kpi.items} barang terjual`, icon: "receipt_long" },
    { label: "Rata-rata per nota", value: rupiah(avg), sub: "nilai keranjang belanja", icon: "shopping_basket" },
    { label: "Laba kotor", value: rupiah(kpi.profit), sub: `margin ${margin}% dari penjualan`, icon: "monitoring" },
  ];

  return (
    <Frame>
      <div className="space-y-5 p-4 md:p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-label-md uppercase tracking-[0.18em] text-on-surface-variant">
              Periode 14 hari terakhir
            </p>
            <h1 className="mt-1 text-headline-lg text-on-surface">Laporan Penjualan</h1>
            <p className="text-body-md text-on-surface-variant">
              Rekap pendapatan, laba kotor, dan barang paling laris di Toko Jaya Abadi.
            </p>
          </div>
          <a
            href="/api/products?format=csv"
            className="flex items-center gap-2 self-start rounded-lg border border-outline-variant bg-surface px-4 py-2 text-label-lg text-on-surface transition hover:bg-surface-container-high md:self-auto"
          >
            <Icon name="download" className="text-[18px]" />
            Unduh data produk
          </a>
        </div>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((c) => (
            <div
              key={c.label}
              className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-label-md text-on-surface-variant">{c.label}</p>
                  <p className="mt-1 font-mono text-headline-lg num text-on-surface">{c.value}</p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary-container text-on-secondary-container">
                  <Icon name={c.icon} className="text-[20px]" />
                </span>
              </div>
              <p className="mt-3 border-t border-dashed border-outline-variant pt-2 text-body-sm text-on-surface-variant">
                {c.sub}
              </p>
            </div>
          ))}
        </section>

        {/* grafik harian */}
        <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-headline-md text-on-surface">Pendapatan harian</h2>
              <p className="text-body-sm text-on-surface-variant">
                Batang hijau = pendapatan, batang tipis = laba kotor
              </p>
            </div>
            <div className="flex items-center gap-4 text-label-sm text-on-surface-variant">
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm bg-primary-container" /> Pendapatan
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm bg-primary-fixed-dim" /> Laba
              </span>
            </div>
          </div>

          <div className="mt-5 flex h-56 items-end gap-2">
            {daily.map((d) => (
              <div
                key={d.day}
                title={`${d.day} — ${rupiah(d.revenue)} · laba ${rupiah(d.profit)} · ${d.notes} nota`}
                className="group flex h-full flex-1 items-end justify-center gap-1"
              >
                <div
                  className="w-1/2 rounded-t bg-primary-container transition group-hover:bg-primary"
                  style={{ height: `${Math.max(3, (d.revenue / maxDaily) * 100)}%` }}
                />
                <div
                  className="w-1/4 rounded-t bg-primary-fixed-dim transition group-hover:bg-primary-fixed"
                  style={{ height: `${Math.max(3, (d.profit / maxDaily) * 100)}%` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            {daily.map((d, i) => (
              <span
                key={d.day}
                className="flex-1 text-center font-mono text-[10px] text-on-surface-variant"
              >
                {i % 2 === 0 ? d.day.slice(8) : ""}
              </span>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* produk terlaris */}
          <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm lg:col-span-2">
            <div className="border-b border-outline-variant px-5 py-4">
              <h2 className="text-headline-md text-on-surface">Produk paling laris</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-outline-variant bg-surface-container-low text-label-md text-on-surface-variant">
                    <th className="px-5 py-3">#</th>
                    <th className="px-5 py-3">Nama produk</th>
                    <th className="px-5 py-3 text-right">Terjual</th>
                    <th className="px-5 py-3 text-right">Pendapatan</th>
                    <th className="px-5 py-3 text-right">Laba</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant text-body-md">
                  {top.map((t, i) => (
                    <tr key={t.name} className="hover:bg-surface-container-low">
                      <td className="px-5 py-3 font-mono num text-outline">{i + 1}</td>
                      <td className="px-5 py-3">
                        <span className="text-on-surface">{t.name}</span>
                        {i === 0 && (
                          <span className="ml-2 rounded-full bg-secondary-container px-2 py-0.5 text-label-sm text-on-secondary-container">
                            Terlaris
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right font-mono num text-on-surface-variant">
                        {t.qty} {t.unit ?? ""}
                      </td>
                      <td className="px-5 py-3 text-right font-mono num font-semibold text-on-surface">
                        {rupiah(t.revenue)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono num text-primary">
                        {rupiah(t.profit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* metode bayar + kategori */}
          <div className="space-y-4">
            <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
              <h2 className="text-headline-md text-on-surface">Metode pembayaran</h2>
              <ul className="mt-4 space-y-3">
                {methods.map((m) => (
                  <li key={m.method}>
                    <div className="flex items-baseline justify-between text-body-sm">
                      <span className="flex items-center gap-2 text-on-surface">
                        <Icon
                          name={
                            m.method === "tunai"
                              ? "payments"
                              : m.method === "qris"
                                ? "qr_code_2"
                                : "account_balance"
                          }
                          className="text-[16px] text-on-surface-variant"
                        />
                        {METHOD_LABEL[m.method] ?? m.method}
                      </span>
                      <span className="font-mono num text-on-surface-variant">
                        {rupiahSingkat(m.revenue)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-container-high">
                        <div
                          className="h-full rounded-full bg-primary-container"
                          style={{ width: `${(m.revenue / maxMethod) * 100}%` }}
                        />
                      </div>
                      <span className="w-10 text-right font-mono text-label-sm num text-outline">
                        {m.n} nota
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
              <h2 className="text-headline-md text-on-surface">Pendapatan per kategori</h2>
              <ul className="mt-4 space-y-3">
                {byCat.map((c) => (
                  <li key={c.name}>
                    <div className="flex items-baseline justify-between text-body-sm">
                      <span className="truncate text-on-surface">{c.name}</span>
                      <span className="ml-2 font-mono num text-on-surface-variant">
                        {rupiahSingkat(c.revenue)}
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-container-high">
                      <div
                        className="h-full rounded-full bg-secondary-fixed-dim"
                        style={{ width: `${(c.revenue / maxCat) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>
    </Frame>
  );
}

/* ---- kueri periode 14 hari ---- */
function sqlKpi() {
  return sql`
    SELECT (SELECT COALESCE(sum(total), 0)::int FROM sales
             WHERE created_at >= date_trunc('day', now()) - interval '13 days') AS revenue,
           (SELECT count(*)::int FROM sales
             WHERE created_at >= date_trunc('day', now()) - interval '13 days') AS notes,
           (SELECT COALESCE(sum(item_count), 0)::int FROM sales
             WHERE created_at >= date_trunc('day', now()) - interval '13 days') AS items,
           (SELECT COALESCE(sum(si.qty * (si.price - si.cost)), 0)::int
              FROM sale_items si JOIN sales s ON s.id = si.sale_id
             WHERE s.created_at >= date_trunc('day', now()) - interval '13 days') AS profit`;
}

function sqlDaily() {
  return sql`
    SELECT to_char(date_trunc('day', s.created_at), 'YYYY-MM-DD') AS day,
           sum(si.qty * si.price)::int AS revenue,
           count(DISTINCT s.id)::int AS notes,
           sum(si.qty * (si.price - si.cost))::int AS profit
    FROM sales s
    JOIN sale_items si ON si.sale_id = s.id
    WHERE s.created_at >= date_trunc('day', now()) - interval '13 days'
    GROUP BY 1 ORDER BY 1`;
}

function sqlTop() {
  return sql`
    SELECT si.product_name AS name,
           sum(si.qty)::int AS qty,
           sum(si.qty * si.price)::int AS revenue,
           sum(si.qty * (si.price - si.cost))::int AS profit,
           p.unit AS unit
    FROM sale_items si
    JOIN sales s ON s.id = si.sale_id
    LEFT JOIN products p ON p.id = si.product_id
    WHERE s.created_at >= date_trunc('day', now()) - interval '13 days'
    GROUP BY 1, p.unit
    ORDER BY revenue DESC
    LIMIT 8`;
}

function sqlMethods() {
  return sql`
    SELECT payment_method AS method, count(*)::int AS n, sum(total)::int AS revenue
    FROM sales
    WHERE created_at >= date_trunc('day', now()) - interval '13 days'
    GROUP BY 1 ORDER BY revenue DESC`;
}

function sqlCategory() {
  return sql`
    SELECT COALESCE(c.name, 'Tanpa kategori') AS name,
           sum(si.qty * si.price)::int AS revenue,
           sum(si.qty)::int AS qty
    FROM sale_items si
    JOIN sales s ON s.id = si.sale_id
    LEFT JOIN products p ON p.id = si.product_id
    LEFT JOIN categories c ON c.id = p.category_id
    WHERE s.created_at >= date_trunc('day', now()) - interval '13 days'
    GROUP BY 1 ORDER BY revenue DESC`;
}
