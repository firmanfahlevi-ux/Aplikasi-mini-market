import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Plus, Printer, RefreshCw, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { exportSheetsToExcel, formatPeriodLabel, formatRp } from '../utils/format';
import { PinModal } from './PinModal';

export const MonthlySoTab: React.FC = () => {
  const {
    state,
    createMonthlySoSession,
    selectMonthlySoSession,
    updateMonthlySoLine,
    syncMonthlySoSnapshot,
    saveMonthlySoDraft,
    submitMonthlySoToChecker,
    verifyMonthlySoByChecker,
    approveMonthlySo,
    triggerPrint,
  } = useErp();

  const [periodInput, setPeriodInput] = useState('2026-11');
  const [catFilter, setCatFilter] = useState('Semua');
  const [ppnFilter, setPpnFilter] = useState('Semua');
  const [blindMode, setBlindMode] = useState(false);
  const [approvalPinOpen, setApprovalPinOpen] = useState(false);
  const [baSoPreviewOpen, setBaSoPreviewOpen] = useState(false);

  const activeSession =
    state.monthlySoSessions.find((s) => s.id === state.activeMonthlySoId) ||
    state.monthlySoSessions[0];

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(state.products.map((p) => p.kategori)))],
    [state.products]
  );

  const filteredLines = useMemo(() => {
    if (!activeSession) return [];
    return activeSession.lines.filter((l) => {
      const okCat = catFilter === 'Semua' || l.kategori === catFilter;
      const okPpn = ppnFilter === 'Semua' || l.statusPpn === ppnFilter;
      return okCat && okPpn;
    });
  }, [activeSession, catFilter, ppnFilter]);

  const kpis = useMemo(() => {
    let overage = 0;
    let shrinkage = 0;
    filteredLines.forEach((l) => {
      const v = (l.physicalQty - l.damagedQty - l.systemQty) * l.hpp;
      if (v > 0) overage += v;
      if (v < 0) shrinkage += Math.abs(v);
    });
    return { skuCount: filteredLines.length, overage, shrinkage, net: overage - shrinkage };
  }, [filteredLines]);

  if (!activeSession) return null;

  const isLocked = activeSession.status === 'Approved';

  const handleExportExcel = () => {
    exportSheetsToExcel(
      [
        {
          name: activeSession.id,
          data: activeSession.lines.map((l) => ({
            SKU: l.sku,
            Produk: l.nama,
            Kategori: l.kategori,
            Pajak: l.statusPpn,
            Stok_Sistem: l.systemQty,
            Fisik_Aktual: l.physicalQty,
            Rusak: l.damagedQty,
            Selisih_Qty: l.physicalQty - l.damagedQty - l.systemQty,
            HPP: l.hpp,
            Nilai_Selisih: (l.physicalQty - l.damagedQty - l.systemQty) * l.hpp,
          })),
        },
      ],
      `Kertas_Kerja_${activeSession.id}.xlsx`
    );
  };

  const varianceLines = activeSession.lines.filter(
    (l) => l.physicalQty - l.damagedQty !== l.systemQty || l.damagedQty > 0
  );

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs text-slate-500">
              Status: <strong className="text-slate-900">{activeSession.status}</strong> · Maker:{' '}
              {activeSession.maker} · Checker: {activeSession.checker} · Approver: {activeSession.approver}
            </p>
            <h2 className="font-display text-base font-bold text-slate-900 mt-0.5">
              Stock Opname Bulanan &amp; Berita Acara (BA-SO)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => createMonthlySoSession(periodInput)}
              className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Sesi SO Baru</span>
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={syncMonthlySoSnapshot}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Sync Snapshot</span>
            </button>
            <button
              type="button"
              onClick={() => setBaSoPreviewOpen(true)}
              className="px-3 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>Berita Acara (BA-SO)</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Ekspor (.xlsx)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end">
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Periode Baru</label>
            <input
              type="month"
              value={periodInput}
              onChange={(e) => setPeriodInput(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono-code font-semibold"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Sesi Batch SO</label>
            <select
              value={activeSession.id}
              onChange={(e) => selectMonthlySoSession(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
            >
              {state.monthlySoSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id} ({s.period} · {s.status})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Kategori</label>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Status Pajak</label>
            <select
              value={ppnFilter}
              onChange={(e) => setPpnFilter(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
            >
              <option value="Semua">Semua (BKP &amp; Non-BKP)</option>
              <option value="BKP">BKP (PPN 11%)</option>
              <option value="Non-BKP">Non-BKP</option>
            </select>
          </div>
          <div>
            <label className="inline-flex items-center gap-2 cursor-pointer select-none bg-slate-50 border border-slate-300 px-3 py-2 rounded-lg w-full font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={blindMode}
                onChange={(e) => setBlindMode(e.target.checked)}
                className="rounded accent-slate-900"
              />
              <span>Mode Blind Count</span>
            </label>
          </div>
        </div>
      </div>

      {/* 4 KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-slate-500">Total Item Dihitung</p>
          <p className="text-xl font-bold font-mono-code text-slate-900 mt-1">{kpis.skuCount} SKU</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-slate-500">Selisih Lebih (Gain)</p>
          <p className="text-xl font-bold font-mono-code text-emerald-700 mt-1">{formatRp(kpis.overage)}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-slate-500">Selisih Kurang &amp; Rusak</p>
          <p className="text-xl font-bold font-mono-code text-rose-600 mt-1">− {formatRp(kpis.shrinkage)}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-slate-500">Dampak Bersih Persediaan</p>
          <p className="text-xl font-bold font-mono-code text-slate-900 mt-1">{formatRp(kpis.net)}</p>
        </div>
      </div>

      {/* Tally Table & Approval Bar */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-slate-500">
                <th className="py-2.5 px-3 font-semibold">SKU &amp; Produk</th>
                <th className="py-2.5 px-3 font-semibold text-center">Pajak</th>
                <th className="py-2.5 px-3 font-semibold text-right">Stok Sistem</th>
                <th className="py-2.5 px-3 font-semibold text-center">Fisik Aktual</th>
                <th className="py-2.5 px-3 font-semibold text-center">Rusak / Exp</th>
                <th className="py-2.5 px-3 font-semibold text-right">Selisih Qty</th>
                <th className="py-2.5 px-3 font-semibold text-right">Selisih (%)</th>
                <th className="py-2.5 px-3 font-semibold text-right">Nilai Selisih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLines.map((line) => {
                const variance = line.physicalQty - line.damagedQty - line.systemQty;
                const valDiff = variance * line.hpp;
                const pct = line.systemQty > 0 ? ((variance / line.systemQty) * 100).toFixed(1) : '0.0';
                return (
                  <tr key={line.sku} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3">
                      <p className="font-semibold text-slate-900">{line.nama}</p>
                      <p className="font-mono-code text-[11px] text-slate-400">{line.sku}</p>
                    </td>
                    <td className="py-2.5 px-3 text-center text-slate-600">{line.statusPpn}</td>
                    <td className="py-2.5 px-3 text-right font-mono-code">
                      {blindMode ? '•••' : line.systemQty}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        value={line.physicalQty}
                        onChange={(e) =>
                          updateMonthlySoLine(line.sku, 'physicalQty', Number(e.target.value) || 0)
                        }
                        className="w-20 text-center px-2 py-1 bg-slate-50 border border-slate-300 rounded-md font-mono-code font-bold disabled:opacity-60"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        value={line.damagedQty}
                        onChange={(e) =>
                          updateMonthlySoLine(line.sku, 'damagedQty', Number(e.target.value) || 0)
                        }
                        className="w-16 text-center px-2 py-1 bg-rose-50/50 border border-rose-200 rounded-md font-mono-code font-bold text-rose-700 disabled:opacity-60"
                      />
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono-code font-bold ${
                        variance < 0 ? 'text-rose-600' : variance > 0 ? 'text-emerald-700' : 'text-slate-600'
                      }`}
                    >
                      {blindMode ? '—' : variance}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-code">{blindMode ? '—' : `${pct}%`}</td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono-code font-bold ${
                        valDiff < 0 ? 'text-rose-600' : valDiff > 0 ? 'text-emerald-700' : 'text-slate-700'
                      }`}
                    >
                      {blindMode ? '—' : formatRp(valDiff)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <p className="text-slate-500">
            Alur Persetujuan: <strong>1. Maker (Draf/Ajukan)</strong> → <strong>2. Checker (Verifikasi)</strong> →{' '}
            <strong>3. Approver (PIN Posting Jurnal)</strong>
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isLocked}
              onClick={saveMonthlySoDraft}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 font-semibold rounded-lg cursor-pointer"
            >
              Simpan Draf
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={submitMonthlySoToChecker}
              className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 font-semibold rounded-lg cursor-pointer"
            >
              Ajukan ke Checker
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={verifyMonthlySoByChecker}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer"
            >
              Verifikasi (Checker)
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => setApprovalPinOpen(true)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer"
            >
              Setujui &amp; Posting Jurnal (PIN)
            </button>
          </div>
        </div>
      </div>

      {/* History Archive */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
        <h3 className="font-display text-sm font-bold text-slate-900">Arsip Sesi Stock Opname Bulanan</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-slate-500">
                <th className="py-2 px-3 font-semibold">ID Sesi</th>
                <th className="py-2 px-3 font-semibold">Periode</th>
                <th className="py-2 px-3 font-semibold">Maker</th>
                <th className="py-2 px-3 font-semibold">Checker</th>
                <th className="py-2 px-3 font-semibold">Approver</th>
                <th className="py-2 px-3 font-semibold text-right">Dampak Bersih</th>
                <th className="py-2 px-3 font-semibold text-center">Status</th>
                <th className="py-2 px-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.monthlySoSessions.map((s) => {
                const net = s.lines.reduce(
                  (acc, l) => acc + (l.physicalQty - l.damagedQty - l.systemQty) * l.hpp,
                  0
                );
                return (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-mono-code font-bold text-slate-900">{s.id}</td>
                    <td className="py-2 px-3 font-mono-code">{s.period}</td>
                    <td className="py-2 px-3">{s.maker}</td>
                    <td className="py-2 px-3">{s.checker}</td>
                    <td className="py-2 px-3">{s.approver}</td>
                    <td className="py-2 px-3 text-right font-mono-code font-bold">{formatRp(net)}</td>
                    <td className="py-2 px-3 text-center font-semibold text-slate-700">{s.status}</td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => selectMonthlySoSession(s.id)}
                        className="text-emerald-700 font-semibold hover:underline cursor-pointer"
                      >
                        Buka
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Approval PIN Modal */}
      <PinModal
        open={approvalPinOpen}
        minRole="APPROVER"
        title={`Approval Final ${activeSession.id}`}
        description="Masukkan PIN Manajer / Approver untuk mengunci sesi, memperbarui stok, dan memposting jurnal."
        onClose={() => setApprovalPinOpen(false)}
        onAuthorized={(approver) => approveMonthlySo(approver)}
      />

      {/* BA-SO Preview Modal */}
      {baSoPreviewOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 border border-slate-200 shadow-xl space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display font-bold text-slate-900 text-base">
                Pratinjau Berita Acara Stock Opname (BA-SO)
              </h3>
              <button
                type="button"
                onClick={() => setBaSoPreviewOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 bg-white border border-slate-200 rounded-lg space-y-4 text-xs">
              <div className="text-center border-b-2 border-slate-900 pb-3">
                <p className="text-[11px] font-semibold text-slate-500">Dokumen Pengendalian Persediaan Internal</p>
                <h4 className="font-display text-base font-bold uppercase mt-0.5">
                  BERITA ACARA STOCK OPNAME BULANAN (BA-SO)
                </h4>
                <p className="text-[11px] text-slate-600 mt-1">
                  Periode: {formatPeriodLabel(activeSession.period)} · Sesi: {activeSession.id} · Outlet:{' '}
                  {state.currentOutlet}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div>
                  <span className="text-[10px] text-slate-500 block">Selisih Lebih (Gain)</span>
                  <span className="font-mono-code font-bold text-emerald-700">{formatRp(kpis.overage)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Selisih Kurang &amp; Rusak</span>
                  <span className="font-mono-code font-bold text-rose-700">− {formatRp(kpis.shrinkage)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Dampak Bersih</span>
                  <span className="font-mono-code font-bold text-slate-900">{formatRp(kpis.net)}</span>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-300 text-[11px]">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 p-1.5 text-left">SKU / Produk</th>
                    <th className="border border-slate-300 p-1.5 text-right">Sistem</th>
                    <th className="border border-slate-300 p-1.5 text-right">Fisik</th>
                    <th className="border border-slate-300 p-1.5 text-right">Rusak</th>
                    <th className="border border-slate-300 p-1.5 text-right">Selisih</th>
                    <th className="border border-slate-300 p-1.5 text-right">Nilai</th>
                  </tr>
                </thead>
                <tbody>
                  {varianceLines.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="border border-slate-300 p-3 text-center text-slate-500">
                        Tidak ada selisih fisik pada sesi ini.
                      </td>
                    </tr>
                  ) : (
                    varianceLines.map((l) => {
                      const diff = l.physicalQty - l.damagedQty - l.systemQty;
                      return (
                        <tr key={l.sku}>
                          <td className="border border-slate-300 p-1.5">{l.sku} — {l.nama}</td>
                          <td className="border border-slate-300 p-1.5 text-right font-mono-code">{l.systemQty}</td>
                          <td className="border border-slate-300 p-1.5 text-right font-mono-code">{l.physicalQty}</td>
                          <td className="border border-slate-300 p-1.5 text-right font-mono-code">{l.damagedQty}</td>
                          <td className="border border-slate-300 p-1.5 text-right font-mono-code font-bold">{diff}</td>
                          <td className="border border-slate-300 p-1.5 text-right font-mono-code font-bold">
                            {formatRp(diff * l.hpp)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>

              <div className="grid grid-cols-3 gap-4 pt-6 text-center">
                <div className="space-y-8">
                  <p className="font-bold">Pelaksana (Maker)</p>
                  <p className="border-t border-slate-400 pt-1">{activeSession.maker}</p>
                </div>
                <div className="space-y-8">
                  <p className="font-bold">Pemeriksa (Checker)</p>
                  <p className="border-t border-slate-400 pt-1">{activeSession.checker}</p>
                </div>
                <div className="space-y-8">
                  <p className="font-bold">Menyetujui (Approver)</p>
                  <p className="border-t border-slate-400 pt-1">{activeSession.approver}</p>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  triggerPrint({ type: 'BA_SO', session: activeSession, outlet: state.currentOutlet })
                }
                className="flex-1 py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak / Simpan PDF BA-SO</span>
              </button>
              <button
                type="button"
                onClick={() => setBaSoPreviewOpen(false)}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
