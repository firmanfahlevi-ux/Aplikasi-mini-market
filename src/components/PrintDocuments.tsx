import React from 'react';
import { useErp } from '../context/ErpContext';
import { computeLedgerBalances, formatPeriodLabel, formatRp } from '../utils/format';
import { BarcodeSvg } from './BarcodeSvg';

export const PrintDocuments: React.FC = () => {
  const { printPayload, state } = useErp();

  if (!printPayload) return null;

  if (printPayload.type === 'RECEIPT') {
    const { trx } = printPayload;
    return (
      <div id="active-print-root" className="hidden print:block p-4 max-w-[80mm] mx-auto font-mono-code text-[11px] text-slate-950">
        <div className="text-center border-b border-dashed border-slate-400 pb-2 mb-2">
          <p className="font-bold text-sm">RETAILPOS MINIMARKET</p>
          <p>{trx.outlet} — Jakarta Selatan</p>
          <p className="text-[10px]">NPWP: 01.234.567.8-012.000</p>
        </div>
        <div className="space-y-0.5 border-b border-dashed border-slate-400 pb-2 mb-2">
          <div className="flex justify-between"><span>No. Faktur:</span><span className="font-bold">{trx.noFaktur}</span></div>
          <div className="flex justify-between"><span>Tanggal:</span><span>{trx.tanggal}</span></div>
          <div className="flex justify-between"><span>Kasir:</span><span>{trx.kasir}</span></div>
          <div className="flex justify-between"><span>Metode:</span><span>{trx.metodeBayar}</span></div>
          {trx.customerName && (
            <div className="flex justify-between"><span>Member:</span><span>{trx.customerName}</span></div>
          )}
        </div>
        <div className="space-y-1 border-b border-dashed border-slate-400 pb-2 mb-2">
          {trx.items.map((item) => (
            <div key={item.sku} className="flex justify-between gap-2">
              <span className="truncate">{item.nama} x{item.qty}</span>
              <span className="shrink-0">{formatRp(item.harga * item.qty)}</span>
            </div>
          ))}
        </div>
        <div className="space-y-0.5">
          <div className="flex justify-between"><span>Subtotal:</span><span>{formatRp(trx.subtotal)}</span></div>
          {(trx.diskon || 0) > 0 && (
            <div className="flex justify-between"><span>Diskon:</span><span>- {formatRp(trx.diskon)}</span></div>
          )}
          {(trx.voucherDiscount || 0) > 0 && (
            <div className="flex justify-between"><span>Voucher ({trx.voucherCode}):</span><span>- {formatRp(trx.voucherDiscount || 0)}</span></div>
          )}
          {(trx.pointDiscount || 0) > 0 && (
            <div className="flex justify-between"><span>Tukar Poin ({trx.pointsRedeemed}):</span><span>- {formatRp(trx.pointDiscount || 0)}</span></div>
          )}
          <div className="flex justify-between"><span>PPN (11% BKP):</span><span>{formatRp(trx.ppn)}</span></div>
          {(trx.adminFee || 0) > 0 && (
            <div className="flex justify-between"><span>Biaya Layanan:</span><span>{formatRp(trx.adminFee)}</span></div>
          )}
          <div className="flex justify-between font-bold text-xs border-t border-slate-400 pt-1 mt-1">
            <span>TOTAL:</span><span>{formatRp(trx.grandTotal)}</span>
          </div>
          <div className="flex justify-between"><span>Bayar:</span><span>{formatRp(trx.paidAmount ?? trx.grandTotal)}</span></div>
          <div className="flex justify-between"><span>Kembali:</span><span>{formatRp(trx.changeAmount || 0)}</span></div>
          {trx.customerName && (
            <div className="border-t border-dashed border-slate-400 pt-1 mt-1 text-[10px]">
              <div className="flex justify-between"><span>Poin Diperoleh:</span><span>+{trx.pointsEarned || 0} Poin</span></div>
              <div className="flex justify-between"><span>Saldo Poin Akhir:</span><span>{trx.pointsBalanceAfter ?? 0} Poin</span></div>
            </div>
          )}
        </div>
        <div className="text-center text-[10px] border-t border-dashed border-slate-400 pt-2 mt-2">
          <p>Terima kasih atas kunjungan Anda.</p>
          <p>Barang yang sudah dibeli tidak dapat ditukar kecuali cacat produksi.</p>
        </div>
      </div>
    );
  }

  if (printPayload.type === 'BA_SO') {
    const { session, outlet } = printPayload;
    const varianceLines = session.lines.filter(
      (l) => l.physicalQty - l.damagedQty !== l.systemQty || l.damagedQty > 0
    );
    let overage = 0;
    let shrinkage = 0;
    varianceLines.forEach((l) => {
      const v = (l.physicalQty - l.damagedQty - l.systemQty) * l.hpp;
      if (v > 0) overage += v;
      if (v < 0) shrinkage += Math.abs(v);
    });

    return (
      <div id="active-print-root" className="hidden print:block p-6 text-xs text-slate-950 space-y-4">
        <div className="text-center border-b-2 border-slate-900 pb-3">
          <p className="text-[11px] font-semibold text-slate-600">Dokumen Pengendalian Persediaan Internal</p>
          <h1 className="text-lg font-bold uppercase mt-0.5">BERITA ACARA STOCK OPNAME BULANAN (BA-SO)</h1>
          <p className="text-[11px] text-slate-600 mt-1">
            Periode: {formatPeriodLabel(session.period)} · Sesi: {session.id} · Outlet: {outlet}
          </p>
        </div>
        <p className="leading-relaxed">
          Pada hari ini telah dilaksanakan pemeriksaan fisik persediaan barang dagang secara berkala bulanan dengan metode penilaian Moving Average HPP.
        </p>
        <div className="grid grid-cols-3 gap-3 border border-slate-300 p-3">
          <div><span className="text-[10px] block text-slate-500">Selisih Lebih (Gain)</span><strong className="font-mono-code">{formatRp(overage)}</strong></div>
          <div><span className="text-[10px] block text-slate-500">Selisih Kurang &amp; Rusak</span><strong className="font-mono-code">-{formatRp(shrinkage)}</strong></div>
          <div><span className="text-[10px] block text-slate-500">Dampak Bersih Persediaan</span><strong className="font-mono-code">{formatRp(overage - shrinkage)}</strong></div>
        </div>
        <table className="w-full border-collapse border border-slate-400 text-[11px]">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-400 p-1.5 text-left">SKU / Produk</th>
              <th className="border border-slate-400 p-1.5 text-right">Sistem</th>
              <th className="border border-slate-400 p-1.5 text-right">Fisik</th>
              <th className="border border-slate-400 p-1.5 text-right">Rusak</th>
              <th className="border border-slate-400 p-1.5 text-right">Selisih</th>
              <th className="border border-slate-400 p-1.5 text-right">Nilai (Rp)</th>
            </tr>
          </thead>
          <tbody>
            {varianceLines.length === 0 ? (
              <tr>
                <td colSpan={6} className="border border-slate-400 p-3 text-center text-slate-500">
                  Tidak ada selisih fisik pada sesi ini.
                </td>
              </tr>
            ) : (
              varianceLines.map((l) => {
                const diff = l.physicalQty - l.damagedQty - l.systemQty;
                return (
                  <tr key={l.sku}>
                    <td className="border border-slate-400 p-1.5">{l.sku} — {l.nama}</td>
                    <td className="border border-slate-400 p-1.5 text-right font-mono-code">{l.systemQty}</td>
                    <td className="border border-slate-400 p-1.5 text-right font-mono-code">{l.physicalQty}</td>
                    <td className="border border-slate-400 p-1.5 text-right font-mono-code">{l.damagedQty}</td>
                    <td className="border border-slate-400 p-1.5 text-right font-mono-code font-bold">{diff}</td>
                    <td className="border border-slate-400 p-1.5 text-right font-mono-code font-bold">{formatRp(diff * l.hpp)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        <div className="grid grid-cols-3 gap-6 pt-10 text-center">
          <div className="space-y-12"><p className="font-bold">Pelaksana (Maker)</p><p className="border-t border-slate-500 pt-1">{session.maker}</p></div>
          <div className="space-y-12"><p className="font-bold">Pemeriksa (Checker)</p><p className="border-t border-slate-500 pt-1">{session.checker}</p></div>
          <div className="space-y-12"><p className="font-bold">Menyetujui (Approver)</p><p className="border-t border-slate-500 pt-1">{session.approver}</p></div>
        </div>
      </div>
    );
  }

  if (printPayload.type === 'CORP_BILL') {
    const { instansi, period, rows, employees, preparedBy } = printPayload;
    const activeRows = rows.filter((r) => r.status !== 'Void');
    const totalAll = activeRows.reduce((s, r) => s + r.amount, 0);
    const totalUnpaid = activeRows.filter((r) => r.status === 'Belum Lunas').reduce((s, r) => s + r.amount, 0);

    const empSummary = employees.map((emp) => {
      const empRows = activeRows.filter((r) => r.empId === emp.id);
      const total = empRows.reduce((s, r) => s + r.amount, 0);
      const unpaid = empRows.filter((r) => r.status === 'Belum Lunas').reduce((s, r) => s + r.amount, 0);
      return { emp, count: empRows.length, total, status: empRows.length === 0 ? '-' : unpaid > 0 ? 'Belum Lunas' : 'Lunas' };
    }).filter((x) => x.count > 0);

    return (
      <div id="active-print-root" className="hidden print:block p-6 text-xs text-slate-950 space-y-4">
        <div className="flex justify-between items-start border-b-2 border-slate-900 pb-3">
          <div>
            <p className="text-[11px] font-semibold">Surat Tagihan &amp; Rekapitulasi Potong Gaji</p>
            <h1 className="text-base font-bold uppercase mt-0.5">RETAILPOS MINIMARKET — TAGIHAN PIUTANG INSTANSI</h1>
            <p className="text-[11px] text-slate-600">Jl. Raya Pasar Minggu No. 88, Jakarta Selatan · NPWP: 01.234.567.8-012.000</p>
          </div>
          <div className="text-right font-mono-code text-[11px]">
            <p className="font-bold">INV-INST/{period.replace('-', '')}/{instansi.id}</p>
            <p>Periode: {formatPeriodLabel(period)}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 border border-slate-300 p-3">
          <div>
            <p className="text-[10px] text-slate-500">Kepada Yth. Bagian Keuangan / HRD:</p>
            <p className="font-bold text-sm">{instansi.nama}</p>
            <p className="text-[11px] text-slate-600">PIC: {instansi.pic}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-slate-500">Total Tagihan Belum Lunas:</p>
            <p className="font-mono-code font-bold text-base">{formatRp(totalUnpaid)}</p>
            <p className="text-[11px] text-slate-500">Total Belanja Periode: {formatRp(totalAll)}</p>
          </div>
        </div>
        <div>
          <p className="font-bold mb-1.5">A. Rekapitulasi Tagihan Per Karyawan (Daftar Potong Gaji)</p>
          <table className="w-full border-collapse border border-slate-400 text-[11px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 p-1.5 text-left">NIP</th>
                <th className="border border-slate-400 p-1.5 text-left">Nama Karyawan</th>
                <th className="border border-slate-400 p-1.5 text-center">Jml Transaksi</th>
                <th className="border border-slate-400 p-1.5 text-right">Total Tagihan</th>
                <th className="border border-slate-400 p-1.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              {empSummary.map((row) => (
                <tr key={row.emp.id}>
                  <td className="border border-slate-400 p-1.5 font-mono-code">{row.emp.nip}</td>
                  <td className="border border-slate-400 p-1.5">{row.emp.nama}</td>
                  <td className="border border-slate-400 p-1.5 text-center font-mono-code">{row.count}</td>
                  <td className="border border-slate-400 p-1.5 text-right font-mono-code font-bold">{formatRp(row.total)}</td>
                  <td className="border border-slate-400 p-1.5 text-center">{row.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <p className="font-bold mb-1.5">B. Rincian Transaksi &amp; Daftar Barang Belanja Karyawan</p>
          <table className="w-full border-collapse border border-slate-400 text-[11px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 p-1.5 text-left">No. Faktur</th>
                <th className="border border-slate-400 p-1.5 text-left">Tanggal</th>
                <th className="border border-slate-400 p-1.5 text-left">Karyawan</th>
                <th className="border border-slate-400 p-1.5 text-left">Rincian Item</th>
                <th className="border border-slate-400 p-1.5 text-right">Nominal</th>
              </tr>
            </thead>
            <tbody>
              {activeRows.map((r) => (
                <tr key={r.id}>
                  <td className="border border-slate-400 p-1.5 font-mono-code">{r.noFaktur}</td>
                  <td className="border border-slate-400 p-1.5 font-mono-code">{r.tanggal}</td>
                  <td className="border border-slate-400 p-1.5">{r.empName} ({r.empNip})</td>
                  <td className="border border-slate-400 p-1.5">{r.itemsSummary}</td>
                  <td className="border border-slate-400 p-1.5 text-right font-mono-code font-bold">{formatRp(r.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid grid-cols-2 gap-8 pt-10 text-center">
          <div className="space-y-12"><p className="font-bold">Disiapkan Oleh (Admin Keuangan)</p><p className="border-t border-slate-500 pt-1">{preparedBy}</p></div>
          <div className="space-y-12"><p className="font-bold">Diterima &amp; Diverifikasi (HRD / Keuangan)</p><p className="border-t border-slate-500 pt-1">{instansi.pic}</p></div>
        </div>
      </div>
    );
  }

  if (printPayload.type === 'TRX_MONTHLY') {
    const { period, outlet, rows } = printPayload;
    const valid = rows.filter((r) => r.status !== 'Void');
    const total = valid.reduce((s, r) => s + r.grandTotal, 0);
    return (
      <div id="active-print-root" className="hidden print:block p-6 text-xs text-slate-950 space-y-4">
        <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-end">
          <div>
            <h1 className="text-base font-bold uppercase">LAPORAN TRANSAKSI PENJUALAN BULANAN</h1>
            <p className="text-[11px] text-slate-600">Periode: {formatPeriodLabel(period)} · Outlet: {outlet}</p>
          </div>
          <div className="text-right font-mono-code">
            <p className="font-bold">Total Selesai: {formatRp(total)}</p>
            <p className="text-[11px]">{valid.length} Faktur Valid</p>
          </div>
        </div>
        <table className="w-full border-collapse border border-slate-400 text-[11px]">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-400 p-1.5 text-left">No. Faktur</th>
              <th className="border border-slate-400 p-1.5 text-left">Tanggal</th>
              <th className="border border-slate-400 p-1.5 text-left">Kasir</th>
              <th className="border border-slate-400 p-1.5 text-left">Metode</th>
              <th className="border border-slate-400 p-1.5 text-right">PPN</th>
              <th className="border border-slate-400 p-1.5 text-right">Grand Total</th>
              <th className="border border-slate-400 p-1.5 text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.noFaktur}>
                <td className="border border-slate-400 p-1.5 font-mono-code">{r.noFaktur}</td>
                <td className="border border-slate-400 p-1.5 font-mono-code">{r.tanggal}</td>
                <td className="border border-slate-400 p-1.5">{r.kasir}</td>
                <td className="border border-slate-400 p-1.5">{r.metodeBayar}</td>
                <td className="border border-slate-400 p-1.5 text-right font-mono-code">{formatRp(r.ppn)}</td>
                <td className="border border-slate-400 p-1.5 text-right font-mono-code font-bold">{formatRp(r.grandTotal)}</td>
                <td className="border border-slate-400 p-1.5 text-center">{r.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (printPayload.type === 'VOUCHER_A3') {
    const { vouchers, logoUrl } = printPayload;
    return (
      <div id="active-print-root" className="hidden print:block print-a3-page p-[8mm] bg-white box-border">
        <div className="grid grid-cols-3 gap-[3.5mm]">
          {vouchers.slice(0, 24).map((vcr) => (
            <div key={vcr.code} className="border border-slate-500 rounded-lg overflow-hidden flex items-stretch bg-white h-[47mm]">
              <div className="w-[38%] bg-white border-r border-dashed border-slate-400 p-2 flex flex-col items-center justify-center text-center">
                <BarcodeSvg code={vcr.code} className="w-full h-11" />
                <span className="font-mono-code font-bold text-[10px] tracking-wider text-slate-900 mt-1">{vcr.code}</span>
              </div>
              <div className="flex-1 bg-slate-900 text-white p-2.5 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[8px] tracking-widest text-emerald-400 font-bold">RETAILPOS VOUCHER</p>
                    <p className="text-[11px] font-bold leading-tight mt-0.5">{vcr.title}</p>
                  </div>
                  {logoUrl && <img src={logoUrl} alt="Logo Voucher" className="h-6 w-auto object-contain" />}
                </div>
                <div>
                  <p className="text-base font-bold font-mono-code text-emerald-400 leading-none">{formatRp(vcr.value)}</p>
                  <p className="text-[8px] text-slate-300 mt-1">Min. Belanja {formatRp(vcr.minSpend)} · s.d. {vcr.expiry}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (printPayload.type === 'ACCOUNTING_REPORT') {
    const ledger = computeLedgerBalances(state.coaList, state.journals);
    const list = Object.values(ledger);
    const revenue = list.filter((a) => a.tipe === 'Pendapatan').reduce((s, a) => s + a.saldo, 0);
    const cogs = list.filter((a) => a.tipe === 'HPP').reduce((s, a) => s + a.saldo, 0);
    const expenses = list.filter((a) => a.tipe === 'Beban').reduce((s, a) => s + a.saldo, 0);
    const netProfit = revenue - cogs - expenses;

    return (
      <div id="active-print-root" className="hidden print:block p-6 text-xs text-slate-950 space-y-4">
        <div className="border-b-2 border-slate-900 pb-3">
          <h1 className="text-base font-bold uppercase">LAPORAN AKUNTANSI RETAILPOS ERP</h1>
          <p className="text-[11px] text-slate-600">
            Modul: {printPayload.subTab.toUpperCase()} · Periode: {printPayload.periodLabel} · Outlet: {printPayload.outlet}
          </p>
        </div>
        <table className="w-full border-collapse border border-slate-400 text-[11px]">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-400 p-1.5 text-left">Kode Akun</th>
              <th className="border border-slate-400 p-1.5 text-left">Nama Akun</th>
              <th className="border border-slate-400 p-1.5 text-left">Tipe</th>
              <th className="border border-slate-400 p-1.5 text-right">Debit</th>
              <th className="border border-slate-400 p-1.5 text-right">Kredit</th>
              <th className="border border-slate-400 p-1.5 text-right">Saldo Akhir</th>
            </tr>
          </thead>
          <tbody>
            {list.map((a) => (
              <tr key={a.kode}>
                <td className="border border-slate-400 p-1.5 font-mono-code">{a.kode}</td>
                <td className="border border-slate-400 p-1.5">{a.nama}</td>
                <td className="border border-slate-400 p-1.5">{a.tipe}</td>
                <td className="border border-slate-400 p-1.5 text-right font-mono-code">{formatRp(a.debit)}</td>
                <td className="border border-slate-400 p-1.5 text-right font-mono-code">{formatRp(a.kredit)}</td>
                <td className="border border-slate-400 p-1.5 text-right font-mono-code font-bold">{formatRp(a.saldo)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="border border-slate-300 p-3 flex justify-between font-bold">
          <span>Ringkasan Laba Bersih Berjalan (Pendapatan - HPP - Beban)</span>
          <span className="font-mono-code">{formatRp(netProfit)}</span>
        </div>
      </div>
    );
  }

  return null;
};
