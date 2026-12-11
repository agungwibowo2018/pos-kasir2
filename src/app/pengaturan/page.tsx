import { count, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, products, sales, settings } from "@/db/schema";
import { Frame } from "@/components/frame";
import { Icon } from "@/components/icon";
import { SettingsForm } from "@/components/settings-form";
import { rupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata = { title: "Pengaturan" };

export default async function PengaturanPage() {
  const rows = await db.select().from(settings);
  const initial: Record<string, string> = {};
  for (const r of rows) initial[r.key] = r.value ?? "";

  const [pCount] = await db.select({ n: count() }).from(products);
  const [cCount] = await db.select({ n: count() }).from(categories);
  const [sCount] = await db.select({ n: count() }).from(sales);

  const revenue = (
    await db.execute(sql`SELECT COALESCE(sum(total), 0)::int AS v FROM sales`)
  ).rows[0] as { v: number };

  const info = [
    { label: "Produk terdaftar", value: String(pCount?.n ?? 0), icon: "inventory_2" },
    { label: "Kategori", value: String(cCount?.n ?? 0), icon: "category" },
    { label: "Total transaksi", value: String(sCount?.n ?? 0), icon: "receipt_long" },
    { label: "Nilai penjualan", value: rupiah(revenue.v), icon: "payments" },
  ];

  return (
    <Frame>
      <div className="space-y-5 p-4 md:p-6">
        <div>
          <h1 className="text-headline-lg text-on-surface">Pengaturan</h1>
          <p className="text-body-md text-on-surface-variant">
            Profil toko, identitas kasir, dan catatan struk yang tercetak pada nota.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <SettingsForm initial={initial} />
          </div>

          <div className="space-y-4">
            <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
              <div className="border-b border-outline-variant px-5 py-4">
                <h2 className="text-headline-md text-on-surface">Ringkasan basis data</h2>
              </div>
              <ul className="divide-y divide-outline-variant">
                {info.map((i) => (
                  <li key={i.label} className="flex items-center gap-3 px-5 py-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-container-high text-on-surface-variant">
                      <Icon name={i.icon} className="text-[18px]" />
                    </span>
                    <span className="flex-1 text-body-md text-on-surface-variant">{i.label}</span>
                    <span className="font-mono num text-body-md font-semibold text-on-surface">
                      {i.value}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-outline-variant bg-surface-container-low p-5">
              <div className="flex items-center gap-2 text-on-surface">
                <Icon name="info" className="text-[18px] text-primary" />
                <h2 className="text-headline-sm">Tentang sistem</h2>
              </div>
              <dl className="mt-3 space-y-2 text-body-sm text-on-surface-variant">
                <div className="flex justify-between gap-3">
                  <dt>Aplikasi</dt>
                  <dd className="font-mono text-on-surface">Jaya Abadi POS v2.4</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Basis data</dt>
                  <dd className="font-mono text-on-surface">PostgreSQL · Drizzle ORM</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Zona waktu</dt>
                  <dd className="font-mono text-on-surface">Asia/Jakarta (WIB)</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Cadangan otomatis</dt>
                  <dd className="font-mono text-on-surface">Harian 02.00 WIB</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </Frame>
  );
}
