"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./icon";

const inputCls =
  "rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none";

const FIELDS: { key: string; label: string; area?: boolean; hint?: string }[] = [
  { key: "store_name", label: "Nama toko" },
  { key: "branch", label: "Alamat / cabang" },
  { key: "phone", label: "Nomor telepon" },
  { key: "cashier", label: "Kasir bertugas" },
  { key: "low_stock_default", label: "Batas stok minimum default", hint: "Dipakai saat produk baru ditambahkan" },
  { key: "receipt_footer", label: "Catatan kaki struk", area: true },
];

export function SettingsForm({ initial }: { initial: Record<string, string> }) {
  const router = useRouter();
  const [form, setForm] = useState<Record<string, string>>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => setForm(initial), [initial]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ kind: "error", text: data.error ?? "Gagal menyimpan." });
        return;
      }
      setMsg({ kind: "ok", text: "Pengaturan toko tersimpan." });
      router.refresh();
    } catch {
      setMsg({ kind: "error", text: "Gagal menghubungi server." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
        <h2 className="text-headline-md text-on-surface">Profil toko</h2>
        <p className="text-body-sm text-on-surface-variant">
          Informasi ini tampil di header aplikasi dan pada struk pembayaran.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <label key={f.key} className={f.area ? "sm:col-span-2" : "block"}>
              <span className="text-label-md text-on-surface-variant">{f.label}</span>
              {f.area ? (
                <textarea
                  value={form[f.key] ?? ""}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  rows={3}
                  className={`${inputCls} mt-1 w-full`}
                />
              ) : (
                <input
                  value={form[f.key] ?? ""}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  className={`${inputCls} mt-1 w-full`}
                />
              )}
              {f.hint && <span className="mt-1 block text-label-sm text-outline">{f.hint}</span>}
            </label>
          ))}
        </div>
      </div>

      {msg && (
        <p
          className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-label-md ${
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
        className="flex items-center gap-2 rounded-lg bg-primary-container px-5 py-2.5 text-label-lg text-on-primary-container shadow-sm transition hover:opacity-90 disabled:opacity-60"
      >
        <Icon name={busy ? "hourglass_top" : "save"} className="text-[18px]" />
        {busy ? "Menyimpan..." : "Simpan pengaturan"}
      </button>
    </form>
  );
}
