"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Icon } from "./icon";
import { rupiah, stockStatus, STATUS_CLASS, STATUS_LABEL } from "@/lib/format";

export type ProductRow = {
  id: number;
  sku: string;
  barcode: string | null;
  name: string;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  minStock: number;
  unit: string;
  imageUrl: string | null;
  categoryName: string | null;
  categorySlug: string | null;
};

export type CatOption = { id: number; name: string; slug: string };

const EMPTY_FORM = {
  name: "",
  sku: "",
  barcode: "",
  categoryId: "",
  purchasePrice: "",
  sellingPrice: "",
  stock: "",
  minStock: "10",
  unit: "pcs",
  imageUrl: "",
};

const PER_PAGE = 8;

function Thumb({ p }: { p: ProductRow }) {
  const [failed, setFailed] = useState(false);
  if (p.imageUrl && !failed) {
    return (
      <img
        src={p.imageUrl}
        alt={p.name}
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-12 w-12 rounded border border-outline-variant object-cover"
      />
    );
  }
  return (
    <div className="flex h-12 w-12 items-center justify-center rounded border border-outline-variant bg-secondary-container text-label-lg font-semibold text-on-secondary-container">
      {p.name.charAt(0).toUpperCase()}
    </div>
  );
}

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-label-md text-on-surface-variant">{label}</span>
      {children}
      {hint && <span className="text-label-sm text-outline">{hint}</span>}
    </label>
  );
}

const inputCls =
  "rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none";

export function ProductTable({
  products,
  categories,
  initialQuery = "",
}: {
  products: ProductRow[];
  categories: CatOption[];
  initialQuery?: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState(initialQuery);
  const [cat, setCat] = useState("semua");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [editing, setEditing] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<number[] | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  // /produk?new=1 membuka formulir tambah, lalu parameter dibersihkan agar bisa diulang
  const searchParams = useSearchParams();
  const newParam = searchParams.get("new");
  useEffect(() => {
    if (newParam) {
      openCreate();
      router.replace("/produk");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newParam]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return products.filter((p) => {
      if (cat !== "semua" && p.categorySlug !== cat) return false;
      if (!needle) return true;
      return (
        p.name.toLowerCase().includes(needle) ||
        p.sku.toLowerCase().includes(needle) ||
        (p.barcode ?? "").includes(needle)
      );
    });
  }, [products, q, cat]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, pageCount);
  const rows = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const from = filtered.length === 0 ? 0 : (current - 1) * PER_PAGE + 1;
  const to = Math.min(current * PER_PAGE, filtered.length);

  useEffect(() => setPage(1), [q, cat]);

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setOpen(true);
  }

  function openEdit(p: ProductRow) {
    setEditing(p.id);
    setForm({
      name: p.name,
      sku: p.sku,
      barcode: p.barcode ?? "",
      categoryId: String(
        categories.find((c) => c.slug === p.categorySlug)?.id ?? ""
      ),
      purchasePrice: String(p.purchasePrice),
      sellingPrice: String(p.sellingPrice),
      stock: String(p.stock),
      minStock: String(p.minStock),
      unit: p.unit,
      imageUrl: p.imageUrl ?? "",
    });
    setOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        name: form.name,
        sku: form.sku,
        barcode: form.barcode,
        categoryId: form.categoryId ? Number(form.categoryId) : null,
        purchasePrice: Number(form.purchasePrice || 0),
        sellingPrice: Number(form.sellingPrice || 0),
        stock: Number(form.stock || 0),
        minStock: Number(form.minStock || 0),
        unit: form.unit,
        imageUrl: form.imageUrl,
      };
      const res = await fetch(editing ? `/api/products/${editing}` : "/api/products", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ kind: "error", text: data.error ?? "Gagal menyimpan produk" });
        return;
      }
      setToast({
        kind: "ok",
        text: editing ? `${form.name} diperbarui` : `${form.name} ditambahkan`,
      });
      setOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  function splitCsvLine(line: string): string[] {
    const out: string[] = [];
    let cur = "";
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') quoted = false;
        else cur += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") {
        out.push(cur);
        cur = "";
      } else cur += ch;
    }
    out.push(cur);
    return out.map((s) => s.trim());
  }

  /** Impor CSV dengan format hasil Ekspor CSV di halaman ini. */
  async function importCsv(file: File) {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      setToast({ kind: "error", text: "File CSV tidak berisi data produk." });
      return;
    }
    const parsed = lines.slice(0, 201).map(splitCsvLine);
    let ok = 0;
    let failed = 0;
    for (const r of parsed) {
      const [sku, barcode, name, catName, beli, jual, stok, satuan, min] = r;
      if (!name || name.toLowerCase() === "nama produk") continue;
      const cat = categories.find(
        (c) => c.name.toLowerCase() === (catName ?? "").toLowerCase()
      );
      try {
        const res = await fetch("/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sku,
            barcode,
            name,
            categoryId: cat?.id ?? null,
            purchasePrice: Number(String(beli).replace(/\D/g, "")) || 0,
            sellingPrice: Number(String(jual).replace(/\D/g, "")) || 0,
            stock: Number(String(stok).replace(/\D/g, "")) || 0,
            minStock: Number(String(min).replace(/\D/g, "")) || 10,
            unit: satuan || "pcs",
          }),
        });
        if (res.ok) ok++;
        else failed++;
      } catch {
        failed++;
      }
    }
    setToast({
      kind: failed ? "error" : "ok",
      text: `${ok} produk diimpor${failed ? `, ${failed} baris gagal` : ""}`,
    });
    router.refresh();
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      let failed = 0;
      for (const id of pendingDelete) {
        const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
        if (!res.ok) failed++;
      }
      setToast({
        kind: failed ? "error" : "ok",
        text: failed
          ? `${failed} produk gagal dihapus`
          : `${pendingDelete.length} produk dihapus`,
      });
      setPendingDelete(null);
      setSelected(new Set());
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const allOnPageSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));

  return (
    <div className="space-y-4">
      {/* ---- panel cari & filter ---- */}
      <div className="space-y-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
        <div className="flex flex-col items-center justify-between gap-4 lg:flex-row">
          <div className="relative w-full lg:w-96">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-on-surface-variant">
              <Icon name="search" className="text-[20px]" />
            </span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              type="search"
              placeholder="Cari berdasarkan nama produk atau barcode..."
              className="w-full rounded-lg border border-outline-variant bg-surface-container-low py-2.5 pl-10 pr-4 text-body-lg text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
            />
          </div>
          <div className="flex w-full items-center gap-2 overflow-x-auto pb-1 scrollbar-none lg:w-auto">
            {[{ slug: "semua", name: "Semua" }, ...categories].map((c) => (
              <button
                key={c.slug}
                type="button"
                onClick={() => setCat(c.slug)}
                className={`whitespace-nowrap rounded-lg px-4 py-2 text-label-md transition ${
                  cat === c.slug
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <input
          id="produk-import"
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) importCsv(f);
            e.target.value = "";
          }}
        />

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-secondary-container px-3 py-2">
            <span className="text-label-lg text-on-secondary-container">
              {selected.size} produk terpilih
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                className="rounded-lg px-3 py-1.5 text-label-md text-on-secondary-container hover:bg-white/50"
              >
                Batalkan pilihan
              </button>
              <button
                type="button"
                onClick={() => setPendingDelete([...selected])}
                className="rounded-lg bg-error px-3 py-1.5 text-label-md text-on-error"
              >
                Hapus terpilih
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ---- tabel ---- */}
      <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container-low text-label-md text-on-surface-variant">
                <th className="w-12 p-4 text-center">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua baris"
                    checked={allOnPageSelected}
                    onChange={(e) => {
                      const next = new Set(selected);
                      rows.forEach((r) =>
                        e.target.checked ? next.add(r.id) : next.delete(r.id)
                      );
                      setSelected(next);
                    }}
                    className="rounded border-outline text-primary focus:ring-primary"
                  />
                </th>
                <th className="w-16 p-4">Foto</th>
                <th className="p-4">Nama Produk &amp; Barcode</th>
                <th className="p-4">Kategori</th>
                <th className="p-4 text-right">Harga Beli</th>
                <th className="p-4 text-right">Harga Jual</th>
                <th className="p-4 text-center">Stok &amp; Satuan</th>
                <th className="w-28 p-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant text-body-md text-on-surface">
              {rows.map((p) => {
                const status = stockStatus(p.stock, p.minStock);
                const checked = selected.has(p.id);
                return (
                  <tr
                    key={p.id}
                    className={`transition-colors hover:bg-surface-container-low ${
                      checked ? "bg-secondary-container/30" : ""
                    }`}
                  >
                    <td className="p-4 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Pilih ${p.name}`}
                        checked={checked}
                        onChange={(e) => {
                          const next = new Set(selected);
                          e.target.checked ? next.add(p.id) : next.delete(p.id);
                          setSelected(next);
                        }}
                        className="rounded border-outline text-primary focus:ring-primary"
                      />
                    </td>
                    <td className="p-4">
                      <Thumb p={p} />
                    </td>
                    <td className="p-4">
                      <div className="text-headline-sm text-on-surface">{p.name}</div>
                      <div className="font-mono text-body-sm text-on-surface-variant">
                        {p.barcode ?? p.sku}
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="inline-flex items-center rounded-full bg-surface-container-high px-2.5 py-0.5 text-label-sm text-on-surface-variant">
                        {p.categoryName ?? "Tanpa kategori"}
                      </span>
                    </td>
                    <td className="p-4 text-right font-mono num text-on-surface-variant">
                      {rupiah(p.purchasePrice)}
                    </td>
                    <td className="p-4 text-right font-mono num font-semibold text-primary">
                      {rupiah(p.sellingPrice)}
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex flex-col items-center">
                        <span
                          className={`font-medium num ${
                            status === "aman" ? "text-on-surface" : "text-error"
                          }`}
                        >
                          {p.stock}
                        </span>
                        <span
                          className={`mt-1 inline-flex items-center rounded px-2 py-0.5 text-label-sm ${STATUS_CLASS[status]}`}
                        >
                          {STATUS_LABEL[status]} ({p.unit})
                        </span>
                      </div>
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          title="Edit Produk"
                          onClick={() => openEdit(p)}
                          className="rounded-lg p-2 text-primary transition hover:bg-surface-container-high"
                        >
                          <Icon name="edit" className="text-[18px]" />
                        </button>
                        <button
                          type="button"
                          title="Hapus Produk"
                          onClick={() => setPendingDelete([p.id])}
                          className="rounded-lg p-2 text-error transition hover:bg-error-container hover:text-on-error-container"
                        >
                          <Icon name="delete" className="text-[18px]" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center">
                    <Icon name="search_off" className="text-[40px] text-outline" />
                    <p className="mt-2 text-headline-sm text-on-surface">
                      Tidak ada produk yang cocok
                    </p>
                    <p className="mt-1 text-body-md text-on-surface-variant">
                      Coba kata kunci lain, atau tambahkan produk baru ke katalog.
                    </p>
                    <button
                      type="button"
                      onClick={openCreate}
                      className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary-container px-4 py-2 text-label-lg text-on-primary-container"
                    >
                      <Icon name="add" className="text-[18px]" />
                      Tambah Produk
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* ---- footer + paginasi ---- */}
        <div className="flex flex-col items-center justify-between gap-4 border-t border-outline-variant bg-surface-container-low p-4 md:flex-row">
          <div className="text-body-sm text-on-surface-variant">
            Menampilkan{" "}
            <span className="font-semibold text-on-surface num">
              {from} - {to}
            </span>{" "}
            dari{" "}
            <span className="font-semibold text-on-surface num">{filtered.length}</span> produk
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={current <= 1}
              onClick={() => setPage(current - 1)}
              className="rounded border border-outline-variant bg-surface px-3 py-1.5 text-on-surface-variant disabled:opacity-50"
              aria-label="Halaman sebelumnya"
            >
              <Icon name="chevron_left" className="text-[18px]" />
            </button>
            {Array.from({ length: pageCount }, (_, i) => i + 1)
              .filter((n) => n === 1 || n === pageCount || Math.abs(n - current) <= 1)
              .map((n, i, arr) => (
                <span key={n} className="flex items-center">
                  {i > 0 && arr[i - 1] !== n - 1 && (
                    <span className="px-2 text-on-surface-variant">…</span>
                  )}
                  <button
                    type="button"
                    onClick={() => setPage(n)}
                    className={`rounded px-3 py-1.5 text-label-md ${
                      n === current
                        ? "bg-primary text-on-primary"
                        : "border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-high"
                    }`}
                  >
                    {n}
                  </button>
                </span>
              ))}
            <button
              type="button"
              disabled={current >= pageCount}
              onClick={() => setPage(current + 1)}
              className="rounded border border-outline-variant bg-surface px-3 py-1.5 text-on-surface-variant disabled:opacity-50"
              aria-label="Halaman berikutnya"
            >
              <Icon name="chevron_right" className="text-[18px]" />
            </button>
          </div>
        </div>
      </div>

      {/* ---- toast ---- */}
      {toast && (
        <div
          role="status"
          className={`rise-in fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-lg px-4 py-3 text-label-lg shadow-xl md:bottom-6 ${
            toast.kind === "ok"
              ? "bg-primary-container text-on-primary-container"
              : "bg-error text-on-error"
          }`}
        >
          <Icon name={toast.kind === "ok" ? "check_circle" : "error"} className="text-[18px]" />
          {toast.text}
        </div>
      )}

      {/* ---- modal formulir ---- */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-inverse-surface/50 p-0 sm:items-center sm:p-6">
          <form
            onSubmit={submit}
            className="rise-in my-auto w-full max-w-2xl rounded-t-xl bg-surface-container-lowest shadow-2xl sm:rounded-xl"
          >
            <div className="flex items-center justify-between border-b border-outline-variant px-5 py-4">
              <div>
                <h3 className="text-headline-md text-on-surface">
                  {editing ? "Ubah Produk" : "Tambah Produk Baru"}
                </h3>
                <p className="text-body-sm text-on-surface-variant">
                  {editing
                    ? "Perbarui harga, stok, atau data produk."
                    : "Masukkan data barang yang akan dijual di toko."}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setOpen(false)}
                className="rounded-lg p-2 text-on-surface-variant hover:bg-surface-container-high"
              >
                <Icon name="close" />
              </button>
            </div>

            <div className="grid max-h-[60vh] grid-cols-1 gap-4 overflow-y-auto p-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field label="Nama produk *">
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className={inputCls}
                    placeholder="Contoh: Beras Premium 5kg"
                  />
                </Field>
              </div>
              <Field label="SKU">
                <input
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  className={inputCls}
                  placeholder="Otomatis jika kosong"
                />
              </Field>
              <Field label="Barcode">
                <input
                  value={form.barcode}
                  onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                  className={`${inputCls} font-mono`}
                  placeholder="899xxxxxxxxxx"
                />
              </Field>
              <Field label="Kategori">
                <select
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  className={inputCls}
                >
                  <option value="">— tanpa kategori —</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Satuan">
                <input
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  className={inputCls}
                  placeholder="pcs / dus / kg"
                />
              </Field>
              <Field label="Harga beli (Rp) *">
                <input
                  required
                  inputMode="numeric"
                  value={form.purchasePrice}
                  onChange={(e) =>
                    setForm({ ...form, purchasePrice: e.target.value.replace(/\D/g, "") })
                  }
                  className={`${inputCls} font-mono num`}
                  placeholder="0"
                />
              </Field>
              <Field label="Harga jual (Rp) *">
                <input
                  required
                  inputMode="numeric"
                  value={form.sellingPrice}
                  onChange={(e) =>
                    setForm({ ...form, sellingPrice: e.target.value.replace(/\D/g, "") })
                  }
                  className={`${inputCls} font-mono num`}
                  placeholder="0"
                />
              </Field>
              <Field label="Stok saat ini">
                <input
                  inputMode="numeric"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value.replace(/\D/g, "") })}
                  className={`${inputCls} font-mono num`}
                  placeholder="0"
                />
              </Field>
              <Field label="Stok minimum" hint="Batas peringatan stok menipis">
                <input
                  inputMode="numeric"
                  value={form.minStock}
                  onChange={(e) => setForm({ ...form, minStock: e.target.value.replace(/\D/g, "") })}
                  className={`${inputCls} font-mono num`}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="URL foto produk" hint="Kosongkan untuk memakai inisial kategori">
                  <input
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    className={inputCls}
                    placeholder="/images/beras.jpg"
                  />
                </Field>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-outline-variant px-5 py-4">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-outline-variant px-4 py-2 text-label-lg text-on-surface hover:bg-surface-container-high"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex items-center gap-2 rounded-lg bg-primary-container px-4 py-2 text-label-lg text-on-primary-container shadow-sm hover:opacity-90 disabled:opacity-60"
              >
                <Icon name={busy ? "hourglass_top" : "save"} className="text-[18px]" />
                {busy ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Simpan Produk"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ---- konfirmasi hapus ---- */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-inverse-surface/50 p-6">
          <div className="rise-in w-full max-w-md rounded-xl bg-surface-container-lowest p-6 shadow-2xl">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-error-container text-on-error-container">
              <Icon name="delete_forever" />
            </div>
            <h3 className="mt-4 text-headline-md text-on-surface">
              Hapus {pendingDelete.length > 1 ? `${pendingDelete.length} produk` : "produk ini"}?
            </h3>
            <p className="mt-2 text-body-md text-on-surface-variant">
              Produk akan dihapus dari katalog. Riwayat penjualan lama tetap tersimpan.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="rounded-lg border border-outline-variant px-4 py-2 text-label-lg text-on-surface hover:bg-surface-container-high"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={confirmDelete}
                className="rounded-lg bg-error px-4 py-2 text-label-lg text-on-error hover:opacity-90 disabled:opacity-60"
              >
                {busy ? "Menghapus..." : "Ya, hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
