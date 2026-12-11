import { count, sql } from "drizzle-orm";
import type { ReactNode } from "react";
import { db } from "@/db";
import { products } from "@/db/schema";
import { Shell } from "./shell";

/** Kerangka aplikasi: menghitung peringatan stok lalu membungkus konten halaman. */
export async function Frame({ children }: { children: ReactNode }) {
  let lowStock = 0;
  try {
    const rows = await db
      .select({ n: count() })
      .from(products)
      .where(sql`${products.stock} <= ${products.minStock} AND ${products.active} = true`);
    lowStock = rows[0]?.n ?? 0;
  } catch {
    lowStock = 0;
  }
  return <Shell lowStock={lowStock}>{children}</Shell>;
}
