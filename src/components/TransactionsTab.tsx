import React, { useMemo, useState } from 'react';
import { CalendarRange, FileSpreadsheet, FileText, MessageCircle, Printer, Search } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { TransactionRecord } from '../types/erp';
import { exportSheetsToExcel, formatPeriodLabel, formatRp } from '../utils/format';
import { PinModal } from './PinModal';
import { WhatsAppReceiptSection } from './WhatsAppReceiptSection';

export const TransactionsTab: React.FC = () => {
  const { state, voidTransaction, triggerPrint } = useErp();

  const [filterMonth, setFilterMonth] = useState('2026-11');
  const [searchTerm, setSearchTerm] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [voidTarget, setVoidTarget] = useState<string | null>(null);
  const [detailTrx, setDetailTrx] = useState<TransactionRecord | null>(null);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return state.transactions.filter((t) => {
      const okMonth = !filterMonth || t.tanggal.startsWith(filterMonth);
      const okMethod = methodFilter === 'ALL' || t.metodeBayar === methodFilter;
      const okSearch =
        !q ||
        t.noFaktur.toLowerCase().includes(q) ||
        t.kasir.toLowerCase().includes(q) ||
        (t.voucherCode || '').toLowerCase().includes(q);
      return okMonth && okMethod && okSearch;
    });
  }, [state.transactions, filterMonth, methodFilter, searchTerm]);

  const stats = useMemo(() => {
    const valid = filteredRows.filter((t) => t.status !== 'Void');
    const voided = filteredRows.filter((t) => t.status === 'Void');
    const totalNominal = valid.reduce((s, t) => s + t.grandTotal, 0);
    const totalPpn = valid.reduce((s, t) => s + (t.ppn || 0), 0);
    const voucherRows = valid.filter((t) => t.voucherCode);
    const voucherVal = voucherRows.reduce((s, t) => s + (t.voucherDiscount || 0), 0);
    return {
      totalCount: filteredRows.length,
      validCount: valid.length,
      voidCount: voided.length,
      totalNominal,
      totalPpn,
      voucherCount: voucherRows.length,
      voucherVal,
      voucherCodes: voucherRows.map((v) => v.voucherCode).join(', '),
    };
  }, [filteredRows]);

  const handleExportExcel = () => {
    exportSheetsToExcel(
      [
        {
          name: 'Riwayat_Transaksi',
          data: filteredRows.map((t) => ({
            No_Faktur: t.noFaktur,
            Tanggal: t.tanggal,
            Outlet: t.outlet,
            Kasir: t.kasir,
            Metode: t.metodeBayar,
            Voucher: t.voucherCode || '-',
            Subtotal: t.subtotal,
            Diskon: t.diskon,
            PPN: t.ppn,
            Biaya_Layanan: t.adminFee,
            Grand_Total: t.grandTotal,
            Status: t.status,
            Otorisasi: t.approvedBy,
          })),
        },
      ],
      `Riwayat_Transaksi_${filterMonth || 'Semua'}.xlsx`
    );
  };

  return (
    <div className="space-y-6">
      {/* Filter & Export Header */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
            <CalendarRange className="w-4 h-4 text-emerald-600" />
            <span>Laporan &amp; Riwayat Transaksi Bulanan</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Periode aktif: {formatPeriodLabel(filterMonth)} · Pembatalan (Void) membalik jurnal secara seimbang dengan PIN Supervisor/Manajer.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="month"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono-code font-semibold text-slate-900"
          />
          <button
            type="button"
            onClick={() =>
              triggerPrint({
                type: 'TRX_MONTHLY',
                period: filterMonth,
                outlet: state.currentOutlet,
                rows: filteredRows,
              })
            }
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>Cetak PDF Bulan Ini</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Unduh Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 text-xs">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-slate-500 font-medium">Jumlah Transaksi</p>
          <p className="text-xl font-bold font-mono-code text-slate-900 mt-1">
            {stats.totalCount} Transaksi
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {stats.validCount} Selesai · {stats.voidCount} Void
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-slate-500 font-medium">Nominal Transaksi Valid</p>
          <p className="text-xl font-bold font-mono-code text-emerald-700 mt-1">
            {formatRp(stats.totalNominal)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 font-mono-code">
            Termasuk PPN: {formatRp(stats.totalPpn)}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-slate-500 font-medium">Voucher Terpakai</p>
          <p className="text-xl font-bold font-mono-code text-slate-900 mt-1">
            {stats.voucherCount} Voucher
          </p>
          <p className="text-[11px] text-emerald-700 font-mono-code font-semibold mt-0.5">
            Total Potongan: {formatRp(stats.voucherVal)}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-slate-500 font-medium">Kode Voucher Dipakai</p>
          <p className="text-xs font-bold font-mono-code text-slate-800 mt-2 break-words">
            {stats.voucherCodes || 'Belum ada pemakaian voucher'}
          </p>
        </div>
      </div>

      {/* Table Section */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari faktur, kasir, voucher..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              />
            </div>
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium"
            >
              <option value="ALL">Semua Metode Bayar</option>
              <option value="TUNAI">Tunai</option>
              <option value="QRIS">QRIS</option>
              <option value="EDC">EDC</option>
              <option value="EWALLET">E-Wallet</option>
              <option value="PIUTANG_INSTANSI">Piutang Instansi</option>
            </select>
          </div>
          <span className="text-xs font-mono-code text-slate-500">
            {stats.validCount} Faktur Valid · {formatRp(stats.totalNominal)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-slate-500">
                <th className="py-2.5 px-3 font-semibold">No. Faktur</th>
                <th className="py-2.5 px-3 font-semibold">Tanggal</th>
                <th className="py-2.5 px-3 font-semibold">Kasir</th>
                <th className="py-2.5 px-3 font-semibold">Metode</th>
                <th className="py-2.5 px-3 font-semibold">Voucher</th>
                <th className="py-2.5 px-3 font-semibold text-right">PPN</th>
                <th className="py-2.5 px-3 font-semibold text-right">Grand Total</th>
                <th className="py-2.5 px-3 font-semibold text-center">Status</th>
                <th className="py-2.5 px-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    Tidak ada transaksi ditemukan pada periode dan filter ini.
                  </td>
                </tr>
              ) : (
                filteredRows.map((trx) => {
                  const isVoid = trx.status === 'Void';
                  return (
                    <tr
                      key={trx.noFaktur}
                      className={`hover:bg-slate-50 ${isVoid ? 'bg-rose-50/40 text-slate-400' : ''}`}
                    >
                      <td className="py-2.5 px-3 font-mono-code font-semibold">
                        <button
                          type="button"
                          onClick={() => setDetailTrx(trx)}
                          className="text-emerald-700 hover:underline cursor-pointer"
                        >
                          {trx.noFaktur}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 font-mono-code text-[11px]">{trx.tanggal}</td>
                      <td className="py-2.5 px-3">{trx.kasir}</td>
                      <td className="py-2.5 px-3 font-medium">{trx.metodeBayar}</td>
                      <td className="py-2.5 px-3 font-mono-code text-[11px]">
                        {trx.voucherCode
                          ? `${trx.voucherCode} (−${formatRp(trx.voucherDiscount || 0)})`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-code">{formatRp(trx.ppn)}</td>
                      <td className="py-2.5 px-3 text-right font-mono-code font-bold text-slate-900">
                        {formatRp(trx.grandTotal)}
                      </td>
                      <td className="py-2.5 px-3 text-center font-semibold">
                        <span className={isVoid ? 'text-rose-600' : 'text-emerald-700'}>
                          {trx.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => setDetailTrx(trx)}
                          title="Kirim struk via WhatsApp"
                          className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WA</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDetailTrx(trx)}
                          className="text-slate-700 hover:text-slate-950 font-semibold cursor-pointer"
                        >
                          Detail
                        </button>
                        {!isVoid && (
                          <button
                            type="button"
                            onClick={() => setVoidTarget(trx.noFaktur)}
                            className="text-rose-600 hover:text-rose-800 font-semibold cursor-pointer"
                          >
                            Void
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Void PIN Modal */}
      <PinModal
        open={Boolean(voidTarget)}
        title={`Otorisasi Pembatalan (Void) ${voidTarget || ''}`}
        description="Pembatalan akan mengembalikan stok, memulihkan voucher/poin, dan memposting jurnal pembalik."
        onClose={() => setVoidTarget(null)}
        onAuthorized={(approver) => {
          if (voidTarget) voidTransaction(voidTarget, approver);
        }}
      />

      {/* Detail & Reprint Receipt Modal */}
      {detailTrx && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full max-h-[92vh] overflow-y-auto p-5 border border-slate-200 shadow-xl space-y-4">
            <div className="p-4 bg-white text-slate-900 font-mono-code text-xs space-y-2 border border-dashed border-slate-300 rounded-lg">
              <div className="text-center border-b border-dashed border-slate-300 pb-2">
                <p className="font-bold text-sm">RETAILPOS MINIMARKET</p>
                <p className="text-[11px]">{detailTrx.outlet} — Jakarta Selatan</p>
              </div>
              <div className="text-[11px] space-y-0.5 border-b border-dashed border-slate-300 pb-2">
                <div className="flex justify-between"><span>No. Faktur:</span><span className="font-bold">{detailTrx.noFaktur}</span></div>
                <div className="flex justify-between"><span>Tanggal:</span><span>{detailTrx.tanggal}</span></div>
                <div className="flex justify-between"><span>Kasir:</span><span>{detailTrx.kasir}</span></div>
                <div className="flex justify-between"><span>Status:</span><span className="font-bold">{detailTrx.status}</span></div>
              </div>
              <div className="space-y-1 border-b border-dashed border-slate-300 pb-2">
                {detailTrx.items.map((item) => (
                  <div key={item.sku} className="flex justify-between gap-2">
                    <span className="truncate">{item.nama} x{item.qty}</span>
                    <span className="shrink-0">{formatRp(item.harga * item.qty)}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between"><span>Subtotal:</span><span>{formatRp(detailTrx.subtotal)}</span></div>
                <div className="flex justify-between"><span>Diskon:</span><span>− {formatRp(detailTrx.diskon)}</span></div>
                {(detailTrx.voucherDiscount || 0) > 0 && (
                  <div className="flex justify-between"><span>Voucher ({detailTrx.voucherCode}):</span><span>− {formatRp(detailTrx.voucherDiscount || 0)}</span></div>
                )}
                <div className="flex justify-between"><span>PPN (11%):</span><span>{formatRp(detailTrx.ppn)}</span></div>
                <div className="flex justify-between font-bold text-sm pt-1 border-t border-slate-300">
                  <span>TOTAL:</span><span>{formatRp(detailTrx.grandTotal)}</span>
                </div>
              </div>
            </div>

            <WhatsAppReceiptSection trx={detailTrx} />

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => triggerPrint({ type: 'RECEIPT', trx: detailTrx })}
                className="flex-1 py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Ulang Struk</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailTrx(null)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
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
