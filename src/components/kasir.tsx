"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./icon";
import {
  METHOD_ICON,
  METHOD_LABEL,
  rupiah,
  rupiahRaw,
  stockStatus,
  STATUS_CLASS,
  STATUS_LABEL,
  waktu,
} from "@/lib/format";

type Product = {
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

type Line = { id: number; name: string; price: number; unit: string; qty: number; max: number };

type Receipt = {
  invoiceNo: string;
  total: number;
  paid: number;
  change: number;
  paymentMethod: string;
  cashier: string;
  createdAt: string;
  lines: Line[];
};

const QUICK = [5000, 10000, 20000, 50000, 100000];

export function Kasir() {
  const [items, setItems] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("semua");
  const [cart, setCart] = useState<Record<number, number>>({});
  const [method, setMethod] = useState("tunai");
  const [paid, setPaid] = useState("");
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  async function load() {
    setError(null);
    try {
      const res = await fetch("/api/products", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setItems(data.products);
    } catch {
      setError("Gagal memuat daftar produk. Periksa koneksi lalu coba lagi.");
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    (items ?? []).forEach((p) => {
      if (p.categorySlug && p.categoryName) map.set(p.categorySlug, p.categoryName);
    });
    return [...map.entries()].map(([slug, name]) => ({ slug, name }));
  }, [items]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (items ?? []).filter((p) => {
      if (cat !== "semua" && p.categorySlug !== cat) return false;
      if (!needle) return true;
      return (
        p.name.toLowerCase().includes(needle) ||
        (p.barcode ?? "").includes(needle) ||
        p.sku.toLowerCase().includes(needle)
      );
    });
  }, [items, q, cat]);

  const lines: Line[] = useMemo(
    () =>
      Object.entries(cart)
        .map(([id, qty]) => {
          const p = (items ?? []).find((x) => x.id === Number(id));
          if (!p) return null;
          return {
            id: p.id,
            name: p.name,
            price: p.sellingPrice,
            unit: p.unit,
            qty,
            max: p.stock,
          };
        })
        .filter(Boolean) as Line[],
    [cart, items]
  );

  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const itemCount = lines.reduce((s, l) => s + l.qty, 0);
  const paidNum = method === "tunai" ? Number(paid.replace(/\D/g, "") || 0) : total;
  const change = paidNum - total;

  function add(p: Product) {
    setReceipt(null);
    setIssue(null);
    setCart((c) => {
      const cur = c[p.id] ?? 0;
      if (cur >= p.stock) {
        setIssue(`Stok ${p.name} tinggal ${p.stock} ${p.unit}`);
        return c;
      }
      return { ...c, [p.id]: cur + 1 };
    });
  }

  function setQty(id: number, qty: number) {
    setIssue(null);
    setCart((c) => {
      const next = { ...c };
      if (qty <= 0) delete next[id];
      else next[id] = qty;
      return next;
    });
  }

  function reset() {
    setCart({});
    setPaid("");
    setIssue(null);
    setReceipt(null);
    setMethod("tunai");
  }

  async function checkout() {
    if (lines.length === 0) return;
    if (method === "tunai" && paidNum < total) {
      setIssue("Uang bayar masih kurang dari total belanja.");
      return;
    }
    setBusy(true);
    setIssue(null);
    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: lines.map((l) => ({ productId: l.id, qty: l.qty })),
          paid: paidNum,
          paymentMethod: method,
          cashier: "Siti Rahma",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setIssue(data.error ?? "Transaksi gagal.");
        if (res.status === 409) load();
        return;
      }
      const s = data.sale;
      setReceipt({
        invoiceNo: s.invoiceNo,
        total: s.total,
        paid: s.paid,
        change: s.change,
        paymentMethod: s.paymentMethod,
        cashier: s.cashier,
        createdAt: new Date(s.createdAt).toISOString(),
        lines,
      });
      setCart({});
      setPaid("");
      load();
    } catch {
      setIssue("Gagal menghubungi server. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  const inCart = lines.reduce((s, l) => s + l.qty, 0);

  return (
    <div className="space-y-5 p-4 md:p-6">
      {/* ---- header band ---- */}
      <div className="relative overflow-hidden rounded-xl border border-outline-variant print:hidden">
        <img
          src="/images/kasir.jpg"
          alt="Meja kasir Toko Jaya Abadi"
          className="absolute inset-0 h-full w-full object-cover object-left"
        />
          <div className="absolute inset-0 bg-gradient-to-r from-primary via-primary/95 to-primary/45" />
        <div className="relative flex flex-col gap-4 p-5 md:flex-row md:items-end md:justify-between md:p-6">
          <div className="max-w-lg">
            <p className="text-label-md uppercase tracking-[0.18em] text-on-primary-container/80">
              Loket 01 · Siti Rahma
            </p>
            <h2 className="mt-1 text-headline-lg text-white">Kasir — Transaksi Tunai</h2>
            <p className="mt-1 text-body-md text-on-primary-container/90">
              Pindai barcode atau cari barang, lalu bayar dari struk di samping.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-white/30 bg-primary-container/90 px-3 py-2 text-label-md text-on-primary-container">
              Tekan <kbd className="font-mono">/</kbd> untuk fokus cari
            </span>
            <span className="rounded-lg border border-white/30 bg-primary-container/90 px-3 py-2 text-label-md text-on-primary-container num">
              {inCart} item di keranjang
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* ---- katalog ---- */}
        <section className="min-w-0 space-y-4 print:hidden">
          <div className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm lg:flex-row lg:items-center">
            <div className="relative w-full lg:w-80">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-on-surface-variant">
                <Icon name="search" className="text-[20px]" />
              </span>
              <input
                ref={searchRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                type="search"
                placeholder="Cari nama / barcode barang..."
                className="w-full rounded-lg border border-outline-variant bg-surface-container-low py-2.5 pl-10 pr-4 text-body-lg text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
              />
            </div>
            <div className="flex flex-1 items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {[{ slug: "semua", name: "Semua" }, ...categories].map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => setCat(c.slug)}
                  className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-label-md transition ${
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

          {error && (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest px-6 py-12 text-center">
              <Icon name="cloud_off" className="text-[40px] text-outline" />
              <p className="text-body-md text-on-surface-variant">{error}</p>
              <button
                type="button"
                onClick={load}
                className="rounded-lg bg-primary px-4 py-2 text-label-lg text-on-primary"
              >
                Muat ulang
              </button>
            </div>
          )}

          {!items && !error && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="h-44 animate-pulse rounded-xl border border-outline-variant bg-surface-container-low"
                />
              ))}
            </div>
          )}

          {items && !error && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {visible.map((p) => {
                const status = stockStatus(p.stock, p.minStock);
                const out = p.stock <= 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={out}
                    onClick={() => add(p)}
                    className={`group flex flex-col overflow-hidden rounded-xl border bg-surface-container-lowest text-left transition ${
                      out
                        ? "cursor-not-allowed border-outline-variant opacity-60"
                        : "border-outline-variant hover:-translate-y-0.5 hover:border-primary hover:shadow-md"
                    }`}
                  >
                    <div className="relative h-24 overflow-hidden bg-surface-container sm:h-28">
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-secondary-container text-headline-lg text-on-secondary-container">
                          {p.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span
                        className={`absolute left-2 top-2 rounded px-1.5 py-0.5 text-label-sm ${STATUS_CLASS[status]}`}
                      >
                        {STATUS_LABEL[status]}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col gap-1 p-3">
                      <p className="line-clamp-2 min-h-10 text-body-md font-medium leading-5 text-on-surface">
                        {p.name}
                      </p>
                      <p className="font-mono text-label-sm text-on-surface-variant">{p.sku}</p>
                      <div className="mt-auto flex items-end justify-between pt-1">
                        <span className="font-mono text-headline-sm num text-primary">
                          {rupiah(p.sellingPrice)}
                        </span>
                        <span className="font-mono text-label-sm num text-on-surface-variant">
                          {p.stock} {p.unit}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}

              {visible.length === 0 && (
                <div className="col-span-full rounded-xl border border-dashed border-outline-variant bg-surface-container-lowest px-6 py-14 text-center">
                  <Icon name="inventory_2" className="text-[40px] text-outline" />
                  <p className="mt-2 text-headline-sm text-on-surface">
                    Tidak ada barang yang cocok
                  </p>
                  <p className="mt-1 text-body-md text-on-surface-variant">
                    Coba kata kunci lain atau pilih kategori “Semua”.
                  </p>
                </div>
              )}
            </div>
          )}
        </section>

        {/* ---- struk / keranjang ---- */}
        <aside className="lg:sticky lg:top-24 lg:self-start print:static print:max-h-none">
          <div className="flex max-h-[calc(100vh-8rem)] flex-col print:max-h-none print:block">
            <div className="rounded-t-xl border border-outline-variant border-b-0 bg-surface-container-lowest px-5 pb-4 pt-5 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-label-md uppercase tracking-[0.2em] text-on-surface-variant">
                    Toko Jaya Abadi
                  </p>
                  <p className="text-body-sm text-on-surface-variant">
                    Cabang Utama · Jl. Melati No. 24
                  </p>
                </div>
                <Icon name="receipt_long" className="text-[26px] text-primary" />
              </div>
              <div className="mt-3 border-t border-dashed border-outline-variant pt-3 font-mono text-body-sm text-on-surface-variant">
                {receipt ? (
                  <span className="text-on-surface">{receipt.invoiceNo}</span>
                ) : (
                  <span>Nota: menunggu transaksi</span>
                )}
                <span className="float-right num">{waktu(receipt?.createdAt ?? new Date())}</span>
              </div>
            </div>

            {receipt ? (
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-surface-container-lowest px-5 pb-4">
                <div className="flex flex-col items-center gap-1 py-5 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                    <Icon name="check" className="text-[30px]" />
                  </span>
                  <p className="mt-2 text-headline-md text-on-surface">Pembayaran berhasil</p>
                  <p className="text-body-sm text-on-surface-variant">
                    Nota {receipt.invoiceNo} · {METHOD_LABEL[receipt.paymentMethod]}
                  </p>
                </div>
                <div className="space-y-1.5 border-t border-dashed border-outline-variant pt-3 font-mono text-body-sm">
                  {receipt.lines.map((l) => (
                    <div key={l.id} className="flex justify-between gap-2">
                      <span className="truncate text-on-surface-variant">
                        {l.qty}× {l.name}
                      </span>
                      <span className="num text-on-surface">{rupiahRaw(l.price * l.qty)}</span>
                    </div>
                  ))}
                </div>
                <dl className="mt-3 space-y-1.5 border-t border-dashed border-outline-variant pt-3 font-mono text-body-sm">
                  <div className="flex justify-between">
                    <dt className="text-on-surface-variant">Total</dt>
                    <dd className="num font-semibold text-on-surface">{rupiah(receipt.total)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-on-surface-variant">Bayar</dt>
                    <dd className="num text-on-surface">{rupiah(receipt.paid)}</dd>
                  </div>
                  <div className="flex justify-between text-headline-sm">
                    <dt className="text-primary">Kembali</dt>
                    <dd className="num text-primary">{rupiah(receipt.change)}</dd>
                  </div>
                </dl>
                <div className="mt-4 flex gap-2 print:hidden">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-outline-variant py-2.5 text-label-lg text-on-surface hover:bg-surface-container-high"
                  >
                    <Icon name="print" className="text-[18px]" />
                    Cetak
                  </button>
                  <button
                    type="button"
                    onClick={reset}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary py-2.5 text-label-lg text-on-primary hover:opacity-90"
                  >
                    <Icon name="add_shopping_cart" className="text-[18px]" />
                    Nota Baru
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="min-h-40 flex-1 overflow-y-auto bg-surface-container-lowest px-5 py-3">
                  {lines.length === 0 ? (
                    <div className="flex h-full min-h-36 flex-col items-center justify-center gap-2 text-center">
                      <Icon name="shopping_basket" className="text-[36px] text-outline" />
                      <p className="text-body-md text-on-surface-variant">
                        Keranjang masih kosong.
                      </p>
                      <p className="text-body-sm text-outline">Klik barang di kiri untuk mulai.</p>
                    </div>
                  ) : (
                    <ul className="space-y-3">
                      {lines.map((l) => (
                        <li key={l.id} className="border-b border-dashed border-outline-variant pb-3">
                          <div className="flex items-start justify-between gap-2">
                            <p className="min-w-0 flex-1 text-body-md leading-5 text-on-surface">
                              {l.name}
                            </p>
                            <button
                              type="button"
                              aria-label={`Hapus ${l.name}`}
                              onClick={() => setQty(l.id, 0)}
                              className="rounded p-1 text-error hover:bg-error-container hover:text-on-error-container"
                            >
                              <Icon name="close" className="text-[16px]" />
                            </button>
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1 rounded-lg border border-outline-variant bg-surface-container-low">
                              <button
                                type="button"
                                aria-label="Kurangi"
                                onClick={() => setQty(l.id, l.qty - 1)}
                                className="px-2 py-1 text-on-surface-variant hover:text-primary"
                              >
                                <Icon name="remove" className="text-[16px]" />
                              </button>
                              <input
                                value={l.qty}
                                onChange={(e) => setQty(l.id, Number(e.target.value.replace(/\D/g, "")))}
                                inputMode="numeric"
                                aria-label={`Jumlah ${l.name}`}
                                className="w-10 border-none bg-transparent text-center font-mono num text-body-md text-on-surface focus:outline-none"
                              />
                              <button
                                type="button"
                                aria-label="Tambah"
                                onClick={() => setQty(l.id, Math.min(l.max, l.qty + 1))}
                                className="px-2 py-1 text-on-surface-variant hover:text-primary"
                              >
                                <Icon name="add" className="text-[16px]" />
                              </button>
                            </div>
                            <span className="font-mono text-body-sm text-on-surface-variant num">
                              {rupiahRaw(l.price)} × {l.qty}
                            </span>
                            <span className="font-mono text-body-md font-semibold num text-on-surface">
                              {rupiahRaw(l.price * l.qty)}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="border-t border-outline-variant bg-surface-container-low px-5 pb-5 pt-4">
                  <div className="flex items-center justify-between font-mono text-body-sm text-on-surface-variant">
                    <span>{itemCount} barang</span>
                    <span className="num">{rupiah(total)}</span>
                  </div>
                  <div className="mt-2 flex items-baseline justify-between border-t border-dashed border-outline-variant pt-3">
                    <span className="text-label-lg uppercase tracking-widest text-on-surface-variant">
                      Total
                    </span>
                    <span className="font-mono text-headline-lg num text-primary">
                      {rupiah(total)}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-1.5">
                    {(["tunai", "qris", "transfer"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setMethod(m);
                          setPaid("");
                          setIssue(null);
                        }}
                        className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-label-sm transition ${
                          method === m
                            ? "border-primary bg-secondary-container text-on-secondary-container"
                            : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-high"
                        }`}
                      >
                        <Icon name={METHOD_ICON[m]} className="text-[18px]" />
                        {METHOD_LABEL[m]}
                      </button>
                    ))}
                  </div>

                  {method === "tunai" && (
                    <div className="mt-3 space-y-2">
                      <div className="flex items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2">
                        <span className="text-label-md text-on-surface-variant">Bayar</span>
                        <input
                          value={paid ? rupiahRaw(Number(paid)) : ""}
                          onChange={(e) => setPaid(e.target.value.replace(/\D/g, ""))}
                          inputMode="numeric"
                          placeholder="0"
                          aria-label="Uang diterima"
                          className="w-full min-w-0 border-none bg-transparent text-right font-mono num text-headline-sm text-on-surface placeholder:text-outline focus:outline-none"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPaid(String(total))}
                          className="rounded-lg bg-surface-container-high px-2.5 py-1.5 text-label-sm text-on-surface-variant hover:bg-outline-variant"
                        >
                          Uang pas
                        </button>
                        {QUICK.filter((v) => v >= total)
                          .slice(0, 3)
                          .map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() => setPaid(String(v))}
                              className="rounded-lg bg-surface-container-high px-2.5 py-1.5 font-mono num text-label-sm text-on-surface-variant hover:bg-outline-variant"
                            >
                              {rupiahRaw(v)}
                            </button>
                          ))}
                        {total > 0 && (
                          <button
                            type="button"
                            onClick={() => setPaid(String(Math.ceil(total / 100000) * 100000))}
                            className="rounded-lg bg-surface-container-high px-2.5 py-1.5 font-mono num text-label-sm text-on-surface-variant hover:bg-outline-variant"
                          >
                            Bulatkan
                          </button>
                        )}
                      </div>
                      <div className="flex items-center justify-between font-mono text-body-sm">
                        <span className="text-on-surface-variant">Kembalian</span>
                        <span
                          className={`num font-semibold ${change < 0 ? "text-error" : "text-primary"}`}
                        >
                          {rupiah(change)}
                        </span>
                      </div>
                    </div>
                  )}

                  {issue && (
                    <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-error-container px-3 py-2 text-label-md text-on-error-container">
                      <Icon name="error" className="text-[16px]" />
                      {issue}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={checkout}
                    disabled={busy || lines.length === 0}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-primary-container py-3 text-label-lg text-on-primary-container shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Icon name={busy ? "hourglass_top" : "payments"} className="text-[20px]" />
                    {busy ? "Memproses..." : "Bayar & Cetak Nota"}
                  </button>
                </div>
              </>
            )}
            <div className="zigzag-muted shrink-0" />
          </div>
        </aside>
      </div>
    </div>
  );
}
