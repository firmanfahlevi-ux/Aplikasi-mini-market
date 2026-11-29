import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Landmark,
  Plus,
  Printer,
  Scale,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { CoaType, NormalBalance } from '../types/erp';
import {
  computeLedgerBalances,
  exportSheetsToExcel,
  formatPeriodLabel,
  formatRp,
  getCurrentYearMonth,
  getTodayIsoDate,
  parseSpreadsheetFile,
} from '../utils/format';

type AccSubTab = 'jurnal' | 'neraca' | 'labarugi' | 'balancesheet' | 'cashflow' | 'bankrecon';
type PeriodMode = 'ALL' | 'MONTHLY' | 'YEARLY';

interface ManualLineDraft {
  kodeAkun: string;
  memo: string;
  debit: string;
  kredit: string;
}

export const AccountingTab: React.FC = () => {
  const {
    state,
    addCoaAccount,
    postManualJournal,
    addBankMutation,
    importBankMutations,
    reconcileBankMutation,
    autoMatchBankMutations,
    triggerPrint,
    showToast,
  } = useErp();

  const [subTab, setSubTab] = useState<AccSubTab>('jurnal');
  const [periodMode, setPeriodMode] = useState<PeriodMode>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentYearMonth());
  const [journalSearch, setJournalSearch] = useState('');

  // Modals
  const [showJournalModal, setShowJournalModal] = useState(false);
  const [showCoaModal, setShowCoaModal] = useState(false);
  const [showBankModal, setShowBankModal] = useState(false);

  // Manual Journal form
  const [mjDate, setMjDate] = useState(getTodayIsoDate());
  const [mjRef, setMjRef] = useState(`JRN-${Date.now().toString().slice(-4)}`);
  const [mjMemo, setMjMemo] = useState('');
  const [mjLines, setMjLines] = useState<ManualLineDraft[]>([
    { kodeAkun: '6-102', memo: '', debit: '', kredit: '' },
    { kodeAkun: '1-101', memo: '', debit: '', kredit: '' },
  ]);

  // Add COA form
  const [coaKode, setCoaKode] = useState('');
  const [coaNama, setCoaNama] = useState('');
  const [coaTipe, setCoaTipe] = useState<CoaType>('Beban');
  const [coaNormal, setCoaNormal] = useState<NormalBalance>('Debit');

  // Manual Bank Mutation form
  const [bmDate, setBmDate] = useState(getTodayIsoDate());
  const [bmType, setBmType] = useState<'CR' | 'DB'>('CR');
  const [bmDesc, setBmDesc] = useState('');
  const [bmAmount, setBmAmount] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const periodLabel = useMemo(() => {
    if (periodMode === 'ALL') return 'Semua Periode (Kumulatif)';
    if (periodMode === 'MONTHLY') return formatPeriodLabel(selectedMonth);
    return `Tahun ${selectedMonth.slice(0, 4)} (YTD)`;
  }, [periodMode, selectedMonth]);

  const filteredJournals = useMemo(() => {
    return state.journals.filter((j) => {
      const dateStr = j.tanggal.slice(0, 10);
      if (periodMode === 'MONTHLY') {
        return dateStr.startsWith(selectedMonth);
      }
      if (periodMode === 'YEARLY') {
        return dateStr.startsWith(selectedMonth.slice(0, 4));
      }
      return true;
    });
  }, [state.journals, periodMode, selectedMonth]);

  const searchedJournals = useMemo(() => {
    const q = journalSearch.trim().toLowerCase();
    if (!q) return filteredJournals;
    return filteredJournals.filter(
      (j) =>
        j.noRef.toLowerCase().includes(q) ||
        j.kodeAkun.toLowerCase().includes(q) ||
        j.namaAkun.toLowerCase().includes(q) ||
        j.keterangan.toLowerCase().includes(q)
    );
  }, [filteredJournals, journalSearch]);

  const ledgerMap = useMemo(
    () => computeLedgerBalances(state.coaList, filteredJournals),
    [state.coaList, filteredJournals]
  );

  // Full cumulative ledger for Balance Sheet (Neraca is point-in-time cumulative)
  const cumulativeLedgerMap = useMemo(() => {
    const uptoJournals =
      periodMode === 'ALL'
        ? state.journals
        : state.journals.filter((j) => {
            const ym = j.tanggal.slice(0, 7);
            if (periodMode === 'MONTHLY') return ym <= selectedMonth;
            return j.tanggal.slice(0, 4) <= selectedMonth.slice(0, 4);
          });
    return computeLedgerBalances(state.coaList, uptoJournals);
  }, [state.coaList, state.journals, periodMode, selectedMonth]);

  const ledgerList = useMemo(() => Object.values(ledgerMap), [ledgerMap]);
  const cumulativeList = useMemo(() => Object.values(cumulativeLedgerMap), [cumulativeLedgerMap]);

  const summary = useMemo(() => {
    const totalDebit = ledgerList.reduce((s, a) => s + a.debit, 0);
    const totalKredit = ledgerList.reduce((s, a) => s + a.kredit, 0);
    const pendapatanAccounts = ledgerList.filter((a) => a.tipe === 'Pendapatan');
    const hppAccounts = ledgerList.filter((a) => a.tipe === 'HPP');
    const bebanAccounts = ledgerList.filter((a) => a.tipe === 'Beban');

    const totalPendapatan = pendapatanAccounts.reduce((s, a) => s + a.saldo, 0);
    const totalHpp = hppAccounts.reduce((s, a) => s + a.saldo, 0);
    const labaKotor = totalPendapatan - totalHpp;
    const totalBeban = bebanAccounts.reduce((s, a) => s + a.saldo, 0);
    const labaBersih = labaKotor - totalBeban;
    const netMargin = totalPendapatan > 0 ? (labaBersih / totalPendapatan) * 100 : 0;

    // Cumulative for Balance Sheet
    const asetAccounts = cumulativeList.filter((a) => a.tipe === 'Aset');
    const liabilitasAccounts = cumulativeList.filter((a) => a.tipe === 'Liabilitas');
    const ekuitasAccounts = cumulativeList.filter((a) => a.tipe === 'Ekuitas');
    const cumPendapatan = cumulativeList.filter((a) => a.tipe === 'Pendapatan').reduce((s, a) => s + a.saldo, 0);
    const cumHpp = cumulativeList.filter((a) => a.tipe === 'HPP').reduce((s, a) => s + a.saldo, 0);
    const cumBeban = cumulativeList.filter((a) => a.tipe === 'Beban').reduce((s, a) => s + a.saldo, 0);
    const cumLabaBerjalan = cumPendapatan - cumHpp - cumBeban;

    const totalAset = asetAccounts.reduce((s, a) => s + a.saldo, 0);
    const totalLiabilitas = liabilitasAccounts.reduce((s, a) => s + a.saldo, 0);
    const totalEkuitas = ekuitasAccounts.reduce((s, a) => s + a.saldo, 0) + cumLabaBerjalan;

    // Cash Flow (1-101 Kas & 1-102 Bank)
    const cashJournals = filteredJournals.filter((j) => j.kodeAkun === '1-101' || j.kodeAkun === '1-102');
    const cashInSales = cashJournals
      .filter((j) => j.debit > 0 && (j.noRef.startsWith('INV') || j.noRef.startsWith('AR-SET')))
      .reduce((s, j) => s + j.debit, 0);
    const cashInOther = cashJournals
      .filter((j) => j.debit > 0 && !j.noRef.startsWith('INV') && !j.noRef.startsWith('AR-SET') && j.noRef !== 'OPENING')
      .reduce((s, j) => s + j.debit, 0);
    const cashOutVendor = cashJournals
      .filter((j) => j.kredit > 0 && (j.noRef.startsWith('PO') || j.noRef.startsWith('PAY-AP')))
      .reduce((s, j) => s + j.kredit, 0);
    const cashOutOps = cashJournals
      .filter((j) => j.kredit > 0 && !j.noRef.startsWith('PO') && !j.noRef.startsWith('PAY-AP'))
      .reduce((s, j) => s + j.kredit, 0);
    const cashOpening = cashJournals
      .filter((j) => j.noRef === 'OPENING')
      .reduce((s, j) => s + j.debit - j.kredit, 0);
    const netOperatingCash = cashInSales + cashInOther - cashOutVendor - cashOutOps;
    const endingCashBank = (cumulativeLedgerMap['1-101']?.saldo || 0) + (cumulativeLedgerMap['1-102']?.saldo || 0);

    return {
      totalDebit,
      totalKredit,
      isBalanced: Math.abs(totalDebit - totalKredit) < 1,
      pendapatanAccounts,
      hppAccounts,
      bebanAccounts,
      totalPendapatan,
      totalHpp,
      labaKotor,
      totalBeban,
      labaBersih,
      netMargin,
      asetAccounts,
      liabilitasAccounts,
      ekuitasAccounts,
      cumLabaBerjalan,
      totalAset,
      totalLiabilitas,
      totalEkuitas,
      cashInSales,
      cashInOther,
      cashOutVendor,
      cashOutOps,
      cashOpening,
      netOperatingCash,
      endingCashBank,
    };
  }, [ledgerList, cumulativeList, filteredJournals, cumulativeLedgerMap]);

  // Bank Recon data
  const bankReconStats = useMemo(() => {
    const bookBankBalance = cumulativeLedgerMap['1-102']?.saldo || 0;
    const statementBalance = state.bankMutations.reduce((s, m) => s + m.amount, 0);
    const matchedCount = state.bankMutations.filter((m) => m.status === 'Matched').length;
    const unmatchedCount = state.bankMutations.filter((m) => m.status === 'Unmatched').length;
    const bankJournals = state.journals.filter((j) => j.kodeAkun === '1-102');
    return {
      bookBankBalance,
      statementBalance,
      variance: statementBalance - bookBankBalance,
      matchedCount,
      unmatchedCount,
      bankJournals,
    };
  }, [cumulativeLedgerMap, state.bankMutations, state.journals]);

  // Manual journal calculations
  const mjTotalDebit = useMemo(
    () => mjLines.reduce((s, l) => s + (Number(l.debit) || 0), 0),
    [mjLines]
  );
  const mjTotalKredit = useMemo(
    () => mjLines.reduce((s, l) => s + (Number(l.kredit) || 0), 0),
    [mjLines]
  );
  const mjIsBalanced = mjTotalDebit > 0 && Math.abs(mjTotalDebit - mjTotalKredit) < 1;

  const handleManualJournalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = mjLines
      .map((l) => ({
        kodeAkun: l.kodeAkun,
        memo: l.memo.trim(),
        debit: Math.max(0, Number(l.debit) || 0),
        kredit: Math.max(0, Number(l.kredit) || 0),
      }))
      .filter((l) => l.debit > 0 || l.kredit > 0);

    const ok = postManualJournal({
      date: mjDate,
      ref: mjRef.trim() || `JRN-${Date.now().toString().slice(-4)}`,
      memo: mjMemo.trim() || 'Jurnal Penyesuaian Manual',
      lines: cleaned,
    });
    if (ok) {
      setShowJournalModal(false);
      setMjRef(`JRN-${Date.now().toString().slice(-4)}`);
      setMjMemo('');
      setMjLines([
        { kodeAkun: '6-102', memo: '', debit: '', kredit: '' },
        { kodeAkun: '1-101', memo: '', debit: '', kredit: '' },
      ]);
    }
  };

  const handleCoaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!coaKode.trim() || !coaNama.trim()) {
      showToast('Data Tidak Lengkap', 'Kode dan nama akun COA wajib diisi.', 'warning');
      return;
    }
    const ok = addCoaAccount({
      kode: coaKode.trim(),
      nama: coaNama.trim(),
      tipe: coaTipe,
      normal: coaNormal,
    });
    if (ok) {
      setShowCoaModal(false);
      setCoaKode('');
      setCoaNama('');
    }
  };

  const handleBankMutationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(bmAmount) || 0;
    if (!bmDesc.trim() || amt <= 0) {
      showToast('Input Tidak Valid', 'Masukkan keterangan dan nominal mutasi yang valid.', 'warning');
      return;
    }
    addBankMutation({
      tanggal: bmDate,
      type: bmType,
      keterangan: bmDesc.trim(),
      amount: amt,
    });
    setShowBankModal(false);
    setBmDesc('');
    setBmAmount('');
  };

  const handleBankCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseSpreadsheetFile(file);
      const parsed: Array<{ tanggal: string; keterangan: string; amount: number }> = [];
      rows.forEach((r) => {
        const keys = Object.keys(r);
        const findVal = (candidates: string[]) => {
          const k = keys.find((key) =>
            candidates.some((c) => key.toLowerCase().includes(c))
          );
          return k ? r[k] : undefined;
        };
        const tgl = String(findVal(['tanggal', 'date', 'tgl']) || getTodayIsoDate()).slice(0, 10);
        const ket = String(findVal(['keterangan', 'desc', 'uraian', 'memo']) || 'Mutasi Bank Impor');
        const credit = Number(findVal(['kredit', 'credit', 'masuk', 'cr'])) || 0;
        const debit = Number(findVal(['debit', 'keluar', 'db'])) || 0;
        const rawAmt = Number(findVal(['nominal', 'amount', 'jumlah'])) || 0;
        const amount = rawAmt !== 0 ? rawAmt : credit - debit;
        if (amount !== 0) {
          parsed.push({ tanggal: tgl, keterangan: ket, amount });
        }
      });
      if (parsed.length === 0) {
        showToast(
          'Format Tidak Dikenali',
          'Pastikan berkas memiliki kolom Tanggal, Keterangan, dan Nominal (atau Kredit/Debit).',
          'warning'
        );
      } else {
        importBankMutations(parsed);
      }
    } catch {
      showToast('Gagal Impor Mutasi', 'Tidak dapat membaca berkas CSV/XLSX tersebut.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleExportAccountingExcel = () => {
    exportSheetsToExcel(
      [
        {
          name: 'Jurnal Umum',
          data: filteredJournals.map((j) => ({
            Tanggal: j.tanggal,
            Referensi: j.noRef,
            Kode_Akun: j.kodeAkun,
            Nama_Akun: j.namaAkun,
            Keterangan: j.keterangan,
            Debit: j.debit,
            Kredit: j.kredit,
          })),
        },
        {
          name: 'Neraca Saldo',
          data: ledgerList.map((a) => ({
            Kode: a.kode,
            Nama_Akun: a.nama,
            Tipe: a.tipe,
            Normal: a.normal,
            Total_Debit: a.debit,
            Total_Kredit: a.kredit,
            Saldo_Akhir: a.saldo,
          })),
        },
        {
          name: 'Laba Rugi',
          data: [
            ...summary.pendapatanAccounts.map((a) => ({ Kategori: 'Pendapatan', Akun: `${a.kode} - ${a.nama}`, Nominal: a.saldo })),
            { Kategori: 'TOTAL PENDAPATAN', Akun: '', Nominal: summary.totalPendapatan },
            ...summary.hppAccounts.map((a) => ({ Kategori: 'HPP', Akun: `${a.kode} - ${a.nama}`, Nominal: a.saldo })),
            { Kategori: 'LABA KOTOR', Akun: '', Nominal: summary.labaKotor },
            ...summary.bebanAccounts.map((a) => ({ Kategori: 'Beban Operasional', Akun: `${a.kode} - ${a.nama}`, Nominal: a.saldo })),
            { Kategori: 'LABA BERSIH', Akun: '', Nominal: summary.labaBersih },
          ],
        },
        {
          name: 'Neraca',
          data: [
            ...summary.asetAccounts.map((a) => ({ Kelompok: 'Aset', Akun: `${a.kode} - ${a.nama}`, Saldo: a.saldo })),
            { Kelompok: 'TOTAL ASET', Akun: '', Saldo: summary.totalAset },
            ...summary.liabilitasAccounts.map((a) => ({ Kelompok: 'Liabilitas', Akun: `${a.kode} - ${a.nama}`, Saldo: a.saldo })),
            ...summary.ekuitasAccounts.map((a) => ({ Kelompok: 'Ekuitas', Akun: `${a.kode} - ${a.nama}`, Saldo: a.saldo })),
            { Kelompok: 'Ekuitas', Akun: 'Laba/Rugi Tahun Berjalan', Saldo: summary.cumLabaBerjalan },
            { Kelompok: 'TOTAL LIABILITAS & EKUITAS', Akun: '', Saldo: summary.totalLiabilitas + summary.totalEkuitas },
          ],
        },
      ],
      `Laporan_Keuangan_RetailPOS_${selectedMonth}.xlsx`
    );
    showToast('Ekspor Berhasil', 'Laporan keuangan 4-sheet (.xlsx) telah diunduh.', 'success');
  };

  const handlePrintCurrentReport = () => {
    const printableTab = subTab === 'bankrecon' ? 'neraca' : subTab;
    triggerPrint({
      type: 'ACCOUNTING_REPORT',
      subTab: printableTab,
      periodLabel,
      outlet: state.currentOutlet,
    });
  };

  const subTabs: Array<{ id: AccSubTab; label: string }> = [
    { id: 'jurnal', label: 'Jurnal Umum' },
    { id: 'neraca', label: 'Neraca Saldo & COA' },
    { id: 'labarugi', label: 'Laba Rugi' },
    { id: 'balancesheet', label: 'Neraca (Balance Sheet)' },
    { id: 'cashflow', label: 'Arus Kas' },
    { id: 'bankrecon', label: 'Rekonsiliasi Bank' },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Akuntansi Double-Entry & Laporan Keuangan
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Buku besar otomatis berbasis PSAK · Periode aktif: <span className="font-medium text-slate-700">{periodLabel}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowJournalModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Input Jurnal Umum
          </button>
          <button
            type="button"
            onClick={() => setShowCoaModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Tambah Akun COA
          </button>
          <button
            type="button"
            onClick={handlePrintCurrentReport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak Laporan
          </button>
          <button
            type="button"
            onClick={handleExportAccountingExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Ekspor Excel
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Pendapatan</div>
          <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
            {formatRp(summary.totalPendapatan)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {summary.pendapatanAccounts.length} akun pendapatan · {periodMode === 'ALL' ? 'Kumulatif' : periodLabel}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Harga Pokok Penjualan (HPP)</div>
          <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
            {formatRp(summary.totalHpp)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Laba Kotor: <span className="font-semibold tabular-nums text-slate-700">{formatRp(summary.labaKotor)}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Laba Bersih Berjalan</div>
          <div
            className={`mt-1.5 font-display text-2xl font-bold tabular-nums ${
              summary.labaBersih >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatRp(summary.labaBersih)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Net Margin: <span className="font-semibold tabular-nums text-slate-700">{summary.netMargin.toFixed(1)}%</span> · Beban {formatRp(summary.totalBeban)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Keseimbangan Buku Besar</span>
            <Scale className={`h-4 w-4 ${summary.isBalanced ? 'text-emerald-600' : 'text-rose-600'}`} />
          </div>
          <div
            className={`mt-1.5 font-display text-xl font-bold ${
              summary.isBalanced ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {summary.isBalanced ? 'SEIMBANG (BALANCED)' : 'TIDAK SEIMBANG'}
          </div>
          <div className="mt-1 font-mono-code text-[11px] tabular-nums text-slate-500">
            Dr {formatRp(summary.totalDebit)} · Cr {formatRp(summary.totalKredit)}
          </div>
        </div>
      </div>

      {/* Period Filter & Sub-Tabs Bar */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-1">
            {subTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  subTab === t.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              {(['ALL', 'MONTHLY', 'YEARLY'] as PeriodMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPeriodMode(m)}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    periodMode === m ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {m === 'ALL' ? 'Semua' : m === 'MONTHLY' ? 'Bulanan' : 'Tahunan'}
                </button>
              ))}
            </div>
            {periodMode !== 'ALL' && (
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
              />
            )}
          </div>
        </div>

        {/* SUB-TAB 1: JURNAL UMUM */}
        {subTab === 'jurnal' && (
          <div className="p-4">
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={journalSearch}
                  onChange={(e) => setJournalSearch(e.target.value)}
                  placeholder="Cari referensi, kode akun, atau uraian..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>
              <div className="text-xs text-slate-500">
                Menampilkan <span className="font-semibold text-slate-800">{searchedJournals.length}</span> baris entri jurnal
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-y border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    <th className="px-3 py-2.5">Tanggal</th>
                    <th className="px-3 py-2.5">No. Referensi</th>
                    <th className="px-3 py-2.5">Akun COA</th>
                    <th className="px-3 py-2.5">Keterangan</th>
                    <th className="px-3 py-2.5 text-right">Debit</th>
                    <th className="px-3 py-2.5 text-right">Kredit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {searchedJournals.map((j) => (
                    <tr key={j.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-3 py-2 font-mono-code text-[11px] text-slate-600">
                        {j.tanggal}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono-code text-[11px] font-semibold text-indigo-700">
                        {j.noRef}
                      </td>
                      <td className="px-3 py-2">
                        <span className="font-mono-code text-[11px] font-semibold text-slate-700">
                          {j.kodeAkun}
                        </span>{' '}
                        <span className="text-slate-700">{j.namaAkun}</span>
                      </td>
                      <td className="px-3 py-2 text-slate-600">{j.keterangan}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right font-mono-code tabular-nums text-slate-900">
                        {j.debit > 0 ? formatRp(j.debit) : '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right font-mono-code tabular-nums text-slate-900">
                        {j.kredit > 0 ? formatRp(j.kredit) : '—'}
                      </td>
                    </tr>
                  ))}
                  {searchedJournals.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-3 py-8 text-center text-slate-400">
                        Belum ada baris jurnal untuk filter periode ini.
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
                    <td colSpan={4} className="px-3 py-2.5 text-right text-xs uppercase">
                      Total Mutasi Periode
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono-code tabular-nums">
                      {formatRp(searchedJournals.reduce((s, j) => s + j.debit, 0))}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono-code tabular-nums">
                      {formatRp(searchedJournals.reduce((s, j) => s + j.kredit, 0))}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* SUB-TAB 2: NERACA SALDO & COA */}
        {subTab === 'neraca' && (
          <div className="p-4">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-y border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    <th className="px-3 py-2.5">Kode</th>
                    <th className="px-3 py-2.5">Nama Akun</th>
                    <th className="px-3 py-2.5">Kategori · Normal</th>
                    <th className="px-3 py-2.5 text-right">Mutasi Debit</th>
                    <th className="px-3 py-2.5 text-right">Mutasi Kredit</th>
                    <th className="px-3 py-2.5 text-right">Saldo Akhir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgerList.map((a) => (
                    <tr key={a.kode} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 font-mono-code text-[11px] font-semibold text-slate-900">
                        {a.kode}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-800">{a.nama}</td>
                      <td className="px-3 py-2 text-slate-500">
                        {a.tipe} · {a.normal}
                      </td>
                      <td className="px-3 py-2 text-right font-mono-code tabular-nums text-slate-700">
                        {formatRp(a.debit)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono-code tabular-nums text-slate-700">
                        {formatRp(a.kredit)}
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-mono-code font-semibold tabular-nums ${
                          a.saldo < 0 ? 'text-rose-700' : 'text-slate-900'
                        }`}
                      >
                        {formatRp(a.saldo)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                    <td colSpan={3} className="px-3 py-2.5 text-right uppercase">
                      Total Neraca Saldo
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-code tabular-nums">
                      {formatRp(summary.totalDebit)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-code tabular-nums">
                      {formatRp(summary.totalKredit)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-code text-emerald-700">
                      {summary.isBalanced ? 'SEIMBANG' : formatRp(summary.totalDebit - summary.totalKredit)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* SUB-TAB 3: LABA RUGI */}
        {subTab === 'labarugi' && (
          <div className="p-5">
            <div className="mx-auto max-w-3xl space-y-5">
              <div className="border-b border-slate-200 pb-3 text-center">
                <h2 className="font-display text-base font-bold text-slate-900">
                  LAPORAN LABA RUGI (INCOME STATEMENT)
                </h2>
                <p className="text-xs text-slate-500">
                  {state.currentOutlet} · Periode {periodLabel}
                </p>
              </div>

              {/* Pendapatan */}
              <div>
                <div className="mb-2 text-xs font-bold tracking-wide text-slate-500 uppercase">
                  1. Pendapatan Usaha
                </div>
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {summary.pendapatanAccounts.map((a) => (
                    <div key={a.kode} className="flex items-center justify-between px-4 py-2 text-xs">
                      <span className="text-slate-700">
                        <span className="font-mono-code text-slate-500">{a.kode}</span> {a.nama}
                      </span>
                      <span className="font-mono-code font-medium tabular-nums text-slate-900">
                        {formatRp(a.saldo)}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-900">
                    <span>Total Pendapatan Usaha</span>
                    <span className="font-mono-code tabular-nums">{formatRp(summary.totalPendapatan)}</span>
                  </div>
                </div>
              </div>

              {/* HPP */}
              <div>
                <div className="mb-2 text-xs font-bold tracking-wide text-slate-500 uppercase">
                  2. Harga Pokok Penjualan (HPP)
                </div>
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {summary.hppAccounts.map((a) => (
                    <div key={a.kode} className="flex items-center justify-between px-4 py-2 text-xs">
                      <span className="text-slate-700">
                        <span className="font-mono-code text-slate-500">{a.kode}</span> {a.nama}
                      </span>
                      <span className="font-mono-code font-medium tabular-nums text-slate-900">
                        ({formatRp(a.saldo)})
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between bg-indigo-50/60 px-4 py-2.5 text-xs font-bold text-indigo-950">
                    <span>LABA KOTOR (GROSS PROFIT)</span>
                    <span className="font-mono-code tabular-nums">{formatRp(summary.labaKotor)}</span>
                  </div>
                </div>
              </div>

              {/* Beban */}
              <div>
                <div className="mb-2 text-xs font-bold tracking-wide text-slate-500 uppercase">
                  3. Beban Operasional & Promo
                </div>
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {summary.bebanAccounts.map((a) => (
                    <div key={a.kode} className="flex items-center justify-between px-4 py-2 text-xs">
                      <span className="text-slate-700">
                        <span className="font-mono-code text-slate-500">{a.kode}</span> {a.nama}
                      </span>
                      <span className="font-mono-code font-medium tabular-nums text-slate-900">
                        {formatRp(a.saldo)}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-900">
                    <span>Total Beban Operasional</span>
                    <span className="font-mono-code tabular-nums">({formatRp(summary.totalBeban)})</span>
                  </div>
                </div>
              </div>

              {/* Laba Bersih */}
              <div className="flex items-center justify-between rounded-xl border border-slate-900 bg-slate-900 px-5 py-4 text-white">
                <div>
                  <div className="font-display text-sm font-bold">LABA BERSIH PERIODE BERJALAN</div>
                  <div className="text-xs text-slate-300">
                    Net Profit Margin: {summary.netMargin.toFixed(2)}%
                  </div>
                </div>
                <div className="font-display text-xl font-bold tabular-nums">
                  {formatRp(summary.labaBersih)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUB-TAB 4: NERACA (BALANCE SHEET) */}
        {subTab === 'balancesheet' && (
          <div className="p-5">
            <div className="mb-4 text-center">
              <h2 className="font-display text-base font-bold text-slate-900">
                NERACA POSISI KEUANGAN (BALANCE SHEET)
              </h2>
              <p className="text-xs text-slate-500">
                {state.currentOutlet} · Posisi s.d. {periodLabel}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {/* Aset */}
              <div className="rounded-xl border border-slate-200">
                <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold tracking-wide text-slate-700 uppercase">
                  ASET (AKTIVA)
                </div>
                <div className="divide-y divide-slate-100">
                  {summary.asetAccounts.map((a) => (
                    <div key={a.kode} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <span className="text-slate-700">
                        <span className="font-mono-code text-slate-500">{a.kode}</span> {a.nama}
                      </span>
                      <span className="font-mono-code font-medium tabular-nums text-slate-900">
                        {formatRp(a.saldo)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between border-t-2 border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-900">
                  <span>TOTAL ASET</span>
                  <span className="font-mono-code text-sm tabular-nums">{formatRp(summary.totalAset)}</span>
                </div>
              </div>

              {/* Liabilitas & Ekuitas */}
              <div className="rounded-xl border border-slate-200">
                <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold tracking-wide text-slate-700 uppercase">
                  LIABILITAS & EKUITAS (PASIVA)
                </div>
                <div className="divide-y divide-slate-100">
                  <div className="bg-slate-50/50 px-4 py-1.5 text-[11px] font-semibold text-slate-500 uppercase">
                    Liabilitas
                  </div>
                  {summary.liabilitasAccounts.map((a) => (
                    <div key={a.kode} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <span className="text-slate-700">
                        <span className="font-mono-code text-slate-500">{a.kode}</span> {a.nama}
                      </span>
                      <span className="font-mono-code font-medium tabular-nums text-slate-900">
                        {formatRp(a.saldo)}
                      </span>
                    </div>
                  ))}
                  <div className="bg-slate-50/50 px-4 py-1.5 text-[11px] font-semibold text-slate-500 uppercase">
                    Ekuitas
                  </div>
                  {summary.ekuitasAccounts.map((a) => (
                    <div key={a.kode} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <span className="text-slate-700">
                        <span className="font-mono-code text-slate-500">{a.kode}</span> {a.nama}
                      </span>
                      <span className="font-mono-code font-medium tabular-nums text-slate-900">
                        {formatRp(a.saldo)}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between px-4 py-2.5 text-xs">
                    <span className="font-medium text-indigo-800">Laba/Rugi Tahun Berjalan (Auto-Close)</span>
                    <span className="font-mono-code font-semibold tabular-nums text-indigo-800">
                      {formatRp(summary.cumLabaBerjalan)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t-2 border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-900">
                  <span>TOTAL LIABILITAS & EKUITAS</span>
                  <span className="font-mono-code text-sm tabular-nums">
                    {formatRp(summary.totalLiabilitas + summary.totalEkuitas)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
              <span className="text-slate-600">Validasi Persamaan Akuntansi (Aset = Liabilitas + Ekuitas)</span>
              <span
                className={`font-semibold ${
                  Math.abs(summary.totalAset - (summary.totalLiabilitas + summary.totalEkuitas)) < 1
                    ? 'text-emerald-700'
                    : 'text-rose-700'
                }`}
              >
                {Math.abs(summary.totalAset - (summary.totalLiabilitas + summary.totalEkuitas)) < 1
                  ? 'Valid & Seimbang (Selisih Rp 0)'
                  : `Selisih ${formatRp(summary.totalAset - (summary.totalLiabilitas + summary.totalEkuitas))}`}
              </span>
            </div>
          </div>
        )}

        {/* SUB-TAB 5: ARUS KAS */}
        {subTab === 'cashflow' && (
          <div className="p-5">
            <div className="mx-auto max-w-3xl space-y-4">
              <div className="border-b border-slate-200 pb-3 text-center">
                <h2 className="font-display text-base font-bold text-slate-900">
                  LAPORAN ARUS KAS (CASH FLOW — METODE LANGSUNG)
                </h2>
                <p className="text-xs text-slate-500">
                  Konsolidasi Kas Laci (1-101) & Rekening Bank (1-102) · {periodLabel}
                </p>
              </div>

              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-xs">
                <div className="bg-slate-50 px-4 py-2 font-bold text-slate-700 uppercase">
                  Arus Kas dari Aktivitas Operasi
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-slate-700">Penerimaan Kas dari Penjualan POS & Pelunasan Piutang</span>
                  <span className="font-mono-code font-medium tabular-nums text-emerald-700">
                    +{formatRp(summary.cashInSales)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-slate-700">Penerimaan Kas Operasional Lainnya</span>
                  <span className="font-mono-code font-medium tabular-nums text-emerald-700">
                    +{formatRp(summary.cashInOther)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-slate-700">Pembayaran Pembelian Barang & Hutang Supplier</span>
                  <span className="font-mono-code font-medium tabular-nums text-rose-700">
                    -{formatRp(summary.cashOutVendor)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-slate-700">Pengeluaran Beban Operasional & Refund Void</span>
                  <span className="font-mono-code font-medium tabular-nums text-rose-700">
                    -{formatRp(summary.cashOutOps)}
                  </span>
                </div>
                <div className="flex items-center justify-between bg-slate-50 px-4 py-3 font-bold text-slate-900">
                  <span>Arus Kas Bersih Aktivitas Operasi</span>
                  <span className="font-mono-code tabular-nums">{formatRp(summary.netOperatingCash)}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-xs text-slate-500">Saldo Awal Kas & Bank</div>
                  <div className="mt-1 font-display text-lg font-bold tabular-nums text-slate-900">
                    {formatRp(summary.cashOpening)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-xs text-slate-500">Kas di Tangan (1-101)</div>
                  <div className="mt-1 font-display text-lg font-bold tabular-nums text-slate-900">
                    {formatRp(cumulativeLedgerMap['1-101']?.saldo || 0)}
                  </div>
                </div>
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
                  <div className="text-xs font-medium text-indigo-700">Total Likuiditas Akhir</div>
                  <div className="mt-1 font-display text-lg font-bold tabular-nums text-indigo-950">
                    {formatRp(summary.endingCashBank)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUB-TAB 6: REKONSILIASI BANK */}
        {subTab === 'bankrecon' && (
          <div className="space-y-4 p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-xs text-slate-500">Saldo Buku Besar (1-102 Bank)</div>
                <div className="mt-1 font-display text-lg font-bold tabular-nums text-slate-900">
                  {formatRp(bankReconStats.bookBankBalance)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-xs text-slate-500">Total Mutasi Rekening Koran</div>
                <div className="mt-1 font-display text-lg font-bold tabular-nums text-slate-900">
                  {formatRp(bankReconStats.statementBalance)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-xs text-slate-500">Status Pencocokan</div>
                <div className="mt-1 font-display text-lg font-bold tabular-nums text-slate-900">
                  {bankReconStats.matchedCount} Cocok · {bankReconStats.unmatchedCount} Belum
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-xs text-slate-500">Selisih Rekening vs Buku</div>
                <div
                  className={`mt-1 font-display text-lg font-bold tabular-nums ${
                    Math.abs(bankReconStats.variance) < 1 ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {formatRp(bankReconStats.variance)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={autoMatchBankMutations}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Auto-Match Mutasi
                </button>
                <button
                  type="button"
                  onClick={() => setShowBankModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Input Mutasi Manual
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Impor CSV / XLSX Bank
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleBankCsvImport}
                  className="hidden"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  exportSheetsToExcel(
                    [
                      {
                        name: 'Rekonsiliasi Bank',
                        data: state.bankMutations.map((m) => ({
                          ID: m.id,
                          Tanggal: m.tanggal,
                          Keterangan: m.keterangan,
                          Nominal: m.amount,
                          Status: m.status,
                          Ref_Jurnal: m.matchedJournalId || '-',
                        })),
                      },
                    ],
                    `Rekonsiliasi_Bank_${getTodayIsoDate()}.xlsx`
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Ekspor Rekonsiliasi
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {/* Left: Bank Statement Mutations */}
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Landmark className="h-3.5 w-3.5 text-indigo-600" />
                    Mutasi Rekening Koran Bank
                  </span>
                  <span className="text-[11px] text-slate-500">{state.bankMutations.length} baris</span>
                </div>
                <div className="max-h-96 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 border-b border-slate-200 bg-white text-[11px] text-slate-500 uppercase">
                      <tr>
                        <th className="px-3 py-2">Tanggal</th>
                        <th className="px-3 py-2">Keterangan</th>
                        <th className="px-3 py-2 text-right">Nominal</th>
                        <th className="px-3 py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {state.bankMutations.map((m) => (
                        <tr key={m.id} className="hover:bg-slate-50/70">
                          <td className="whitespace-nowrap px-3 py-2 font-mono-code text-[11px] text-slate-600">
                            {m.tanggal}
                          </td>
                          <td className="px-3 py-2 text-slate-800">
                            <div>{m.keterangan}</div>
                            {m.matchedJournalId && (
                              <div className="font-mono-code text-[10px] text-emerald-700">
                                Cocok: {m.matchedJournalId}
                              </div>
                            )}
                          </td>
                          <td
                            className={`whitespace-nowrap px-3 py-2 text-right font-mono-code font-semibold tabular-nums ${
                              m.amount >= 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {m.amount >= 0 ? '+' : ''}
                            {formatRp(m.amount)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-right">
                            {m.status === 'Matched' ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Cocok
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => reconcileBankMutation(m.id)}
                                className="rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-600"
                              >
                                Rekonsiliasi
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right: General Ledger 1-102 Bank */}
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <ArrowLeftRight className="h-3.5 w-3.5 text-slate-600" />
                    Buku Besar Bank (Akun 1-102)
                  </span>
                  <span className="text-[11px] text-slate-500">{bankReconStats.bankJournals.length} entri</span>
                </div>
                <div className="max-h-96 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 border-b border-slate-200 bg-white text-[11px] text-slate-500 uppercase">
                      <tr>
                        <th className="px-3 py-2">Tanggal</th>
                        <th className="px-3 py-2">Ref & Uraian</th>
                        <th className="px-3 py-2 text-right">Debit / Kredit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bankReconStats.bankJournals.map((j) => {
                        const net = j.debit - j.kredit;
                        return (
                          <tr key={j.id} className="hover:bg-slate-50/70">
                            <td className="whitespace-nowrap px-3 py-2 font-mono-code text-[11px] text-slate-600">
                              {j.tanggal.slice(0, 10)}
                            </td>
                            <td className="px-3 py-2">
                              <div className="font-mono-code text-[11px] font-semibold text-indigo-700">{j.noRef}</div>
                              <div className="text-slate-600">{j.keterangan}</div>
                            </td>
                            <td
                              className={`whitespace-nowrap px-3 py-2 text-right font-mono-code font-semibold tabular-nums ${
                                net >= 0 ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {net >= 0 ? '+' : ''}
                              {formatRp(net)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MODAL: INPUT JURNAL UMUM MANUAL */}
      {showJournalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-3xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Input Jurnal Umum Manual (Double-Entry)
                </h3>
                <p className="text-xs text-slate-500">
                  Total Debit wajib sama persis dengan Total Kredit sebelum diposting.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowJournalModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleManualJournalSubmit} className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={mjDate}
                    onChange={(e) => setMjDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">No. Referensi</label>
                  <input
                    type="text"
                    required
                    value={mjRef}
                    onChange={(e) => setMjRef(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Keterangan Utama</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Pembayaran listrik bulanan"
                    value={mjMemo}
                    onChange={(e) => setMjMemo(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500 uppercase">
                    <tr>
                      <th className="px-3 py-2">Akun COA</th>
                      <th className="px-3 py-2">Catatan Baris</th>
                      <th className="px-3 py-2 text-right">Debit (Rp)</th>
                      <th className="px-3 py-2 text-right">Kredit (Rp)</th>
                      <th className="w-10 px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {mjLines.map((line, idx) => (
                      <tr key={idx}>
                        <td className="px-2 py-1.5">
                          <select
                            value={line.kodeAkun}
                            onChange={(e) => {
                              const next = [...mjLines];
                              next[idx] = { ...next[idx], kodeAkun: e.target.value };
                              setMjLines(next);
                            }}
                            className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none focus:border-indigo-500"
                          >
                            {state.coaList.map((c) => (
                              <option key={c.kode} value={c.kode}>
                                {c.kode} — {c.nama}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="text"
                            placeholder="Opsional"
                            value={line.memo}
                            onChange={(e) => {
                              const next = [...mjLines];
                              next[idx] = { ...next[idx], memo: e.target.value };
                              setMjLines(next);
                            }}
                            className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-indigo-500"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min={0}
                            placeholder="0"
                            value={line.debit}
                            onChange={(e) => {
                              const next = [...mjLines];
                              next[idx] = { ...next[idx], debit: e.target.value, kredit: e.target.value ? '' : next[idx].kredit };
                              setMjLines(next);
                            }}
                            className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-right font-mono-code text-xs outline-none focus:border-indigo-500"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min={0}
                            placeholder="0"
                            value={line.kredit}
                            onChange={(e) => {
                              const next = [...mjLines];
                              next[idx] = { ...next[idx], kredit: e.target.value, debit: e.target.value ? '' : next[idx].debit };
                              setMjLines(next);
                            }}
                            className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-right font-mono-code text-xs outline-none focus:border-indigo-500"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          {mjLines.length > 2 && (
                            <button
                              type="button"
                              onClick={() => setMjLines(mjLines.filter((_, i) => i !== idx))}
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setMjLines([...mjLines, { kodeAkun: '1-101', memo: '', debit: '', kredit: '' }])
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Baris Akun
                </button>

                <div className="flex items-center gap-4 text-xs">
                  <span className="font-mono-code tabular-nums text-slate-600">
                    Debit: <strong className="text-slate-900">{formatRp(mjTotalDebit)}</strong>
                  </span>
                  <span className="font-mono-code tabular-nums text-slate-600">
                    Kredit: <strong className="text-slate-900">{formatRp(mjTotalKredit)}</strong>
                  </span>
                  <span className={`font-semibold ${mjIsBalanced ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {mjIsBalanced ? 'Seimbang' : `Selisih ${formatRp(Math.abs(mjTotalDebit - mjTotalKredit))}`}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setShowJournalModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={!mjIsBalanced}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Posting ke Buku Besar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: TAMBAH AKUN COA */}
      {showCoaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="font-display text-base font-bold text-slate-900">Tambah Akun COA Baru</h3>
              <button
                type="button"
                onClick={() => setShowCoaModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCoaSubmit} className="space-y-3.5 p-5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Kode Akun</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 6-109"
                  value={coaKode}
                  onChange={(e) => setCoaKode(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Akun</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Beban Internet & Cloud"
                  value={coaNama}
                  onChange={(e) => setCoaNama(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Kategori</label>
                  <select
                    value={coaTipe}
                    onChange={(e) => {
                      const val = e.target.value as CoaType;
                      setCoaTipe(val);
                      setCoaNormal(
                        val === 'Aset' || val === 'HPP' || val === 'Beban' ? 'Debit' : 'Kredit'
                      );
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  >
                    <option value="Aset">Aset</option>
                    <option value="Liabilitas">Liabilitas</option>
                    <option value="Ekuitas">Ekuitas</option>
                    <option value="Pendapatan">Pendapatan</option>
                    <option value="HPP">HPP</option>
                    <option value="Beban">Beban</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Saldo Normal</label>
                  <select
                    value={coaNormal}
                    onChange={(e) => setCoaNormal(e.target.value as NormalBalance)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  >
                    <option value="Debit">Debit</option>
                    <option value="Kredit">Kredit</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCoaModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Simpan Akun
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: INPUT MUTASI BANK MANUAL */}
      {showBankModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="font-display text-base font-bold text-slate-900">Input Mutasi Rekening Koran</h3>
              <button
                type="button"
                onClick={() => setShowBankModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleBankMutationSubmit} className="space-y-3.5 p-5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={bmDate}
                    onChange={(e) => setBmDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Jenis Mutasi</label>
                  <select
                    value={bmType}
                    onChange={(e) => setBmType(e.target.value as 'CR' | 'DB')}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  >
                    <option value="CR">Dana Masuk (Kredit Bank)</option>
                    <option value="DB">Dana Keluar (Debit Bank)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Uraian Mutasi Bank</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Settlement QRIS Batch Sore / Biaya Admin Bank"
                  value={bmDesc}
                  onChange={(e) => setBmDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Nominal (Rp)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={bmAmount}
                  onChange={(e) => setBmAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setShowBankModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Simpan Mutasi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
