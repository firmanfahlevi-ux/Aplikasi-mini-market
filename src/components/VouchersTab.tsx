import React, { useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Image as ImageIcon,
  Plus,
  Printer,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { exportSheetsToExcel, formatRp, getTodayIsoDate } from '../utils/format';
import { BarcodeSvg } from './BarcodeSvg';

export const VouchersTab: React.FC = () => {
  const { state, generateVouchers, setVoucherLogo, triggerPrint, showToast } = useErp();

  const [title, setTitle] = useState('VOUCHER BELANJA SPESIAL');
  const [value, setValue] = useState('25000');
  const [qty, setQty] = useState('24');
  const [minSpend, setMinSpend] = useState('100000');
  const [expiry, setExpiry] = useState('2026-12-31');
  const [prefix, setPrefix] = useState('RPOS');
  const [selectedBatch, setSelectedBatch] = useState<string>('ALL');
  const [showA3Modal, setShowA3Modal] = useState(false);

  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const batches = useMemo(() => {
    const set = new Set<string>();
    state.vouchers.forEach((v) => set.add(v.batchId));
    return Array.from(set);
  }, [state.vouchers]);

  const filteredVouchers = useMemo(() => {
    if (selectedBatch === 'ALL') return state.vouchers;
    return state.vouchers.filter((v) => v.batchId === selectedBatch);
  }, [state.vouchers, selectedBatch]);

  const previewVoucher = filteredVouchers[0] || {
    code: `${prefix.toUpperCase()}-25K-0001`,
    batchId: 'PREVIEW',
    title: title || 'VOUCHER BELANJA',
    value: Number(value) || 25000,
    minSpend: Number(minSpend) || 0,
    expiry: expiry || '2026-12-31',
    status: 'Aktif' as const,
    usedInInvoice: null,
  };

  const a3SheetVouchers = useMemo(() => {
    const active = filteredVouchers.filter((v) => v.status === 'Aktif');
    const source = active.length > 0 ? active : filteredVouchers;
    return source.slice(0, 24);
  }, [filteredVouchers]);

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const valNum = Number(value) || 0;
    const qtyNum = Number(qty) || 0;
    if (valNum < 1000 || qtyNum < 1 || qtyNum > 100) {
      showToast('Input Tidak Valid', 'Nominal minimal Rp 1.000 dan jumlah cetak 1–100 lembar.', 'warning');
      return;
    }
    generateVouchers({
      title: title.trim() || 'VOUCHER BELANJA',
      value: valNum,
      qty: qtyNum,
      minSpend: Math.max(0, Number(minSpend) || 0),
      expiry,
      prefix: prefix.trim().toUpperCase() || 'VCH',
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      showToast('Ukuran File Terlalu Besar', 'Maksimal ukuran logo voucher 1 MB.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setVoucherLogo(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExportVouchers = () => {
    exportSheetsToExcel(
      [
        {
          name: 'Daftar Voucher',
          data: filteredVouchers.map((v) => ({
            Kode_Voucher: v.code,
            Batch: v.batchId,
            Judul_Promo: v.title,
            Nominal: v.value,
            Min_Belanja: v.minSpend,
            Berlaku_Hingga: v.expiry,
            Status: v.status,
            Dipakai_Di_Faktur: v.usedInInvoice || '-',
          })),
        },
      ],
      `Voucher_Promo_${getTodayIsoDate()}.xlsx`
    );
    showToast('Ekspor Berhasil', 'Daftar voucher (.xlsx) telah diunduh.', 'success');
  };

  const activeCount = state.vouchers.filter((v) => v.status === 'Aktif').length;
  const usedCount = state.vouchers.filter((v) => v.status === 'Terpakai').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Voucher Barcode & Cetak Massal A3
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Generator voucher belanja ber-barcode unik · {activeCount} aktif · {usedCount} terpakai
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={a3SheetVouchers.length === 0}
            onClick={() => setShowA3Modal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak Massal Ukuran A3 ({a3SheetVouchers.length})
          </button>
          <button
            type="button"
            onClick={handleExportVouchers}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Ekspor Excel
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN: GENERATOR FORM */}
        <div className="lg:col-span-5">
          <form
            onSubmit={handleGenerate}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Ticket className="h-4 w-4 text-indigo-600" />
              <h2 className="font-display text-sm font-bold text-slate-900">
                Generator Batch Voucher Baru
              </h2>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Judul Promo Voucher</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Nominal Potongan (Rp)</label>
                <input
                  type="number"
                  required
                  min={1000}
                  step={500}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Jumlah Lembar (1–100)</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={100}
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Minimal Belanja (Rp)</label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={minSpend}
                  onChange={(e) => setMinSpend(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Prefix Kode</label>
                <input
                  type="text"
                  required
                  maxLength={8}
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs uppercase outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Tanggal Kedaluwarsa</label>
              <input
                type="date"
                required
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
            </div>

            {/* Optional Custom Logo */}
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs">
                  <ImageIcon className="h-4 w-4 text-slate-500" />
                  <div>
                    <div className="font-semibold text-slate-700">Logo Toko pada Voucher</div>
                    <div className="text-[11px] text-slate-500">
                      {state.voucherLogoName || 'Belum ada logo (opsional)'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Unggah
                  </button>
                  {state.voucherLogoUrl && (
                    <button
                      type="button"
                      onClick={() => setVoucherLogo(null, '')}
                      className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Buat Batch Voucher Sekarang
            </button>
          </form>
        </div>

        {/* RIGHT COLUMN: LIVE CARD PREVIEW + REGISTRY */}
        <div className="space-y-5 lg:col-span-7">
          {/* Live Rectangular Voucher Preview */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Pratinjau Desain Kartu Voucher
              </h2>
              <span className="text-[11px] text-slate-500">Format potong 92 × 48 mm (Grid A3 3×8)</span>
            </div>

            <div className="mx-auto flex max-w-lg overflow-hidden rounded-xl border border-slate-300 bg-white">
              {/* Left 38% Barcode Stub */}
              <div className="flex w-[38%] flex-col items-center justify-between border-r-2 border-dashed border-slate-300 bg-slate-50 p-3 text-center">
                <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                  SCAN DI KASIR
                </div>
                <div className="my-2 w-full">
                  <BarcodeSvg code={previewVoucher.code} className="h-11 w-full" />
                </div>
                <div className="font-mono-code text-[11px] font-bold text-slate-900">
                  {previewVoucher.code}
                </div>
              </div>

              {/* Right 62% Dark Slate Nominal Panel */}
              <div className="flex w-[62%] flex-col justify-between bg-slate-900 p-4 text-white">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-semibold tracking-wider text-indigo-300 uppercase">
                      RETAILPOS MINIMARKET
                    </div>
                    <div className="mt-0.5 font-display text-xs font-bold text-white">
                      {previewVoucher.title}
                    </div>
                  </div>
                  {state.voucherLogoUrl && (
                    <img
                      src={state.voucherLogoUrl}
                      alt="Logo Voucher"
                      className="h-7 w-7 rounded bg-white object-contain p-0.5"
                    />
                  )}
                </div>

                <div className="my-2">
                  <div className="font-display text-2xl font-extrabold tabular-nums text-white">
                    {formatRp(previewVoucher.value)}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-700 pt-2 text-[10px] text-slate-300">
                  <span>Min. belanja {formatRp(previewVoucher.minSpend)}</span>
                  <span className="font-mono-code">Exp: {previewVoucher.expiry}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Registry Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
              <span className="text-xs font-bold text-slate-800">
                Registri Kode Voucher ({filteredVouchers.length})
              </span>
              <select
                value={selectedBatch}
                onChange={(e) => setSelectedBatch(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
              >
                <option value="ALL">Semua Batch ({state.vouchers.length})</option>
                {batches.map((b) => (
                  <option key={b} value={b}>
                    Batch {b}
                  </option>
                ))}
              </select>
            </div>
            <div className="max-h-96 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 border-b border-slate-200 bg-white text-[11px] font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Kode Barcode</th>
                    <th className="px-4 py-2.5">Promo · Batch</th>
                    <th className="px-4 py-2.5 text-right">Nominal</th>
                    <th className="px-4 py-2.5">Berlaku</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredVouchers.map((v) => (
                    <tr key={v.code} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-2 font-mono-code font-semibold text-indigo-700">
                        {v.code}
                      </td>
                      <td className="px-4 py-2">
                        <div className="font-medium text-slate-800">{v.title}</div>
                        <div className="text-[11px] text-slate-400">
                          {v.batchId} · Min {formatRp(v.minSpend)}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-right font-mono-code font-semibold tabular-nums text-slate-900">
                        {formatRp(v.value)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 font-mono-code text-[11px] text-slate-600">
                        {v.expiry}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2">
                        {v.status === 'Aktif' ? (
                          <span className="font-semibold text-emerald-700">Aktif</span>
                        ) : (
                          <span className="text-slate-500">
                            Terpakai ({v.usedInInvoice || '-'})
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredVouchers.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        Belum ada voucher pada batch ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL: PREVIEW & CETAK MASSAL A3 (297 x 420 mm, 3x8 = 24 KARTU) */}
      {showA3Modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Pratinjau Lembar Cetak Massal A3 (297 × 420 mm · Grid 3 × 8)
                </h3>
                <p className="text-xs text-slate-500">
                  Menampilkan {a3SheetVouchers.length} kartu voucher siap potong. Gunakan ukuran kertas A3 saat dialog cetak terbuka.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    triggerPrint({
                      type: 'VOUCHER_A3',
                      vouchers: a3SheetVouchers,
                      logoUrl: state.voucherLogoUrl,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Cetak Lembar A3
                </button>
                <button
                  type="button"
                  onClick={() => setShowA3Modal(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto bg-slate-100 p-5">
              <div className="mx-auto grid max-w-4xl grid-cols-1 gap-3 rounded-lg bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-3">
                {a3SheetVouchers.map((v) => (
                  <div
                    key={v.code}
                    className="flex overflow-hidden rounded-md border border-dashed border-slate-400 bg-white"
                  >
                    <div className="flex w-[38%] flex-col items-center justify-center border-r border-dashed border-slate-300 bg-slate-50 p-2 text-center">
                      <BarcodeSvg code={v.code} className="h-8 w-full" />
                      <div className="mt-1 font-mono-code text-[9px] font-bold text-slate-900">
                        {v.code}
                      </div>
                    </div>
                    <div className="flex w-[62%] flex-col justify-between bg-slate-900 p-2.5 text-white">
                      <div className="flex items-start justify-between gap-1">
                        <div className="truncate text-[9px] font-bold text-indigo-300">{v.title}</div>
                        {state.voucherLogoUrl && (
                          <img
                            src={state.voucherLogoUrl}
                            alt="Logo"
                            className="h-4 w-4 shrink-0 rounded bg-white object-contain p-0.5"
                          />
                        )}
                      </div>
                      <div className="font-display text-sm font-extrabold tabular-nums">
                        {formatRp(v.value)}
                      </div>
                      <div className="text-[8px] text-slate-300">
                        Min {formatRp(v.minSpend)} · Exp {v.expiry}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
