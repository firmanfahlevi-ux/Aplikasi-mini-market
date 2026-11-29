import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  PackagePlus,
  TrendingUp,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useErp } from '../context/ErpContext';
import { HISTORICAL_MONTHLY_SERIES } from '../data/seedData';
import { Product } from '../types/erp';
import { computeLedgerBalances, formatPeriodLabel, formatRp } from '../utils/format';

interface DailySalesPoint {
  isoDate: string;
  shortLabel: string;
  fullLabel: string;
  penjualan: number;
  labaKotor: number;
  transaksi: number;
  isToday: boolean;
}

const DAILY_BASELINE_PATTERN = [
  { rev: 1180000, gp: 248000, trx: 19 },
  { rev: 1340000, gp: 285000, trx: 22 },
  { rev: 1260000, gp: 262000, trx: 21 },
  { rev: 1490000, gp: 318000, trx: 26 },
  { rev: 1620000, gp: 344000, trx: 29 },
  { rev: 1840000, gp: 396000, trx: 34 },
  { rev: 1390000, gp: 294000, trx: 23 },
];

const ID_DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const ID_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatCompactAxis(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}jt`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}rb`;
  return String(value);
}

interface DailyTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: DailySalesPoint }>;
}

const DailySalesTooltip: React.FC<DailyTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  const margin = point.penjualan > 0 ? ((point.labaKotor / point.penjualan) * 100).toFixed(1) : '0.0';
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg text-xs space-y-1.5 min-w-[205px]">
      <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
        <span className="font-display font-bold text-slate-900">{point.fullLabel}</span>
        {point.isToday && (
          <span className="font-mono-code text-[10px] font-semibold text-emerald-700">Hari Ini</span>
        )}
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-500">Penjualan (Omzet)</span>
        <span className="font-mono-code font-bold text-emerald-700 tabular-nums">
          {formatRp(point.penjualan)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-500">Laba Kotor</span>
        <span className="font-mono-code font-semibold text-slate-900 tabular-nums">
          {formatRp(point.labaKotor)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 text-[11px]">
        <span className="text-slate-500">{point.transaksi} transaksi</span>
        <span className="font-mono-code text-slate-700">Margin {margin}%</span>
      </div>
    </div>
  );
};

export const DashboardTab: React.FC = () => {
  const { state, setActiveTab, submitPurchaseOrder } = useErp();
  const [viewMode, setViewMode] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [selectedMonth, setSelectedMonth] = useState('2026-11');
  const [dailySource, setDailySource] = useState<'COMBINED' | 'LIVE_ONLY'>('COMBINED');
  const [dailyChartType, setDailyChartType] = useState<'AREA' | 'BAR'>('AREA');

  // Quick Restock PO Modal state
  const [restockProduct, setRestockProduct] = useState<Product | null>(null);
  const [poVendorId, setPoVendorId] = useState<string>(state.vendors[0]?.id || '');
  const [poQtyBeli, setPoQtyBeli] = useState<string>('2');
  const [poHargaBeli, setPoHargaBeli] = useState<string>('');
  const [poPayAcc, setPoPayAcc] = useState<'2-101' | '1-101'>('2-101');
  const [poDueDays, setPoDueDays] = useState<string>('30');

  const ledger = useMemo(
    () => computeLedgerBalances(state.coaList, state.journals),
    [state.coaList, state.journals]
  );

  const cashPos = ledger['1-101']?.saldo || 0;
  const settlePos = ledger['1-102']?.saldo || 0;
  const arPos = ledger['1-103']?.saldo || 0;
  const apPos = ledger['2-101']?.saldo || 0;

  const liveRev = ledger['4-101']?.saldo || 0;
  const liveHpp = ledger['5-101']?.saldo || 0;

  // Build real monthly series combining historical months + live November/selected period
  const monthlySeries = useMemo(() => {
    const selectedYear = selectedMonth.slice(0, 4);
    const liveMonthEntry = {
      period: '2026-11',
      label: 'Nov',
      rev: 36500000 + liveRev,
      hpp: 28000000 + liveHpp,
    };
    const combined = [
      ...HISTORICAL_MONTHLY_SERIES.map((m) => ({
        period: m.period,
        label: m.label,
        rev: m.rev,
        hpp: m.hpp,
      })),
      liveMonthEntry,
    ].filter((m) => m.period.startsWith(selectedYear));

    if (viewMode === 'MONTHLY') {
      return combined.slice(-6);
    }
    return combined;
  }, [selectedMonth, viewMode, liveRev, liveHpp]);

  const periodStats = useMemo(() => {
    if (viewMode === 'YEARLY') {
      const totalRev = monthlySeries.reduce((s, m) => s + m.rev, 0);
      const totalHpp = monthlySeries.reduce((s, m) => s + m.hpp, 0);
      return { rev: totalRev, hpp: totalHpp, gp: totalRev - totalHpp };
    }
    const found = monthlySeries.find((m) => m.period === selectedMonth) || monthlySeries[monthlySeries.length - 1];
    if (!found) return { rev: liveRev, hpp: liveHpp, gp: liveRev - liveHpp };
    return { rev: found.rev, hpp: found.hpp, gp: found.rev - found.hpp };
  }, [viewMode, monthlySeries, selectedMonth, liveRev, liveHpp]);

  const maxRev = Math.max(...monthlySeries.map((s) => s.rev), 1);
  const liquidAssets = cashPos + settlePos + arPos;
  const netLiquidity = liquidAssets - apPos;

  const unpaidApCount = state.vendorPayables.filter((v) => v.totalTagihan > v.terbayar).length;
  const unpaidArCount = state.corporateReceivables.filter((r) => r.status === 'Belum Lunas').length;

  // Low-stock / Reorder Point alerts sorted by urgency
  const lowStockAlerts = useMemo(() => {
    return state.products
      .filter((p) => p.stok <= p.minStok)
      .map((p) => {
        const deficitUnits = Math.max(1, p.minStok * 2 - p.stok);
        const suggestedQtyBeli = Math.max(1, Math.ceil(deficitUnits / Math.max(1, p.konversi)));
        const isCritical = p.stok === 0;
        const fillPct = p.minStok > 0 ? Math.min(100, Math.round((p.stok / p.minStok) * 100)) : 0;
        return { product: p, suggestedQtyBeli, isCritical, fillPct };
      })
      .sort((a, b) => {
        if (a.isCritical !== b.isCritical) return a.isCritical ? -1 : 1;
        return a.fillPct - b.fillPct;
      });
  }, [state.products]);

  const criticalStockCount = lowStockAlerts.filter((a) => a.isCritical).length;

  const openQuickRestock = (prod: Product, suggestedQty: number) => {
    const matchingVendor =
      state.vendors.find((v) => v.kategori.toLowerCase().includes(prod.kategori.toLowerCase())) ||
      state.vendors[0];
    setRestockProduct(prod);
    setPoVendorId(matchingVendor?.id || state.vendors[0]?.id || '');
    setPoQtyBeli(String(suggestedQty));
    setPoHargaBeli(String(Math.round(prod.hpp * prod.konversi)));
    setPoPayAcc('2-101');
    setPoDueDays(String(matchingVendor?.terminDefault || 30));
  };

  const handleQuickRestockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockProduct) return;
    const ok = submitPurchaseOrder({
      vendorId: poVendorId,
      sku: restockProduct.sku,
      qtyBeli: Number(poQtyBeli) || 1,
      hargaBeli: Number(poHargaBeli) || 0,
      payAcc: poPayAcc,
      dueDays: Number(poDueDays) || 30,
    });
    if (ok) {
      setRestockProduct(null);
    }
  };

  // Build 7-day daily sales trend series (ending today) combining live POS transactions + baseline
  const daily7Series = useMemo<DailySalesPoint[]>(() => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const now = new Date();
    const points: DailySalesPoint[] = [];

    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      const isoDate = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      const dayName = ID_DAYS[d.getDay()];
      const monthShort = ID_MONTHS_SHORT[d.getMonth()];
      const isToday = offset === 0;

      const dayTrx = state.transactions.filter(
        (t) => t.status !== 'Void' && t.tanggal.slice(0, 10) === isoDate
      );
      const liveSales = dayTrx.reduce((s, t) => s + t.grandTotal, 0);
      const liveHppDay = dayTrx.reduce(
        (s, t) => s + t.items.reduce((acc, it) => acc + it.hpp * it.qty, 0),
        0
      );
      const liveGp = Math.max(0, liveSales - liveHppDay);

      const base = DAILY_BASELINE_PATTERN[6 - offset];
      const includeBase = dailySource === 'COMBINED';

      points.push({
        isoDate,
        shortLabel: isToday ? 'Hari Ini' : `${dayName} ${d.getDate()}`,
        fullLabel: `${dayName}, ${d.getDate()} ${monthShort} ${d.getFullYear()}`,
        penjualan: (includeBase ? base.rev : 0) + liveSales,
        labaKotor: (includeBase ? base.gp : 0) + liveGp,
        transaksi: (includeBase ? base.trx : 0) + dayTrx.length,
        isToday,
      });
    }
    return points;
  }, [state.transactions, dailySource]);

  const daily7Summary = useMemo(() => {
    const totalSales = daily7Series.reduce((s, d) => s + d.penjualan, 0);
    const totalTrx = daily7Series.reduce((s, d) => s + d.transaksi, 0);
    const avgSales = totalSales / (daily7Series.length || 1);
    const peakDay = daily7Series.reduce(
      (best, cur) => (cur.penjualan > best.penjualan ? cur : best),
      daily7Series[0]
    );
    const todayPoint = daily7Series[daily7Series.length - 1];
    const diffPct = avgSales > 0 ? ((todayPoint.penjualan - avgSales) / avgSales) * 100 : 0;
    return { totalSales, totalTrx, avgSales, peakDay, todayPoint, diffPct };
  }, [daily7Series]);

  return (
    <div className="space-y-6">
      {/* Period Controls Header */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-emerald-700">
              {viewMode === 'MONTHLY'
                ? `Tampilan Bulanan · ${formatPeriodLabel(selectedMonth)}`
                : `Tampilan Tahunan YTD · ${selectedMonth.slice(0, 4)}`}
            </span>
            <span>·</span>
            <span>{state.products.length} SKU Aktif</span>
            <span>·</span>
            <span>{state.outlets.length} Cabang</span>
            <span>·</span>
            <span>{state.users.length} Pengguna</span>
          </div>
          <h2 className="font-display text-lg font-bold text-slate-900 mt-1">
            Ringkasan Keuangan &amp; Likuiditas Operasional
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('MONTHLY')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'MONTHLY'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bulanan
            </button>
            <button
              type="button"
              onClick={() => setViewMode('YEARLY')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'YEARLY'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tahunan (YTD)
            </button>
          </div>

          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono-code font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>
      </div>

      {/* 4 Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium">Posisi Kas Tunai (1-101)</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono-code">{formatRp(cashPos)}</p>
          <p className="text-xs text-slate-500 font-mono-code">
            Bank &amp; QRIS: {formatRp(settlePos)}
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium">
              {viewMode === 'MONTHLY' ? 'Pendapatan Periode' : 'Pendapatan YTD'}
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 font-mono-code">
            {formatRp(periodStats.rev)}
          </p>
          <p className="text-xs text-slate-500 font-mono-code">
            Laba Kotor: {formatRp(periodStats.gp)}
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium">Hutang Vendor (2-101)</span>
            <Truck className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold text-rose-700 font-mono-code">{formatRp(apPos)}</p>
          <p className="text-xs text-slate-500">
            {unpaidApCount} faktur supplier belum lunas
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium">Piutang Instansi (1-103)</span>
            <Building2 className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-amber-700 font-mono-code">{formatRp(arPos)}</p>
          <p className="text-xs text-slate-500">
            {unpaidArCount} transaksi karyawan belum lunas
          </p>
        </div>
      </div>

      {/* Reorder Point / Low Stock Alert Panel */}
      {lowStockAlerts.length > 0 ? (
        <div className="rounded-xl border border-amber-300 bg-white overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-200 bg-amber-50/80 px-5 py-3.5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Peringatan Batas Minimum Stok (Reorder Point) · {lowStockAlerts.length} Produk Perlu Restock
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {criticalStockCount > 0 ? (
                    <>
                      <strong className="text-rose-700">{criticalStockCount} produk stok habis (0)</strong> dan{' '}
                      <strong>{lowStockAlerts.length - criticalStockCount} produk menipis</strong> di bawah batas minimum.
                    </>
                  ) : (
                    <>
                      Seluruh produk di bawah ini telah mencapai atau berada di bawah batas minimum stok. Segera buat PO restock.
                    </>
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white hover:bg-amber-50 text-xs font-semibold text-amber-900 whitespace-nowrap self-start sm:self-center cursor-pointer"
            >
              Kelola Master Stok
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                  <th className="py-2.5 px-4">SKU &amp; Produk</th>
                  <th className="py-2.5 px-4">Level Stok vs Reorder Point</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Rekomendasi Restock</th>
                  <th className="py-2.5 px-4 text-right">Aksi Cepat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lowStockAlerts.map(({ product: p, suggestedQtyBeli, isCritical, fillPct }) => (
                  <tr key={p.sku} className={isCritical ? 'bg-rose-50/40 hover:bg-rose-50/70' : 'hover:bg-slate-50/70'}>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{p.nama}</div>
                      <div className="text-[11px] text-slate-500">
                        <span className="font-mono-code font-semibold text-slate-600">{p.sku}</span> · {p.kategori}
                      </div>
                    </td>
                    <td className="py-3 px-4 min-w-[180px]">
                      <div className="flex items-center justify-between font-mono-code text-[11px]">
                        <span className={isCritical ? 'font-bold text-rose-700' : 'font-bold text-amber-800'}>
                          Sisa {p.stok} {p.satuanJual}
                        </span>
                        <span className="text-slate-500">Min: {p.minStok}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${isCritical ? 'bg-rose-600' : 'bg-amber-500'}`}
                          style={{ width: `${Math.max(4, fillPct)}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`font-semibold ${isCritical ? 'text-rose-700' : 'text-amber-700'}`}>
                        {isCritical ? 'Stok Habis (Kritis)' : 'Mencapai Batas Min'}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-mono-code text-slate-700">
                      +{suggestedQtyBeli} {p.satuanBeli}{' '}
                      <span className="text-slate-400">
                        (+{suggestedQtyBeli * p.konversi} {p.satuanJual})
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openQuickRestock(p, suggestedQtyBeli)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors cursor-pointer"
                      >
                        <PackagePlus className="w-3.5 h-3.5" />
                        <span>Restock Cepat (PO)</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-5 py-3 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              <strong>Status Persediaan Aman:</strong> Seluruh {state.products.length} SKU berada di atas batas minimum (reorder point).
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className="font-semibold text-emerald-800 hover:underline whitespace-nowrap cursor-pointer"
          >
            Lihat Stok
          </button>
        </div>
      )}

      {/* Daily Sales 7-Day Trend Chart (Recharts) */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Tren Penjualan Harian (7 Hari Terakhir)
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau pergerakan omzet dan laba kotor harian toko secara real-time · Otomatis diperbarui setiap transaksi kasir POS.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => setDailySource('COMBINED')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                  dailySource === 'COMBINED'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Riwayat + POS Live
              </button>
              <button
                type="button"
                onClick={() => setDailySource('LIVE_ONLY')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                  dailySource === 'LIVE_ONLY'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                POS Live Saja
              </button>
            </div>

            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => setDailyChartType('AREA')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                  dailyChartType === 'AREA'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Area
              </button>
              <button
                type="button"
                onClick={() => setDailyChartType('BAR')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                  dailyChartType === 'BAR'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Batang
              </button>
            </div>
          </div>
        </div>

        {/* 3 Compact Summary Metrics for 7-Day Window */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div className="text-slate-500">Total Penjualan 7 Hari</div>
            <div className="mt-1 font-mono-code text-base font-bold text-slate-900 tabular-nums">
              {formatRp(daily7Summary.totalSales)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {daily7Summary.totalTrx} total struk selesai
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div className="text-slate-500">Rata-rata Penjualan / Hari</div>
            <div className="mt-1 font-mono-code text-base font-bold text-slate-900 tabular-nums">
              {formatRp(daily7Summary.avgSales)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              Hari ini:{' '}
              <span
                className={`font-mono-code font-semibold ${
                  daily7Summary.diffPct >= 0 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {daily7Summary.diffPct >= 0 ? '+' : ''}
                {daily7Summary.diffPct.toFixed(1)}%
              </span>{' '}
              vs rata-rata
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div className="text-slate-500">Performa Tertinggi (7 Hari)</div>
            <div className="mt-1 font-mono-code text-base font-bold text-emerald-700 tabular-nums">
              {formatRp(daily7Summary.peakDay?.penjualan || 0)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {daily7Summary.peakDay?.fullLabel || '-'} · {daily7Summary.peakDay?.transaksi || 0} trx
            </div>
          </div>
        </div>

        {/* Recharts Responsive Container */}
        <div className="h-72 w-full pt-1">
          <ResponsiveContainer width="100%" height="100%">
            {dailyChartType === 'AREA' ? (
              <AreaChart data={daily7Series} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="dailySalesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="dailyGpFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#334155" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#334155" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatCompactAxis}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip content={<DailySalesTooltip />} />
                <Area
                  type="monotone"
                  dataKey="penjualan"
                  name="Penjualan"
                  stroke="#059669"
                  strokeWidth={2.5}
                  fill="url(#dailySalesFill)"
                  activeDot={{ r: 5, fill: '#059669', stroke: '#ffffff', strokeWidth: 2 }}
                />
                <Area
                  type="monotone"
                  dataKey="labaKotor"
                  name="Laba Kotor"
                  stroke="#334155"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  fill="url(#dailyGpFill)"
                  activeDot={{ r: 4, fill: '#334155', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </AreaChart>
            ) : (
              <BarChart data={daily7Series} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatCompactAxis}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip content={<DailySalesTooltip />} />
                <Bar
                  dataKey="penjualan"
                  name="Penjualan"
                  fill="#059669"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                />
                <Bar
                  dataKey="labaKotor"
                  name="Laba Kotor"
                  fill="#334155"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-emerald-600" />
              Penjualan Harian (Omzet)
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-slate-700" />
              Laba Kotor Harian
            </span>
          </div>
          <span>Arahkan kursor ke titik grafik untuk melihat rincian nominal, margin, dan jumlah struk.</span>
        </div>
      </div>

      {/* Revenue Chart & Liquidity Composition */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white p-6 rounded-xl border border-slate-200 space-y-5 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900">
              {viewMode === 'MONTHLY'
                ? 'Tren Pendapatan & Laba Kotor (6 Bulan Terakhir)'
                : `Tren Pendapatan & Laba Kotor Tahun ${selectedMonth.slice(0, 4)} (YTD)`}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Menggabungkan riwayat penjualan bulanan dengan jurnal real-time periode berjalan.
            </p>
          </div>

          <div
            className="grid gap-2.5 h-48 pt-6 px-1 border-b border-slate-100 items-end"
            style={{ gridTemplateColumns: `repeat(${monthlySeries.length}, minmax(0, 1fr))` }}
          >
            {monthlySeries.map((s) => {
              const hPct = Math.max(16, Math.round((s.rev / maxRev) * 100));
              const isSelected = s.period === selectedMonth;
              return (
                <div key={s.period} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] font-mono-code font-semibold text-slate-500">
                    {(s.rev / 1_000_000).toFixed(1)}jt
                  </span>
                  <div
                    className={`w-full max-w-[44px] rounded-t-md transition-all ${
                      isSelected ? 'bg-emerald-600' : 'bg-slate-800/80 hover:bg-emerald-600/80'
                    }`}
                    style={{ height: `${hPct}%` }}
                  />
                  <span
                    className={`text-[11px] font-semibold ${
                      isSelected ? 'text-emerald-700' : 'text-slate-600'
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-y border-slate-200 text-slate-500 bg-slate-50">
                  <th className="py-2 px-3 font-semibold">Periode</th>
                  <th className="py-2 px-3 font-semibold text-right">Pendapatan</th>
                  <th className="py-2 px-3 font-semibold text-right">HPP</th>
                  <th className="py-2 px-3 font-semibold text-right">Laba Kotor</th>
                  <th className="py-2 px-3 font-semibold text-right">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthlySeries.slice(-6).map((s) => {
                  const gp = s.rev - s.hpp;
                  const mg = s.rev > 0 ? ((gp / s.rev) * 100).toFixed(1) : '0.0';
                  return (
                    <tr key={s.period} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-semibold text-slate-900">
                        {formatPeriodLabel(s.period)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-code">{formatRp(s.rev)}</td>
                      <td className="py-2 px-3 text-right font-mono-code text-slate-600">
                        {formatRp(s.hpp)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-code font-semibold text-emerald-700">
                        {formatRp(gp)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-code text-slate-700">{mg}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white p-6 rounded-xl border border-slate-200 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Komposisi Kas &amp; Likuiditas
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Saldo real-time dari buku besar akun kas, rekening bank, dan piutang instansi.
              </p>
            </div>

            <div className="divide-y divide-slate-100 border-y border-slate-100 text-xs">
              <div className="py-3 flex items-center justify-between">
                <span className="text-slate-700 font-medium">Kas Tunai Laci (1-101)</span>
                <span className="font-mono-code font-bold text-slate-900">{formatRp(cashPos)}</span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span className="text-slate-700 font-medium">Rekening Bank &amp; Settlement QRIS/EDC (1-102)</span>
                <span className="font-mono-code font-bold text-slate-900">{formatRp(settlePos)}</span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span className="text-slate-700 font-medium">Piutang Karyawan Instansi (1-103)</span>
                <span className="font-mono-code font-bold text-slate-900">{formatRp(arPos)}</span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span className="text-slate-700 font-medium">Persediaan Barang Dagang (1-104)</span>
                <span className="font-mono-code font-bold text-slate-900">
                  {formatRp(ledger['1-104']?.saldo || 0)}
                </span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 text-white space-y-2 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Total Aset Likuid (Kas + Bank + Piutang)</span>
              <span className="font-mono-code font-semibold text-white">{formatRp(liquidAssets)}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Kewajiban Jangka Pendek (Hutang Vendor)</span>
              <span className="font-mono-code font-semibold text-rose-400">{formatRp(apPos)}</span>
            </div>
            <div className="pt-2.5 border-t border-slate-800 flex justify-between items-center text-sm font-bold">
              <span>Posisi Likuiditas Bersih</span>
              <span className="font-mono-code text-emerald-400">{formatRp(netLiquidity)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Module Directory */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
        <div>
          <h3 className="font-display text-sm font-bold text-slate-900">
            Modul Terpadu RetailPOS ERP
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Akses cepat ke seluruh modul operasional dan pengendalian internal.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-5 pt-2 border-t border-slate-100 text-xs">
          {[
            {
              num: '01.',
              title: 'Terminal Kasir (POS) & Multi-Payment',
              desc: 'Scan barcode cepat, PPN 11% khusus BKP, potongan voucher barcode, poin loyalitas member, tunda struk, dan kredit instansi.',
              tab: 'pos' as const,
            },
            {
              num: '02.',
              title: 'Akuntansi Double-Entry & Rekon Bank',
              desc: 'Jurnal Umum, Neraca Saldo, Laba Rugi, Neraca, Arus Kas, input jurnal manual, dan pencocokan mutasi rekening koran.',
              tab: 'accounting' as const,
            },
            {
              num: '03.',
              title: 'Persediaan Multi-UoM & Stock Opname',
              desc: 'Konversi satuan grosir ke eceran, Moving Average HPP, penerimaan PO supplier, serta Stock Opname berjenjang dengan BA-SO.',
              tab: 'inventory' as const,
            },
            {
              num: '04.',
              title: 'Hutang Vendor & Piutang Instansi',
              desc: 'AP Aging 0-30 / 31-60 / >60 hari serta penagihan bulanan potong gaji instansi lengkap dengan cetak PDF dan Excel.',
              tab: 'ap-ar' as const,
            },
            {
              num: '05.',
              title: 'Voucher Barcode Cetak Massal A3',
              desc: 'Penerbitan voucher satuan/massal dengan logo kustom, barcode sisi kiri, dan tata letak cetak kertas A3 (24 kartu/lembar).',
              tab: 'vouchers' as const,
            },
            {
              num: '06.',
              title: 'Offline Queue, Audit Trail & Backup',
              desc: 'Antrean lokal saat offline, log audit pengendalian internal, backup/restore JSON, dan integrasi Google Apps Script.',
              tab: 'audit' as const,
            },
          ].map((item) => (
            <button
              key={item.num}
              type="button"
              onClick={() => setActiveTab(item.tab)}
              className="text-left group space-y-1 cursor-pointer"
            >
              <p className="font-display font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                <span className="font-mono-code text-slate-400 mr-1.5">{item.num}</span>
                {item.title}
              </p>
              <p className="text-slate-600 leading-relaxed">{item.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Quick Restock PO Modal */}
      {restockProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Restock Cepat via Purchase Order (PO)
                </h3>
                <p className="text-xs text-slate-500">
                  {restockProduct.sku} · {restockProduct.nama}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRestockProduct(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleQuickRestockSubmit} className="space-y-3.5 p-5 text-xs">
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-amber-900">Stok Saat Ini / Batas Min</div>
                  <div className="font-mono-code font-bold text-slate-900">
                    {restockProduct.stok} / {restockProduct.minStok} {restockProduct.satuanJual}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-amber-900">Konversi Multi-UoM</div>
                  <div className="font-mono-code font-semibold text-emerald-800">
                    1 {restockProduct.satuanBeli} = {restockProduct.konversi} {restockProduct.satuanJual}
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">Pilih Supplier / Vendor</label>
                <select
                  value={poVendorId}
                  onChange={(e) => {
                    setPoVendorId(e.target.value);
                    const found = state.vendors.find((v) => v.id === e.target.value);
                    if (found) setPoDueDays(String(found.terminDefault));
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-600"
                >
                  {state.vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.nama} (Termin {v.terminDefault} hr)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Qty Beli ({restockProduct.satuanBeli})
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={poQtyBeli}
                    onChange={(e) => setPoQtyBeli(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-code text-xs font-bold outline-none focus:border-emerald-600"
                  />
                  <p className="mt-1 text-[11px] font-mono-code text-emerald-700">
                    Masuk: +{(Number(poQtyBeli) || 0) * restockProduct.konversi} {restockProduct.satuanJual}
                  </p>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Harga Beli / {restockProduct.satuanBeli} (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min={100}
                    value={poHargaBeli}
                    onChange={(e) => setPoHargaBeli(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-code text-xs font-bold outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Pembayaran PO</label>
                  <select
                    value={poPayAcc}
                    onChange={(e) => setPoPayAcc(e.target.value as '2-101' | '1-101')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-600"
                  >
                    <option value="2-101">Kredit (Hutang Vendor 2-101)</option>
                    <option value="1-101">Tunai (Kas Toko 1-101)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Termin (Hari)</label>
                  <input
                    type="number"
                    min={0}
                    disabled={poPayAcc === '1-101'}
                    value={poDueDays}
                    onChange={(e) => setPoDueDays(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-code text-xs outline-none focus:border-emerald-600 disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 flex items-center justify-between">
                <span className="text-slate-600 font-medium">Estimasi Total PO</span>
                <span className="font-mono-code text-sm font-bold text-slate-900">
                  {formatRp((Number(poQtyBeli) || 0) * (Number(poHargaBeli) || 0))}
                </span>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setRestockProduct(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Terima Barang &amp; Posting PO
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
