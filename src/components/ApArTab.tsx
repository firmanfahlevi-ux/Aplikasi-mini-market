import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Package,
  Plus,
  Printer,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { VendorPayable } from '../types/erp';
import {
  computeApAgeDays,
  exportSheetsToExcel,
  formatPeriodLabel,
  formatRp,
  getCurrentYearMonth,
  getTodayIsoDate,
} from '../utils/format';

export const ApArTab: React.FC = () => {
  const {
    state,
    currentUser,
    canSupervisorAction,
    payVendorPayable,
    addVendor,
    addInstansi,
    addInstansiEmployee,
    settleCorporateAr,
    triggerPrint,
    showToast,
  } = useErp();

  const [arPeriod, setArPeriod] = useState<string>(getCurrentYearMonth());
  const [selectedInstansiFilter, setSelectedInstansiFilter] = useState<string>('ALL');

  // AP Payment modal
  const [payingAp, setPayingAp] = useState<VendorPayable | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [paySource, setPaySource] = useState<'1-101' | '1-102'>('1-102');

  // PO Detail modal
  const [detailApId, setDetailApId] = useState<string | null>(null);

  // Add Vendor modal
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [vNama, setVNama] = useState('');
  const [vKontak, setVKontak] = useState('');
  const [vKategori, setVKategori] = useState('FMCG & Sembako');
  const [vTermin, setVTermin] = useState('30');
  const [vAlamat, setVAlamat] = useState('');

  // Add Instansi & Employee modal
  const [showInstansiModal, setShowInstansiModal] = useState(false);
  const [instMode, setInstMode] = useState<'INSTANSI' | 'EMPLOYEE'>('EMPLOYEE');
  const [newInstNama, setNewInstNama] = useState('');
  const [newInstPic, setNewInstPic] = useState('');
  const [empInstId, setEmpInstId] = useState(state.instansiList[0]?.id || '');
  const [empNip, setEmpNip] = useState('');
  const [empNama, setEmpNama] = useState('');
  const [empLimit, setEmpLimit] = useState('1500000');

  // Corporate AR Settlement modal
  const [settlingInstansiId, setSettlingInstansiId] = useState<string | null>(null);
  const [settleDate, setSettleDate] = useState(getTodayIsoDate());
  const [settleChannel, setSettleChannel] = useState<
    'TUNAI' | 'BANK_MANDIRI' | 'BANK_BCA' | 'BANK_BRI' | 'BANK_BNI'
  >('BANK_MANDIRI');
  const [settleRef, setSettleRef] = useState('');

  // Corporate Bill Preview modal
  const [billPreviewInstansiId, setBillPreviewInstansiId] = useState<string | null>(null);

  // AP Aging metrics
  const apAging = useMemo(() => {
    let totalSisa = 0;
    let bucket0_30 = 0;
    let bucket31_60 = 0;
    let bucketOver60 = 0;

    state.vendorPayables.forEach((ap) => {
      const sisa = Math.max(0, ap.totalTagihan - ap.terbayar);
      if (sisa <= 0) return;
      totalSisa += sisa;
      const age = computeApAgeDays(ap.tanggalBeli);
      if (age <= 30) bucket0_30 += sisa;
      else if (age <= 60) bucket31_60 += sisa;
      else bucketOver60 += sisa;
    });

    return { totalSisa, bucket0_30, bucket31_60, bucketOver60 };
  }, [state.vendorPayables]);

  // Corporate AR filtered by period & instansi
  const arRowsInPeriod = useMemo(() => {
    return state.corporateReceivables.filter((r) => {
      if (r.period !== arPeriod) return false;
      if (selectedInstansiFilter !== 'ALL' && r.instansiId !== selectedInstansiFilter) return false;
      return true;
    });
  }, [state.corporateReceivables, arPeriod, selectedInstansiFilter]);

  // Summary per Instansi for selected period
  const instansiSummaries = useMemo(() => {
    return state.instansiList.map((inst) => {
      const rows = state.corporateReceivables.filter(
        (r) => r.instansiId === inst.id && r.period === arPeriod && r.status !== 'Void'
      );
      const totalTagihan = rows.reduce((s, r) => s + r.amount, 0);
      const belumLunas = rows
        .filter((r) => r.status === 'Belum Lunas')
        .reduce((s, r) => s + r.amount, 0);
      const lunas = rows.filter((r) => r.status === 'Lunas').reduce((s, r) => s + r.amount, 0);
      const empCount = new Set(rows.map((r) => r.empId)).size;
      const settledInfo = rows.find((r) => r.settledInfo)?.settledInfo || '';
      return {
        inst,
        rows,
        totalTagihan,
        belumLunas,
        lunas,
        empCount,
        settledInfo,
      };
    });
  }, [state.instansiList, state.corporateReceivables, arPeriod]);

  const previewBillData = useMemo(() => {
    if (!billPreviewInstansiId) return null;
    const inst = state.instansiList.find((i) => i.id === billPreviewInstansiId);
    if (!inst) return null;
    const rows = state.corporateReceivables.filter(
      (r) => r.instansiId === inst.id && r.period === arPeriod && r.status !== 'Void'
    );
    const empMap = new Map<
      string,
      { nip: string; nama: string; trxCount: number; total: number; status: string }
    >();
    rows.forEach((r) => {
      const cur = empMap.get(r.empId) || {
        nip: r.empNip,
        nama: r.empName,
        trxCount: 0,
        total: 0,
        status: r.status,
      };
      cur.trxCount += 1;
      cur.total += r.amount;
      if (r.status === 'Belum Lunas') cur.status = 'Belum Lunas';
      empMap.set(r.empId, cur);
    });
    const employees = state.instansiEmployees.filter((e) => e.instansiId === inst.id);
    return {
      inst,
      rows,
      employees,
      empSummary: Array.from(empMap.values()),
      grandTotal: rows.reduce((s, r) => s + r.amount, 0),
    };
  }, [billPreviewInstansiId, state.instansiList, state.corporateReceivables, state.instansiEmployees, arPeriod]);

  const detailAp = useMemo(() => {
    if (!detailApId) return null;
    const ap = state.vendorPayables.find((v) => v.id === detailApId);
    if (!ap) return null;
    const vendorObj =
      state.vendors.find((v) => v.id === ap.vendorId) ||
      state.vendors.find((v) => v.nama.toLowerCase() === ap.vendor.toLowerCase()) ||
      null;
    const relatedJournals = state.journals.filter(
      (j) => j.noRef === ap.id || j.noRef === `PAY-${ap.id}`
    );
    return {
      ap,
      vendorObj,
      sisa: Math.max(0, ap.totalTagihan - ap.terbayar),
      ageDays: computeApAgeDays(ap.tanggalBeli),
      relatedJournals,
    };
  }, [detailApId, state.vendorPayables, state.vendors, state.journals]);

  const handleOpenPayAp = (ap: VendorPayable) => {
    setPayingAp(ap);
    setPayAmount(String(Math.max(0, ap.totalTagihan - ap.terbayar)));
    setPaySource('1-102');
  };

  const handleSubmitPayAp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingAp) return;
    const amt = Number(payAmount) || 0;
    const ok = payVendorPayable(payingAp.id, amt, paySource);
    if (ok) {
      setPayingAp(null);
    }
  };

  const handleAddVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vNama.trim()) return;
    addVendor({
      nama: vNama.trim(),
      kontak: vKontak.trim() || '-',
      kategori: vKategori,
      terminDefault: Math.max(0, Number(vTermin) || 30),
      alamat: vAlamat.trim() || '-',
    });
    setShowVendorModal(false);
    setVNama('');
    setVKontak('');
    setVAlamat('');
  };

  const handleAddInstansiOrEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (instMode === 'INSTANSI') {
      if (!newInstNama.trim()) return;
      addInstansi(newInstNama.trim(), newInstPic.trim() || 'HRD / Keuangan');
      setNewInstNama('');
      setNewInstPic('');
      setShowInstansiModal(false);
    } else {
      const targetInst = empInstId || state.instansiList[0]?.id;
      if (!targetInst || !empNip.trim() || !empNama.trim()) {
        showToast('Data Tidak Lengkap', 'Pilih instansi, NIP, dan nama karyawan.', 'warning');
        return;
      }
      addInstansiEmployee(targetInst, empNip.trim(), empNama.trim(), Math.max(100000, Number(empLimit) || 1500000));
      setEmpNip('');
      setEmpNama('');
      setShowInstansiModal(false);
    }
  };

  const handleSettleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlingInstansiId) return;
    settleCorporateAr({
      instansiId: settlingInstansiId,
      period: arPeriod,
      settleDate,
      channel: settleChannel,
      refNote: settleRef.trim(),
    });
    setSettlingInstansiId(null);
    setSettleRef('');
  };

  const handleExportApExcel = () => {
    exportSheetsToExcel(
      [
        {
          name: 'AP Aging Vendor',
          data: state.vendorPayables.map((ap) => ({
            No_Faktur: ap.id,
            Vendor: ap.vendor,
            Tanggal_Beli: ap.tanggalBeli,
            Jatuh_Tempo: ap.jatuhTempo,
            Umur_Hari: computeApAgeDays(ap.tanggalBeli),
            Total_Tagihan: ap.totalTagihan,
            Terbayar: ap.terbayar,
            Sisa_Hutang: Math.max(0, ap.totalTagihan - ap.terbayar),
            Status: ap.status,
          })),
        },
      ],
      `AP_Aging_Vendor_${getTodayIsoDate()}.xlsx`
    );
    showToast('Ekspor Berhasil', 'Laporan AP Aging Vendor (.xlsx) telah diunduh.', 'success');
  };

  const handleExportArExcel = () => {
    exportSheetsToExcel(
      [
        {
          name: 'Ringkasan Instansi',
          data: instansiSummaries.map((s) => ({
            Instansi: s.inst.nama,
            PIC: s.inst.pic,
            Periode: arPeriod,
            Jumlah_Karyawan: s.empCount,
            Total_Tagihan: s.totalTagihan,
            Belum_Lunas: s.belumLunas,
            Sudah_Lunas: s.lunas,
          })),
        },
        {
          name: 'Detail Transaksi AR',
          data: arRowsInPeriod.map((r) => ({
            ID: r.id,
            Faktur: r.noFaktur,
            Tanggal: r.tanggal,
            NIP: r.empNip,
            Nama_Karyawan: r.empName,
            Rincian_Item: r.itemsSummary,
            Nominal: r.amount,
            Status: r.status,
            Info_Pelunasan: r.settledInfo || '-',
          })),
        },
      ],
      `Piutang_Instansi_${arPeriod}.xlsx`
    );
    showToast('Ekspor Berhasil', 'Rekap piutang karyawan instansi (.xlsx) telah diunduh.', 'success');
  };

  return (
    <div className="space-y-8">
      {/* SECTION A: HUTANG VENDOR (AP AGING) */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Hutang Supplier (Accounts Payable Aging)
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Pemantauan jatuh tempo tagihan PO kredit dan pelunasan kas/bank terintegrasi jurnal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowVendorModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Vendor
            </button>
            <button
              type="button"
              onClick={handleExportApExcel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Ekspor AP Aging
            </button>
          </div>
        </div>

        {/* 4 AP Aging Bucket Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">Total Sisa Hutang Usaha</div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900">
              {formatRp(apAging.totalSisa)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {state.vendorPayables.filter((p) => p.status !== 'Lunas').length} tagihan aktif
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">Umur 0–30 Hari (Lancar)</div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-700">
              {formatRp(apAging.bucket0_30)}
            </div>
            <div className="mt-1 text-xs text-slate-500">Dalam termin standar</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">Umur 31–60 Hari (Perhatian)</div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums text-amber-700">
              {formatRp(apAging.bucket31_60)}
            </div>
            <div className="mt-1 text-xs text-slate-500">Prioritas pembayaran</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">Umur &gt; 60 Hari (Overdue)</div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums text-rose-700">
              {formatRp(apAging.bucketOver60)}
            </div>
            <div className="mt-1 text-xs text-slate-500">Perlu segera dilunasi</div>
          </div>
        </div>

        {/* AP Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  <th className="px-4 py-3">No. Faktur PO</th>
                  <th className="px-4 py-3">Nama Supplier</th>
                  <th className="px-4 py-3">Tgl Beli · Jatuh Tempo</th>
                  <th className="px-4 py-3 text-right">Total Tagihan</th>
                  <th className="px-4 py-3 text-right">Terbayar</th>
                  <th className="px-4 py-3 text-right">Sisa Hutang</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.vendorPayables.map((ap) => {
                  const sisa = Math.max(0, ap.totalTagihan - ap.terbayar);
                  const age = computeApAgeDays(ap.tanggalBeli);
                  return (
                    <tr key={ap.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3 font-mono-code font-semibold">
                        <button
                          type="button"
                          onClick={() => setDetailApId(ap.id)}
                          title="Klik untuk melihat detail transaksi pembelian barang"
                          className="inline-flex items-center gap-1.5 text-indigo-700 hover:text-indigo-900 hover:underline cursor-pointer"
                        >
                          <span>{ap.id}</span>
                          <ExternalLink className="h-3 w-3 opacity-75" />
                        </button>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{ap.vendor}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        <span className="font-mono-code text-[11px]">{ap.tanggalBeli}</span> · JT{' '}
                        <span className="font-mono-code text-[11px]">{ap.jatuhTempo}</span>{' '}
                        <span className="text-slate-400">({age} hr)</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono-code tabular-nums text-slate-700">
                        {formatRp(ap.totalTagihan)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono-code tabular-nums text-emerald-700">
                        {formatRp(ap.terbayar)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono-code font-bold tabular-nums text-slate-900">
                        {formatRp(sisa)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`text-xs font-semibold ${
                            ap.status === 'Lunas'
                              ? 'text-emerald-700'
                              : ap.status === 'Jatuh Tempo'
                              ? 'text-rose-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {ap.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {sisa > 0 ? (
                          canSupervisorAction ? (
                            <button
                              type="button"
                              onClick={() => handleOpenPayAp(ap)}
                              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-600"
                            >
                              <Wallet className="h-3 w-3" />
                              Bayar Hutang
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">Khusus SPV/Manajer</span>
                          )
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Selesai
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* SECTION B: PIUTANG KARYAWAN INSTANSI (CORPORATE AR) */}
      <section className="space-y-4 border-t border-slate-200 pt-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Piutang Karyawan Instansi (Corporate Payroll Deduction)
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Tagihan belanja kredit karyawan per instansi mitra · Periode{' '}
              <span className="font-medium text-slate-700">{formatPeriodLabel(arPeriod)}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={arPeriod}
              onChange={(e) => setArPeriod(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={() => {
                setEmpInstId(state.instansiList[0]?.id || '');
                setShowInstansiModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Instansi & Karyawan
            </button>
            <button
              type="button"
              onClick={handleExportArExcel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Ekspor Piutang
            </button>
          </div>
        </div>

        {/* Summary per Instansi Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-800">
            Ringkasan Tagihan Bulanan per Instansi Mitra
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  <th className="px-4 py-2.5">Instansi Mitra</th>
                  <th className="px-4 py-2.5">PIC Keuangan</th>
                  <th className="px-4 py-2.5 text-center">Karyawan Belanja</th>
                  <th className="px-4 py-2.5 text-right">Total Tagihan</th>
                  <th className="px-4 py-2.5 text-right">Belum Lunas</th>
                  <th className="px-4 py-2.5">Status Pelunasan</th>
                  <th className="px-4 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {instansiSummaries.map((item) => (
                  <tr key={item.inst.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-indigo-600" />
                        {item.inst.nama}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{item.inst.pic}</td>
                    <td className="px-4 py-3 text-center font-mono-code tabular-nums text-slate-700">
                      {item.empCount} orang · {item.rows.length} trx
                    </td>
                    <td className="px-4 py-3 text-right font-mono-code font-semibold tabular-nums text-slate-900">
                      {formatRp(item.totalTagihan)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-code font-bold tabular-nums text-rose-700">
                      {formatRp(item.belumLunas)}
                    </td>
                    <td className="px-4 py-3">
                      {item.totalTagihan === 0 ? (
                        <span className="text-slate-400">Tidak ada tagihan</span>
                      ) : item.belumLunas === 0 ? (
                        <span className="font-semibold text-emerald-700">
                          Lunas {item.settledInfo ? `· ${item.settledInfo}` : ''}
                        </span>
                      ) : (
                        <span className="font-semibold text-amber-700">Menunggu Pelunasan</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={item.rows.length === 0}
                          onClick={() => setBillPreviewInstansiId(item.inst.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <FileText className="h-3 w-3" />
                          Rekap Tagihan PDF
                        </button>
                        {item.belumLunas > 0 && canSupervisorAction && (
                          <button
                            type="button"
                            onClick={() => {
                              setSettlingInstansiId(item.inst.id);
                              setSettleDate(getTodayIsoDate());
                              setSettleChannel('BANK_MANDIRI');
                            }}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                          >
                            Terima Pelunasan
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detailed Employee AR Ledger */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-bold text-slate-800">
              Rincian Transaksi Belanja Kredit Karyawan ({formatPeriodLabel(arPeriod)})
            </span>
            <select
              value={selectedInstansiFilter}
              onChange={(e) => setSelectedInstansiFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="ALL">Semua Instansi</option>
              {state.instansiList.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.nama}
                </option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  <th className="px-4 py-2.5">Tanggal</th>
                  <th className="px-4 py-2.5">No. Faktur</th>
                  <th className="px-4 py-2.5">Karyawan & NIP</th>
                  <th className="px-4 py-2.5">Rincian Belanja</th>
                  <th className="px-4 py-2.5 text-right">Nominal</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {arRowsInPeriod.map((r) => {
                  const inst = state.instansiList.find((i) => i.id === r.instansiId);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono-code text-[11px] text-slate-600">
                        {r.tanggal}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono-code font-semibold text-indigo-700">
                        {r.noFaktur}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-slate-900">{r.empName}</div>
                        <div className="text-[11px] text-slate-500">
                          NIP {r.empNip} · {inst?.nama || r.instansiId}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{r.itemsSummary}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono-code font-semibold tabular-nums text-slate-900">
                        {formatRp(r.amount)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <span
                          className={`font-semibold ${
                            r.status === 'Lunas'
                              ? 'text-emerald-700'
                              : r.status === 'Void'
                              ? 'text-slate-400 line-through'
                              : 'text-amber-700'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {arRowsInPeriod.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      Tidak ada catatan piutang instansi pada periode {formatPeriodLabel(arPeriod)}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* MODAL: BAYAR HUTANG VENDOR */}
      {payingAp && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">Pelunasan Hutang Supplier</h3>
                <p className="text-xs text-slate-500">
                  {payingAp.id} · {payingAp.vendor}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingAp(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitPayAp} className="space-y-4 p-5">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Sisa Tagihan</span>
                  <span className="font-mono-code font-bold text-slate-900">
                    {formatRp(Math.max(0, payingAp.totalTagihan - payingAp.terbayar))}
                  </span>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Nominal Pembayaran (Rp)</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={Math.max(0, payingAp.totalTagihan - payingAp.terbayar)}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Sumber Dana</label>
                <select
                  value={paySource}
                  onChange={(e) => setPaySource(e.target.value as '1-101' | '1-102')}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                >
                  <option value="1-102">1-102 — Transfer Bank Operasional</option>
                  <option value="1-101">1-101 — Kas Tunai Toko</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setPayingAp(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Proses Pembayaran
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: TAMBAH VENDOR */}
      {showVendorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="font-display text-base font-bold text-slate-900">Tambah Master Supplier / Vendor</h3>
              <button
                type="button"
                onClick={() => setShowVendorModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddVendor} className="space-y-3.5 p-5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Supplier</label>
                <input
                  type="text"
                  required
                  value={vNama}
                  onChange={(e) => setVNama(e.target.value)}
                  placeholder="Contoh: PT Distribusi Pangan Nusantara"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">No. Telepon / Kontak</label>
                  <input
                    type="text"
                    value={vKontak}
                    onChange={(e) => setVKontak(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Termin Default (Hari)</label>
                  <input
                    type="number"
                    min={0}
                    value={vTermin}
                    onChange={(e) => setVTermin(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Kategori</label>
                <input
                  type="text"
                  value={vKategori}
                  onChange={(e) => setVKategori(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Alamat</label>
                <input
                  type="text"
                  value={vAlamat}
                  onChange={(e) => setVAlamat(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setShowVendorModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Simpan Supplier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: TAMBAH INSTANSI / KARYAWAN */}
      {showInstansiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="font-display text-base font-bold text-slate-900">Kelola Instansi & Karyawan</h3>
              <button
                type="button"
                onClick={() => setShowInstansiModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex border-b border-slate-200 px-5 pt-3">
              <button
                type="button"
                onClick={() => setInstMode('EMPLOYEE')}
                className={`border-b-2 pb-2 pr-4 text-xs font-semibold ${
                  instMode === 'EMPLOYEE'
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-500'
                }`}
              >
                Tambah Karyawan
              </button>
              <button
                type="button"
                onClick={() => setInstMode('INSTANSI')}
                className={`border-b-2 pb-2 px-4 text-xs font-semibold ${
                  instMode === 'INSTANSI'
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-500'
                }`}
              >
                Tambah Instansi Baru
              </button>
            </div>

            <form onSubmit={handleAddInstansiOrEmployee} className="space-y-3.5 p-5">
              {instMode === 'INSTANSI' ? (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Instansi / Perusahaan</label>
                    <input
                      type="text"
                      required
                      value={newInstNama}
                      onChange={(e) => setNewInstNama(e.target.value)}
                      placeholder="Contoh: RSUD Dr. Soetomo"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">PIC HRD / Bendahara</label>
                    <input
                      type="text"
                      required
                      value={newInstPic}
                      onChange={(e) => setNewInstPic(e.target.value)}
                      placeholder="Contoh: Ibu Ratna (HRD)"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Pilih Instansi</label>
                    <select
                      value={empInstId}
                      onChange={(e) => setEmpInstId(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                    >
                      {state.instansiList.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.nama}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">NIP / ID Pegawai</label>
                      <input
                        type="text"
                        required
                        value={empNip}
                        onChange={(e) => setEmpNip(e.target.value)}
                        placeholder="Contoh: PEG-204"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Plafon Bulanan (Rp)</label>
                      <input
                        type="number"
                        required
                        min={100000}
                        value={empLimit}
                        onChange={(e) => setEmpLimit(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Lengkap Karyawan</label>
                    <input
                      type="text"
                      required
                      value={empNama}
                      onChange={(e) => setEmpNama(e.target.value)}
                      placeholder="Contoh: Hendra Wijaya"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                    />
                  </div>
                </>
              )}
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setShowInstansiModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Simpan Data
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: TERIMA PELUNASAN CORPORATE AR */}
      {settlingInstansiId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="font-display text-base font-bold text-slate-900">Terima Pelunasan Piutang Instansi</h3>
              <button
                type="button"
                onClick={() => setSettlingInstansiId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSettleSubmit} className="space-y-3.5 p-5">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="font-semibold text-slate-900">
                  {state.instansiList.find((i) => i.id === settlingInstansiId)?.nama}
                </div>
                <div className="mt-0.5 text-slate-500">Periode Tagihan: {formatPeriodLabel(arPeriod)}</div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Tanggal Pelunasan</label>
                <input
                  type="date"
                  required
                  value={settleDate}
                  onChange={(e) => setSettleDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Kanal Penerimaan Dana</label>
                <select
                  value={settleChannel}
                  onChange={(e) =>
                    setSettleChannel(
                      e.target.value as 'TUNAI' | 'BANK_MANDIRI' | 'BANK_BCA' | 'BANK_BRI' | 'BANK_BNI'
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                >
                  <option value="BANK_MANDIRI">Transfer Bank Mandiri (Masuk 1-102)</option>
                  <option value="BANK_BCA">Transfer Bank BCA (Masuk 1-102)</option>
                  <option value="BANK_BRI">Transfer Bank BRI (Masuk 1-102)</option>
                  <option value="BANK_BNI">Transfer Bank BNI (Masuk 1-102)</option>
                  <option value="TUNAI">Tunai Langsung di Kasir (Masuk 1-101)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">No. Referensi Transfer (Opsional)</label>
                <input
                  type="text"
                  placeholder="Contoh: TRF-MANDIRI-88219"
                  value={settleRef}
                  onChange={(e) => setSettleRef(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setSettlingInstansiId(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Konfirmasi Pelunasan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DETAIL TRANSAKSI PEMBELIAN BARANG (FAKTUR PO) */}
      {detailAp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-indigo-600" />
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Detail Transaksi Pembelian Barang · <span className="font-mono-code text-indigo-700">{detailAp.ap.id}</span>
                  </h3>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Supplier: <strong className="text-slate-700">{detailAp.ap.vendor}</strong> · Status:{' '}
                  <strong
                    className={
                      detailAp.ap.status === 'Lunas'
                        ? 'text-emerald-700'
                        : detailAp.ap.status === 'Jatuh Tempo'
                        ? 'text-rose-700'
                        : 'text-amber-700'
                    }
                  >
                    {detailAp.ap.status}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailApId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 overflow-y-auto p-5 text-xs">
              {/* Info Grid */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <div className="text-[11px] text-slate-500">Supplier &amp; Kontak</div>
                  <div className="mt-0.5 font-semibold text-slate-900">{detailAp.ap.vendor}</div>
                  {detailAp.vendorObj && (
                    <div className="text-[11px] text-slate-500">
                      {detailAp.vendorObj.kontak} · {detailAp.vendorObj.kategori}
                    </div>
                  )}
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Tanggal Beli · Jatuh Tempo</div>
                  <div className="mt-0.5 font-mono-code font-semibold text-slate-900">
                    {detailAp.ap.tanggalBeli} · JT {detailAp.ap.jatuhTempo}
                  </div>
                  <div className="text-[11px] text-slate-500">Umur faktur: {detailAp.ageDays} hari</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Metode &amp; Penerima</div>
                  <div className="mt-0.5 font-semibold text-slate-900">
                    {detailAp.ap.metodeBayar || 'Kredit (Tempo)'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Outlet {detailAp.ap.outlet || state.currentOutlet} · {detailAp.ap.dibuatOleh || 'Admin Gudang'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Ringkasan Tagihan</div>
                  <div className="mt-0.5 font-mono-code font-bold text-slate-900">
                    Total: {formatRp(detailAp.ap.totalTagihan)}
                  </div>
                  <div className="font-mono-code text-[11px] text-rose-700">
                    Sisa: {formatRp(detailAp.sisa)}
                  </div>
                </div>
              </div>

              {/* Rincian Barang Dibeli */}
              <div>
                <h4 className="mb-2 font-display text-xs font-bold tracking-wide text-slate-800 uppercase">
                  Rincian Barang Pembelian (Multi-UoM &amp; Moving Avg HPP)
                </h4>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                        <th className="px-3 py-2">SKU</th>
                        <th className="px-3 py-2">Nama Produk</th>
                        <th className="px-3 py-2 text-right">Qty Beli</th>
                        <th className="px-3 py-2 text-right">Masuk Gudang</th>
                        <th className="px-3 py-2 text-right">Harga Beli</th>
                        <th className="px-3 py-2 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(detailAp.ap.items || []).map((item, idx) => (
                        <tr key={`${item.sku}-${idx}`} className="hover:bg-slate-50/70">
                          <td className="whitespace-nowrap px-3 py-2 font-mono-code font-semibold text-slate-700">
                            {item.sku}
                          </td>
                          <td className="px-3 py-2">
                            <div className="font-medium text-slate-900">{item.nama}</div>
                            {item.hppSesudah !== undefined && (
                              <div className="font-mono-code text-[10px] text-slate-500">
                                HPP/satuan jual:{' '}
                                {item.hppSebelum !== undefined ? `${formatRp(item.hppSebelum)} → ` : ''}
                                <strong className="text-slate-700">{formatRp(item.hppSesudah)}</strong>
                              </div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-right font-mono-code tabular-nums text-slate-800">
                            {item.qtyBeli} {item.satuanBeli}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-right font-mono-code tabular-nums text-emerald-700">
                            +{item.qtyEceran} {item.satuanJual} (×{item.konversi})
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-right font-mono-code tabular-nums text-slate-700">
                            {formatRp(item.hargaBeli)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-right font-mono-code font-semibold tabular-nums text-slate-900">
                            {formatRp(item.subtotal)}
                          </td>
                        </tr>
                      ))}
                      {(!detailAp.ap.items || detailAp.ap.items.length === 0) && (
                        <tr>
                          <td colSpan={6} className="px-3 py-6 text-center text-slate-400">
                            Rincian item tidak tersedia untuk faktur historis ini.
                          </td>
                        </tr>
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                        <td colSpan={5} className="px-3 py-2.5 text-right uppercase">
                          Total Pembelian PO
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono-code tabular-nums">
                          {formatRp(detailAp.ap.totalTagihan)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Riwayat Pembayaran Hutang */}
              <div>
                <h4 className="mb-2 font-display text-xs font-bold tracking-wide text-slate-800 uppercase">
                  Riwayat Pembayaran ({(detailAp.ap.payments || []).length})
                </h4>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                        <th className="px-3 py-2">Tanggal</th>
                        <th className="px-3 py-2">No. Ref</th>
                        <th className="px-3 py-2">Sumber Dana</th>
                        <th className="px-3 py-2">Petugas</th>
                        <th className="px-3 py-2 text-right">Nominal Bayar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(detailAp.ap.payments || []).map((pmt, i) => (
                        <tr key={i}>
                          <td className="whitespace-nowrap px-3 py-2 font-mono-code text-[11px] text-slate-600">
                            {pmt.tanggal}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 font-mono-code font-semibold text-indigo-700">
                            {pmt.noRef}
                          </td>
                          <td className="px-3 py-2 text-slate-700">{pmt.sumberDana}</td>
                          <td className="px-3 py-2 text-slate-700">{pmt.petugas}</td>
                          <td className="whitespace-nowrap px-3 py-2 text-right font-mono-code font-semibold tabular-nums text-emerald-700">
                            {formatRp(pmt.nominal)}
                          </td>
                        </tr>
                      ))}
                      {(!detailAp.ap.payments || detailAp.ap.payments.length === 0) && (
                        <tr>
                          <td colSpan={5} className="px-3 py-5 text-center text-slate-400">
                            Belum ada pembayaran tercatat untuk faktur PO ini.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Jurnal Pembukuan Terkait */}
              {detailAp.relatedJournals.length > 0 && (
                <div>
                  <h4 className="mb-2 font-display text-xs font-bold tracking-wide text-slate-800 uppercase">
                    Jurnal Akuntansi Terkait ({detailAp.relatedJournals.length} baris)
                  </h4>
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                          <th className="px-3 py-2">Tanggal</th>
                          <th className="px-3 py-2">Ref</th>
                          <th className="px-3 py-2">Akun</th>
                          <th className="px-3 py-2 text-right">Debit</th>
                          <th className="px-3 py-2 text-right">Kredit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {detailAp.relatedJournals.map((j) => (
                          <tr key={j.id}>
                            <td className="whitespace-nowrap px-3 py-1.5 font-mono-code text-[11px] text-slate-600">
                              {j.tanggal}
                            </td>
                            <td className="whitespace-nowrap px-3 py-1.5 font-mono-code text-[11px] text-indigo-700">
                              {j.noRef}
                            </td>
                            <td className="px-3 py-1.5 text-slate-700">
                              <span className="font-mono-code font-semibold">{j.kodeAkun}</span> {j.namaAkun}
                            </td>
                            <td className="whitespace-nowrap px-3 py-1.5 text-right font-mono-code tabular-nums">
                              {j.debit > 0 ? formatRp(j.debit) : '—'}
                            </td>
                            <td className="whitespace-nowrap px-3 py-1.5 text-right font-mono-code tabular-nums">
                              {j.kredit > 0 ? formatRp(j.kredit) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  exportSheetsToExcel(
                    [
                      {
                        name: 'Detail_PO',
                        data: (detailAp.ap.items || []).map((it) => ({
                          No_PO: detailAp.ap.id,
                          Supplier: detailAp.ap.vendor,
                          Tanggal_Beli: detailAp.ap.tanggalBeli,
                          Jatuh_Tempo: detailAp.ap.jatuhTempo,
                          SKU: it.sku,
                          Nama_Barang: it.nama,
                          Qty_Beli: `${it.qtyBeli} ${it.satuanBeli}`,
                          Masuk_Gudang: `${it.qtyEceran} ${it.satuanJual}`,
                          Harga_Beli: it.hargaBeli,
                          Subtotal: it.subtotal,
                        })),
                      },
                    ],
                    `Detail_${detailAp.ap.id}.xlsx`
                  );
                  showToast('Ekspor Berhasil', `Detail ${detailAp.ap.id} (.xlsx) telah diunduh.`, 'success');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Ekspor Detail PO (.xlsx)
              </button>

              <div className="flex items-center gap-2">
                {detailAp.sisa > 0 && canSupervisorAction && (
                  <button
                    type="button"
                    onClick={() => handleOpenPayAp(detailAp.ap)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    <Wallet className="h-3.5 w-3.5" />
                    Bayar Hutang ({formatRp(detailAp.sisa)})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDetailApId(null)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: REKAP TAGIHAN PDF PREVIEW (COMPLETE TABLE A + TABLE B + SIGNATURES) */}
      {previewBillData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Pratinjau Dokumen Tagihan Instansi (Payroll Deduction)
                </h3>
                <p className="text-xs text-slate-500">
                  {previewBillData.inst.nama} · Periode {formatPeriodLabel(arPeriod)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    triggerPrint({
                      type: 'CORP_BILL',
                      instansi: previewBillData.inst,
                      period: arPeriod,
                      rows: previewBillData.rows,
                      employees: previewBillData.employees,
                      preparedBy: currentUser?.nama || 'Admin Keuangan',
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Cetak / Simpan PDF
                </button>
                <button
                  type="button"
                  onClick={() => setBillPreviewInstansiId(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-5 overflow-y-auto p-6 text-xs">
              <div className="flex flex-wrap justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <div className="font-display text-base font-bold text-slate-900">RETAILPOS ERP MINIMARKET</div>
                  <div className="text-slate-500">{state.currentOutlet}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-slate-900">SURAT REKAPITULASI TAGIHAN PIUTANG</div>
                  <div className="text-slate-600">Kepada Yth: {previewBillData.inst.nama} (u.p. {previewBillData.inst.pic})</div>
                  <div className="text-slate-500">Periode: {formatPeriodLabel(arPeriod)}</div>
                </div>
              </div>

              {/* Tabel A: Ringkasan per Karyawan */}
              <div>
                <h4 className="mb-2 font-bold text-slate-800 uppercase">
                  Tabel A — Rekapitulasi Pemotongan Gaji per Karyawan
                </h4>
                <table className="w-full border-collapse border border-slate-200">
                  <thead>
                    <tr className="bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase">
                      <th className="border border-slate-200 px-3 py-2 text-left">NIP</th>
                      <th className="border border-slate-200 px-3 py-2 text-left">Nama Karyawan</th>
                      <th className="border border-slate-200 px-3 py-2 text-center">Jml Transaksi</th>
                      <th className="border border-slate-200 px-3 py-2 text-right">Total Potong Gaji</th>
                      <th className="border border-slate-200 px-3 py-2 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewBillData.empSummary.map((emp) => (
                      <tr key={emp.nip}>
                        <td className="border border-slate-200 px-3 py-2 font-mono-code">{emp.nip}</td>
                        <td className="border border-slate-200 px-3 py-2 font-medium text-slate-900">{emp.nama}</td>
                        <td className="border border-slate-200 px-3 py-2 text-center font-mono-code">{emp.trxCount}</td>
                        <td className="border border-slate-200 px-3 py-2 text-right font-mono-code font-semibold">
                          {formatRp(emp.total)}
                        </td>
                        <td className="border border-slate-200 px-3 py-2 text-center">{emp.status}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 font-bold">
                      <td colSpan={3} className="border border-slate-200 px-3 py-2 text-right">
                        TOTAL TAGIHAN PERIODE INI
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-right font-mono-code">
                        {formatRp(previewBillData.grandTotal)}
                      </td>
                      <td className="border border-slate-200 px-3 py-2" />
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Tabel B: Rincian Transaksi */}
              <div>
                <h4 className="mb-2 font-bold text-slate-800 uppercase">
                  Tabel B — Lampiran Rincian Nota & Item Belanja
                </h4>
                <table className="w-full border-collapse border border-slate-200">
                  <thead>
                    <tr className="bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase">
                      <th className="border border-slate-200 px-3 py-2 text-left">Tanggal</th>
                      <th className="border border-slate-200 px-3 py-2 text-left">Faktur</th>
                      <th className="border border-slate-200 px-3 py-2 text-left">Karyawan</th>
                      <th className="border border-slate-200 px-3 py-2 text-left">Item</th>
                      <th className="border border-slate-200 px-3 py-2 text-right">Nominal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewBillData.rows.map((r) => (
                      <tr key={r.id}>
                        <td className="border border-slate-200 px-3 py-1.5 font-mono-code">{r.tanggal}</td>
                        <td className="border border-slate-200 px-3 py-1.5 font-mono-code">{r.noFaktur}</td>
                        <td className="border border-slate-200 px-3 py-1.5">
                          {r.empName} ({r.empNip})
                        </td>
                        <td className="border border-slate-200 px-3 py-1.5 text-slate-600">{r.itemsSummary}</td>
                        <td className="border border-slate-200 px-3 py-1.5 text-right font-mono-code">
                          {formatRp(r.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Signatures */}
              <div className="grid grid-cols-2 gap-8 pt-6 text-center">
                <div>
                  <div className="text-slate-500">Disiapkan Oleh (Admin Keuangan Toko),</div>
                  <div className="mt-14 border-t border-slate-300 pt-1.5 font-bold text-slate-900">
                    {currentUser?.nama || 'Admin Keuangan'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Diterima & Diverifikasi Oleh (HRD/Bendahara),</div>
                  <div className="mt-14 border-t border-slate-300 pt-1.5 font-bold text-slate-900">
                    {previewBillData.inst.pic}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
