/* Seed Toko Jaya Abadi — jalankan: node scripts/seed.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { Pool } from "pg";

const envPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ".env");
const env = readFileSync(envPath, "utf8");
for (const line of env.split("\n")) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const q = (text, params) => pool.query(text, params);

const categories = [
  ["Sembako", "sembako"],
  ["Makanan Ringan", "makanan-ringan"],
  ["Minuman", "minuman"],
  ["Perlengkapan Rumah Tangga", "perlengkapan-rumah-tangga"],
  ["Produk Kebersihan", "produk-kebersihan"],
];

// name, sku, barcode, category slug, beli, jual, stok, min, satuan, gambar
const products = [
  ["Beras Premium Raja Udang 5kg", "SEM-0001", "8991002341120", "sembako", 65000, 72500, 145, 24, "dus", "/images/beras.jpg"],
  ["Minyak Goreng Sania 2L", "SEM-0002", "8992004512398", "sembako", 32000, 36500, 4, 12, "pouch", "/images/minyak.jpg"],
  ["Gula Pasir Gulaku 1kg", "SEM-0003", "8991001100221", "sembako", 15500, 17500, 62, 20, "pcs", null],
  ["Telur Ayam Negeri 1kg", "SEM-0004", null, "sembako", 26000, 29500, 38, 15, "kg", null],
  ["Tepung Terigu Segitiga 1kg", "SEM-0005", "8991002200117", "sembako", 11200, 13000, 47, 20, "pcs", null],
  ["Indomie Goreng Special", "MRG-0001", "8996001122334", "makanan-ringan", 2800, 3200, 320, 60, "pcs", "/images/indomie.jpg"],
  ["Chitato Sapi Panggang 68g", "MRG-0002", "8991002101234", "makanan-ringan", 9500, 11500, 54, 24, "pcs", null],
  ["Roti Tawar Sari Roti", "MRG-0003", null, "makanan-ringan", 18000, 21500, 9, 10, "pcs", null],
  ["Biskuit Roma Kelapa 300g", "MRG-0004", "8991002104455", "makanan-ringan", 8700, 10500, 31, 18, "pcs", null],
  ["Aqua Air Mineral 600ml", "MNM-0001", "8993309911223", "minuman", 2500, 3500, 8, 12, "dus", "/images/aqua.jpg"],
  ["Teh Pucuk Harum 350ml", "MNM-0002", "8996006701120", "minuman", 3500, 4500, 96, 36, "pcs", null],
  ["Kopi Kapal Api Special 165g", "MNM-0003", "8991002103344", "minuman", 12500, 14500, 72, 24, "sachet", "/images/kopi.jpg"],
  ["Sirup Marjan Boudoin 460ml", "MNM-0004", "8991002107788", "minuman", 21000, 24500, 26, 12, "botol", null],
  ["Rinso Liquid Deterjen 800ml", "KEB-0001", "8994401122556", "produk-kebersihan", 18500, 21000, 45, 18, "pouch", "/images/rinso.jpg"],
  ["Sabun Lifebuoy 110g", "KEB-0002", "8991002100112", "produk-kebersihan", 4200, 5500, 88, 30, "pcs", null],
  ["Kantong Sampah 50x60 (30 lbr)", "RTL-0001", null, "perlengkapan-rumah-tangga", 8500, 11000, 60, 25, "pcs", null],
  ["Spon Cuci Piring 3 pcs", "RTL-0002", "8991002109911", "perlengkapan-rumah-tangga", 3500, 5000, 140, 40, "pcs", null],
  ["Panci Stainless 18cm", "RTL-0003", null, "perlengkapan-rumah-tangga", 62000, 78500, 6, 5, "pcs", null],
];

// PRNG deterministik supaya laporan konsisten antar seed
let seed = 20260214;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

const cashiers = ["Siti Rahma", "Budi Santoso", "Ayu Lestari"];
const methods = ["tunai", "qris", "qris", "tunai", "transfer"];

async function main() {
  await q("BEGIN");
  try {
    await q("DELETE FROM sale_items");
    await q("DELETE FROM sales");
    await q("DELETE FROM stock_movements");
    await q("DELETE FROM products");
    await q("DELETE FROM categories");
    await q(
      `INSERT INTO settings (key, value, updated_at) VALUES
        ('store_name', 'Toko Jaya Abadi', now()),
        ('branch', 'Cabang Utama — Jl. Melati No. 24', now()),
        ('phone', '0812-3456-7890', now()),
        ('cashier', 'Siti Rahma', now()),
        ('receipt_footer', 'Terima kasih sudah belanja di Toko Jaya Abadi. Barang yang sudah dibeli tidak dapat ditukar.',
         now()),
        ('low_stock_default', '10', now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`
    );

    const catIds = {};
    for (const [name, slug] of categories) {
      const r = await q(
        "INSERT INTO categories (name, slug) VALUES ($1, $2) RETURNING id",
        [name, slug]
      );
      catIds[slug] = r.rows[0].id;
    }

    const prodIds = {};
    for (const [name, sku, barcode, slug, beli, jual, stok, min, unit, img] of products) {
      const r = await q(
        `INSERT INTO products (sku, barcode, name, category_id, purchase_price, selling_price, stock, min_stock, unit, image_url)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
        [sku, barcode, name, catIds[slug], beli, jual, stok, min, unit, img]
      );
      prodIds[sku] = r.rows[0].id;
    }

    // riwayat mutasi stok awal (penerimaan barang)
    for (const [name, sku, , , , , stok] of products) {
      await q(
        `INSERT INTO stock_movements (product_id, type, qty, note, actor, created_at)
         VALUES ($1,'in',$2,$3,$4, now() - interval '12 days')`,
        [prodIds[sku], stok, "Penerimaan barang awal", "Budi Santoso"]
      );
    }

    // 14 hari penjualan
    const now = new Date();
    let invoice = 4820;
    for (let d = 13; d >= 0; d--) {
      const day = new Date(now);
      day.setDate(now.getDate() - d);
      const isWeekend = day.getDay() === 0 || day.getDay() === 6;
      const noteCount = isWeekend ? 16 + Math.floor(rnd() * 10) : 9 + Math.floor(rnd() * 8);

      for (let n = 0; n < noteCount; n++) {
        const lineCount = 1 + Math.floor(rnd() * 4);
        const lines = [];
        for (let l = 0; l < lineCount; l++) {
          const p = products[Math.floor(rnd() * products.length)];
          const qty = 1 + Math.floor(rnd() * (p[5] > 30000 ? 1 : 4));
          lines.push({ sku: p[1], name: p[0], price: p[5], cost: p[4], qty });
        }
        const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
        const itemCount = lines.reduce((s, l) => s + l.qty, 0);
        const method = methods[Math.floor(rnd() * methods.length)];
        const cashier = cashiers[Math.floor(rnd() * cashiers.length)];
        const hour = 8 + Math.floor(rnd() * 12);
        const minute = Math.floor(rnd() * 60);
        const when = new Date(day);
        when.setHours(hour, minute, Math.floor(rnd() * 60), 0);
        if (d === 0 && when > now) when.setTime(now.getTime() - Math.floor(rnd() * 6) * 3600000);

        const inv = `JYA-${String(when.getFullYear()).slice(2)}${String(when.getMonth() + 1).padStart(2, "0")}-${invoice++}`;
        const paid = method === "tunai" ? Math.ceil(total / 5000) * 5000 : total;

        const s = await q(
          `INSERT INTO sales (invoice_no, item_count, total, paid, change, payment_method, cashier, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
          [inv, itemCount, total, paid, paid - total, method, cashier, when]
        );
        for (const l of lines) {
          await q(
            `INSERT INTO sale_items (sale_id, product_id, product_name, price, cost, qty)
             VALUES ($1,$2,$3,$4,$5,$6)`,
            [s.rows[0].id, prodIds[l.sku], l.name, l.price, l.cost, l.qty]
          );
        }
      }
    }

    await q("COMMIT");
    const c = await q("SELECT count(*)::int AS n FROM products");
    const s = await q("SELECT count(*)::int AS n FROM sales");
    console.log(`✓ Seed selesai — ${c.rows[0].n} produk, ${s.rows[0].n} transaksi`);
  } catch (e) {
    await q("ROLLBACK");
    throw e;
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
