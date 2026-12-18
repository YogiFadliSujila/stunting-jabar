import {
  AlertTriangle,
  ArrowDown,
  Database,
  LayoutDashboard,
  MapPinned,
} from "lucide-react";
import type { Dashboard } from "../lib/types";
import type { DashboardSourceState } from "../lib/useDashboardData";
import { fmtDate } from "../lib/format";
import { Badge, DataSourcePill } from "./ui";

const NAV = [
  { href: "#ringkasan", label: "Ringkasan" },
  { href: "#prioritas", label: "Prioritas" },
  { href: "#tren", label: "Tren" },
  { href: "#determinan", label: "Faktor risiko" },
  { href: "#kunjungan", label: "Kunjungan" },
  { href: "#metodologi", label: "Metodologi" },
];

export function Header({
  dashboard,
  onCompact,
  source,
}: {
  dashboard: Dashboard;
  onCompact: () => void;
  source: DashboardSourceState;
}) {
  return (
    <header className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between border-b border-line pb-4">
        <a href="#ringkasan" className="group flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-paper">
            <MapPinned className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="leading-tight">
            <span className="block text-[11px] font-bold uppercase tracking-[0.16em] text-ink">
              Peta Risiko
            </span>
            <span className="block text-[10px] font-medium text-muted">
              Stunting Jawa Barat
            </span>
          </span>
        </a>

        <nav
          className="hidden items-center gap-5 lg:flex"
          aria-label="Navigasi bagian"
        >
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-[11px] font-semibold text-ink-soft transition-colors hover:text-teal"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCompact}
            className="inline-flex items-center gap-1 rounded-full border border-teal/20 bg-teal-soft/50 px-2.5 py-1 text-[10px] font-semibold text-teal transition-colors hover:bg-teal-soft"
          >
            <LayoutDashboard className="h-3 w-3" aria-hidden="true" />
            Ringkas
          </button>
          <a
            href="#metodologi"
            className="inline-flex items-center gap-1.5 rounded-full border border-amber/25 bg-amber-soft/60 px-2.5 py-1 text-[10px] font-semibold text-amber transition-colors hover:bg-amber-soft"
          >
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            Catatan data
          </a>
        </div>
      </div>

      <div className="grid gap-8 py-9 lg:grid-cols-[1.55fr_0.45fr] lg:items-end lg:py-12">
        <div>
          <p className="eyebrow mb-3">
            Open Data Jawa Barat · 27 kabupaten/kota
          </p>
          <h1 className="max-w-4xl font-display text-[2.6rem] font-bold leading-[0.98] tracking-[-0.035em] text-ink sm:text-6xl lg:text-[4.6rem]">
            Peta <span className="italic text-teal">Risiko</span> Stunting
            <span className="block text-ink/85">Jawa Barat</span>
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-relaxed text-ink-soft sm:text-[0.95rem]">
            Kelompok 4 - Visualisasi Data - Tahun Ajaran 2026
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Badge tone="teal">
              <Database className="h-3 w-3" aria-hidden="true" />
              16 dataset
            </Badge>
            <Badge>2019–2024</Badge>
            <Badge>27 wilayah</Badge>
            <Badge tone="amber">2020 kosong · 2023 berubah</Badge>
          </div>
        </div>

        <aside className="card p-4 sm:p-5">
          <p className="eyebrow mb-3 flex items-center gap-1.5">
            Cara membaca
            <ArrowDown className="h-3 w-3" aria-hidden="true" />
          </p>
          <div className="space-y-3">
            {[
              {
                title: "Survei ≠ program",
                body: "SSGI/SKI dan e-PPGBM mengukur hal berbeda. Jangan membandingkan levelnya sebagai satu seri.",
              },
              {
                title: "Beban ≠ prevalensi",
                body: "Persentase tinggi belum tentu jumlah kasus besar. Prioritas berubah saat keduanya dipetakan.",
              },
              {
                title: "Asosiasi ≠ sebab",
                body: "Hanya 27 wilayah per tahun. Korelasi dipakai untuk memilih pertanyaan, bukan membuktikan sebab.",
              },
            ].map((item, index) => (
              <div key={item.title} className="flex gap-2.5">
                <span className="tnum mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line bg-white/60 text-[10px] font-bold text-teal">
                  {index + 1}
                </span>
                <div>
                  <p className="text-[11px] font-bold text-ink">{item.title}</p>
                  <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
                    {item.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 flex flex-wrap items-center gap-2 border-t border-line-soft pt-2 text-[9.5px] leading-relaxed text-muted">
            <span>Data diolah {fmtDate(dashboard.meta.generatedAt)}</span>
            <DataSourcePill source={source} />
          </p>
        </aside>
      </div>
    </header>
  );
}
