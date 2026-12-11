"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Icon } from "./icon";

const NAV = [
  { href: "/", label: "Dashboard", icon: "dashboard" },
  { href: "/kasir", label: "Kasir", icon: "point_of_sale" },
  { href: "/produk", label: "Manajemen Produk", icon: "inventory_2" },
  { href: "/inventaris", label: "Inventaris", icon: "warehouse" },
  { href: "/laporan", label: "Laporan", icon: "analytics" },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export function Shell({
  children,
  lowStock,
}: {
  children: ReactNode;
  lowStock: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawer, setDrawer] = useState(false);
  const [query, setQuery] = useState("");
  const [shiftOpen, setShiftOpen] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("jya_shift");
    if (saved !== null) setShiftOpen(saved === "open");
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem("jya_shift", shiftOpen ? "open" : "closed");
  }, [shiftOpen, ready]);

  useEffect(() => setDrawer(false), [pathname]);

  function quickSearch(e: FormEvent) {
    e.preventDefault();
    const v = query.trim();
    router.push(v ? `/produk?q=${encodeURIComponent(v)}` : "/produk");
  }

  const navList = (mobile = false) => (
    <nav className="flex flex-col gap-1">
      {NAV.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 transition-all duration-150 ${
              active
                ? "bg-secondary-container font-medium text-on-secondary-container"
                : "text-on-surface-variant hover:bg-surface-container-high"
            }`}
          >
            <Icon name={item.icon} filled={active} className="text-[20px]" />
            <span className="text-label-lg">{item.label}</span>
            {item.href === "/inventaris" && lowStock > 0 && (
              <span className="ml-auto rounded-full bg-error px-1.5 py-0.5 text-label-sm text-on-error num">
                {lowStock}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden md:flex-row">
      {/* ---------- SideNavBar ---------- */}
      <aside className="sticky top-0 z-20 hidden h-screen w-64 shrink-0 flex-col justify-between border-r border-outline-variant bg-surface-container-low p-4 md:flex print:hidden">
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-2 px-2 py-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-on-primary">
              <Icon name="storefront" filled className="text-[22px]" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-headline-sm text-primary">Toko Jaya Abadi</h1>
              <p className="text-body-sm text-on-surface-variant">Cabang Utama</p>
            </div>
          </div>
          {navList()}
        </div>

        <div className="flex flex-col gap-3 border-t border-outline-variant pt-4">
          <Link
            href="/produk?new=1"
            className="flex items-center justify-center gap-2 rounded-lg bg-primary-container px-4 py-2.5 text-label-lg text-on-primary-container shadow-sm transition hover:opacity-90"
          >
            <Icon name="add" className="text-[18px]" />
            <span>Tambah Produk Baru</span>
          </Link>
          <div className="flex flex-col gap-1">
            <Link
              href="/pengaturan"
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-label-md transition ${
                isActive(pathname, "/pengaturan")
                  ? "bg-surface-container-high font-medium text-on-surface"
                  : "text-on-surface-variant hover:bg-surface-container-high"
              }`}
            >
              <Icon name="settings" className="text-[18px]" />
              <span>Pengaturan</span>
            </Link>
            <button
              type="button"
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-label-md text-error transition hover:bg-error-container hover:text-on-error-container"
            >
              <Icon name="logout" className="text-[18px]" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </aside>

      {/* ---------- Main wrapper ---------- */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* TopNavBar */}
        <header className="sticky top-0 z-10 flex w-full items-center justify-between gap-3 border-b border-outline-variant bg-surface px-4 py-3 shadow-sm md:px-6 md:shadow-none print:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Buka menu"
              onClick={() => setDrawer(true)}
              className="rounded-lg p-2 text-on-surface-variant hover:bg-surface-container-high md:hidden"
            >
              <Icon name="menu" />
            </button>
            <div className="hidden items-center gap-2 md:flex">
              <span className="text-headline-md font-extrabold text-primary">Toko Jaya Abadi</span>
              <span className="rounded-full bg-secondary-container px-2 py-0.5 text-label-sm text-on-secondary-container">
                POS v2.4
              </span>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-label-sm ${
                shiftOpen
                  ? "bg-primary-container text-on-primary-container"
                  : "bg-surface-container-highest text-on-surface-variant"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${shiftOpen ? "bg-on-primary-container" : "bg-outline"}`}
              />
              {shiftOpen ? "Loket terbuka" : "Loket tutup"}
            </span>
          </div>

          <div className="flex items-center gap-2 md:gap-3">
            <form
              onSubmit={quickSearch}
              className="hidden items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-low px-3 py-1.5 lg:flex"
            >
              <Icon name="search" className="text-[18px] text-on-surface-variant" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-44 border-none bg-transparent text-body-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
                placeholder="Cepat cari kode / nama barang..."
                aria-label="Cari cepat"
              />
            </form>

            <Link
              href="/kasir"
              className="flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-label-md text-on-primary transition hover:opacity-90"
            >
              <Icon name="point_of_sale" className="text-[18px]" />
              <span className="hidden sm:inline">Buka Kasir</span>
            </Link>

            <button
              type="button"
              onClick={() => setShiftOpen((v) => !v)}
              className="hidden rounded-lg border border-outline px-3 py-1.5 text-label-md text-on-surface transition hover:bg-surface-container-high sm:block"
            >
              {shiftOpen ? "Tutup Kasir" : "Buka Loket"}
            </button>

            <div className="flex items-center gap-1 border-l border-outline-variant pl-2 md:pl-4">
              <Link
                href="/inventaris"
                aria-label="Peringatan stok"
                className="relative rounded-full p-2 text-on-surface-variant transition hover:bg-surface-container-high hover:text-primary"
              >
                <Icon name="notifications" />
                {lowStock > 0 && (
                  <span className="absolute right-1 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-semibold text-on-error num">
                    {lowStock}
                  </span>
                )}
              </Link>
              <Link
                href="/pengaturan"
                aria-label="Pengaturan"
                className="hidden rounded-full p-2 text-on-surface-variant transition hover:bg-surface-container-high hover:text-primary sm:block"
              >
                <Icon name="settings" />
              </Link>
              <div className="ml-1 flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-container text-label-sm font-semibold text-on-primary-container">
                  SR
                </span>
                <span className="hidden text-label-md font-medium text-on-surface xl:inline">
                  Siti Rahma
                </span>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 pb-24 md:pb-8">{children}</main>
      </div>

      {/* ---------- Mobile bottom nav ---------- */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-stretch justify-around border-t border-outline-variant bg-surface-container-lowest px-1 py-1.5 md:hidden print:hidden">
        {NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 ${
                active ? "text-primary" : "text-on-surface-variant"
              }`}
            >
              <Icon name={item.icon} filled={active} className="text-[20px]" />
              <span className="w-full truncate text-center text-[10px] leading-3">
                {item.label.split(" ")[0]}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* ---------- Mobile drawer ---------- */}
      {drawer && (
        <div className="fixed inset-0 z-40 md:hidden print:hidden">
          <button
            aria-label="Tutup menu"
            className="absolute inset-0 bg-inverse-surface/50"
            onClick={() => setDrawer(false)}
          />
          <div className="absolute left-0 top-0 flex h-full w-72 flex-col justify-between bg-surface-container-low p-4 shadow-2xl">
            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-on-primary">
                    <Icon name="storefront" filled className="text-[22px]" />
                  </div>
                  <div>
                    <h1 className="text-headline-sm text-primary">Toko Jaya Abadi</h1>
                    <p className="text-body-sm text-on-surface-variant">Cabang Utama</p>
                  </div>
                </div>
                <button
                  aria-label="Tutup menu"
                  onClick={() => setDrawer(false)}
                  className="rounded-lg p-2 text-on-surface-variant hover:bg-surface-container-high"
                >
                  <Icon name="close" />
                </button>
              </div>
              {navList(true)}
            </div>
            <div className="flex flex-col gap-1 border-t border-outline-variant pt-3">
              <Link
                href="/pengaturan"
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-label-md text-on-surface-variant"
              >
                <Icon name="settings" className="text-[18px]" />
                Pengaturan
              </Link>
              <button className="flex items-center gap-3 rounded-lg px-3 py-2 text-label-md text-error">
                <Icon name="logout" className="text-[18px]" />
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
