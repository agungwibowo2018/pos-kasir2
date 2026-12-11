import { integer, pgTable, serial, varchar, text, timestamp, boolean, index } from "drizzle-orm/pg-core";

/** Kategori produk (sembako, minuman, ...) */
export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
});

/** Produk / kartu stok */
export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    sku: varchar("sku", { length: 40 }).notNull().unique(),
    barcode: varchar("barcode", { length: 32 }),
    name: varchar("name", { length: 200 }).notNull(),
    categoryId: integer("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    purchasePrice: integer("purchase_price").notNull().default(0),
    sellingPrice: integer("selling_price").notNull().default(0),
    stock: integer("stock").notNull().default(0),
    minStock: integer("min_stock").notNull().default(10),
    unit: varchar("unit", { length: 20 }).notNull().default("pcs"),
    imageUrl: text("image_url"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("products_name_idx").on(t.name)]
);

/** Transaksi penjualan (nota) */
export const sales = pgTable("sales", {
  id: serial("id").primaryKey(),
  invoiceNo: varchar("invoice_no", { length: 30 }).notNull().unique(),
  itemCount: integer("item_count").notNull().default(0),
  total: integer("total").notNull().default(0),
  paid: integer("paid").notNull().default(0),
  change: integer("change").notNull().default(0),
  paymentMethod: varchar("payment_method", { length: 20 }).notNull().default("tunai"),
  cashier: varchar("cashier", { length: 100 }).notNull().default("Kasir"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Rincian per baris nota */
export const saleItems = pgTable("sale_items", {
  id: serial("id").primaryKey(),
  saleId: integer("sale_id")
    .notNull()
    .references(() => sales.id, { onDelete: "cascade" }),
  productId: integer("product_id").references(() => products.id, {
    onDelete: "set null",
  }),
  productName: varchar("product_name", { length: 200 }).notNull(),
  price: integer("price").notNull(),
  cost: integer("cost").notNull(),
  qty: integer("qty").notNull(),
});

/** Mutasi stok (masuk / keluar / penyesuaian) */
export const stockMovements = pgTable("stock_movements", {
  id: serial("id").primaryKey(),
  productId: integer("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 20 }).notNull(), // in | out | adjust | sale
  qty: integer("qty").notNull(),
  note: varchar("note", { length: 200 }),
  actor: varchar("actor", { length: 100 }).notNull().default("Sistem"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Pengaturan toko (key/value) */
export const settings = pgTable("settings", {
  key: varchar("key", { length: 60 }).primaryKey(),
  value: text("value"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type Category = typeof categories.$inferSelect;
export type Product = typeof products.$inferSelect;
export type Sale = typeof sales.$inferSelect;
export type SaleItem = typeof saleItems.$inferSelect;
export type StockMovement = typeof stockMovements.$inferSelect;
