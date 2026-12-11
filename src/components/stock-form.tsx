"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./icon";

type Option = { id: number; name: string; unit: string; stock: number };

const inputCls =
  "rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none";

const TYPES = [
  { value: "in", label: "Barang masuk", icon: "add_circle", hint: "Restock dari supplier" },
  { value: "out", label: "Barang keluar", icon: "remove_circle", hint: "Rusak / hilang / pakai sendiri" },
  { value: "adjust", label: "Penyesuaian", icon: "rule", hint: "Set ulang sesuai hasil stok opname" },
];

export function StockForm({ options }: { options: Option[] }) {
  const router = useRouter();
  const [productId, setProductId] = useState("");
  const [type, setType] = useState("in");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const chosen = options.find((o) => String(o.id) === productId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!productId) {
      setMsg({ kind: "error", text: "Pilih produk terlebih dahulu." });
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: Number(productId),
          type,
          qty: Number(qty || 0),
          note,
          actor: "Siti Rahma",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ kind: "error", text: data.error ?? "Gagal memperbarui stok." });
        return;
      }
      setMsg({
        kind: "ok",
        text: `Stok ${chosen?.name ?? ""} → ${data.product.stock} ${
          chosen?.unit ?? ""
        } (${data.delta > 0 ? "+" : ""}${data.delta})`,
      });
      setQty("");
      setNote("");
      router.refresh();
    } catch {
      setMsg({ kind: "error", text: "Gagal menghubungi server." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm"
    >
      <div className="flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary-container text-on-secondary-container">
          <Icon name="edit_note" className="text-[20px]" />
        </span>
        <div>
          <h2 className="text-headline-md text-on-surface">Catat mutasi stok</h2>
          <p className="text-body-sm text-on-surface-variant">
            Setiap perubahan tersimpan di kartu stok.
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <label className="block">
          <span className="text-label-md text-on-surface-variant">Produk</span>
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className={`${inputCls} mt-1 w-full`}
          >
            <option value="">— pilih produk —</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} (stok {o.stock} {o.unit})
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setType(t.value)}
              title={t.hint}
              className={`flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition ${
                type === t.value
                  ? "border-primary bg-secondary-container text-on-secondary-container"
                  : "border-outline-variant bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high"
              }`}
            >
              <Icon name={t.icon} className="text-[20px]" />
              <span className="text-label-md">{t.label}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[120px_minmax(0,1fr)]">
          <label className="block">
            <span className="text-label-md text-on-surface-variant">
              {type === "adjust" ? "Stok akhir" : "Jumlah"}
            </span>
            <input
              inputMode="numeric"
              value={qty}
              onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))}
              placeholder="0"
              className={`${inputCls} mt-1 w-full font-mono num`}
            />
          </label>
          <label className="block">
            <span className="text-label-md text-on-surface-variant">Catatan</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: kirim supplier PT Sinar Pangan"
              className={`${inputCls} mt-1 w-full`}
            />
          </label>
        </div>

        {msg && (
          <p
            className={`flex items-start gap-1.5 rounded-lg px-3 py-2 text-label-md ${
              msg.kind === "ok"
                ? "bg-secondary-container text-on-secondary-container"
                : "bg-error-container text-on-error-container"
            }`}
          >
            <Icon name={msg.kind === "ok" ? "check_circle" : "error"} className="text-[16px]" />
            {msg.text}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary-container py-2.5 text-label-lg text-on-primary-container shadow-sm transition hover:opacity-90 disabled:opacity-60"
        >
          <Icon name={busy ? "hourglass_top": "save"} className="text-[18px]" />
          {busy ? "Menyimpan..." : "Simpan mutasi"}
        </button>
      </div>
    </form>
  );
}
