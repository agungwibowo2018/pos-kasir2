/** Format & status helpers — dipakai server dan client. */

export function rupiah(n: number): string {
  return "Rp " + new Intl.NumberFormat("id-ID").format(Math.round(n));
}

export function rupiahRaw(n: number): string {
  return new Intl.NumberFormat("id-ID").format(Math.round(n));
}

/** Rp 1,2 jt / Rp 480 rb — untuk sumbu grafik & kartu ringkas. */
export function rupiahSingkat(n: number): string {
  if (n >= 1_000_000_000)
    return `Rp ${(n / 1_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} M`;
  if (n >= 1_000_000)
    return `Rp ${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (n >= 1000) return `Rp ${Math.round(n / 1000)} rb`;
  return rupiah(n);
}

export type StockStatus = "aman" | "menipis" | "habis";

export function stockStatus(stock: number, min: number): StockStatus {
  if (stock <= 0) return "habis";
  if (stock <= min) return "menipis";
  return "aman";
}

export const STATUS_LABEL: Record<StockStatus, string> = {
  aman: "Aman",
  menipis: "Menipis",
  habis: "Habis",
};

export const STATUS_CLASS: Record<StockStatus, string> = {
  aman: "bg-primary-container text-on-primary-container",
  menipis: "bg-error text-on-error",
  habis: "bg-inverse-surface text-inverse-on-surface",
};

const dfDate = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const dfLong = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const dfTime = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const dfClock = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" });

const toDate = (d: Date | string) => (d instanceof Date ? d : new Date(d));

export const tanggal = (d: Date | string) => dfDate.format(toDate(d));
export const tanggalPanjang = (d: Date | string) => dfLong.format(toDate(d));
export const waktu = (d: Date | string) => dfTime.format(toDate(d));
export const jam = (d: Date | string) => dfClock.format(toDate(d));

/** Kunci hari (YYYY-MM-DD) pada zona waktu server. */
export function hariKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const METHOD_LABEL: Record<string, string> = {
  tunai: "Tunai",
  qris: "QRIS",
  transfer: "Transfer",
};

export const METHOD_ICON: Record<string, string> = {
  tunai: "payments",
  qris: "qr_code_2",
  transfer: "account_balance",
};
