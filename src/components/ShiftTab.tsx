import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { formatRp } from '../utils/format';

export const ShiftTab: React.FC = () => {
  const { state, currentUser, verifyPin, processBlindShiftClosing, showToast } = useErp();

  const [blindCash, setBlindCash] = useState('');
  const [checkerPin, setCheckerPin] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const physical = Number(blindCash);
    if (blindCash.trim() === '' || Number.isNaN(physical) || physical < 0) {
      showToast('Input Fisik Laci Kosong', 'Masukkan hasil perhitungan fisik uang tunai di laci.', 'warning');
      return;
    }
    const checker = verifyPin(checkerPin, 'CHECKER');
    if (!checker) {
      showToast('PIN Checker Salah', 'Verifikasi PIN Supervisor atau Manajer gagal.', 'error');
      return;
    }
    processBlindShiftClosing(physical, checker);
    setBlindCash('');
    setCheckerPin('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Blind Count Form */}
      <div className="lg:col-span-5 bg-white p-6 rounded-xl border border-slate-200 space-y-5">
        <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
          <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">Tutup Kasir (Blind Count)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kasir menghitung fisik uang di laci tanpa melihat saldo kas sistem terlebih dahulu.
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
          <p className="text-slate-500">Petugas Shift Aktif · Cabang {state.currentOutlet}</p>
          <p className="font-semibold text-slate-900">
            {currentUser?.nama} · {currentUser?.role}
          </p>
          <p className="text-[11px] text-slate-500 pt-1">
            Modal Awal Laci Standar: <span className="font-mono-code font-semibold text-slate-800">Rp 500.000</span>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1.5">
              Total Fisik Uang Tunai di Laci (Rp) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={blindCash}
              onChange={(e) => setBlindCash(e.target.value)}
              placeholder="Masukkan hasil hitung fisik uang..."
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-mono-code font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1.5">
              PIN Verifikasi Checker / Supervisor *
            </label>
            <input
              type="password"
              maxLength={4}
              required
              value={checkerPin}
              onChange={(e) => setCheckerPin(e.target.value)}
              placeholder="••••"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-center tracking-[0.5em] text-base font-mono-code font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <p className="text-[11px] text-slate-400 mt-1 text-center">PIN Supervisor: 9999 · PIN Manajer: 8888</p>
          </div>

          <button
            type="submit"
            className="w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Selesaikan Rekonsiliasi &amp; Jurnal Selisih</span>
          </button>
        </form>
      </div>

      {/* History Table */}
      <div className="lg:col-span-7 bg-white p-6 rounded-xl border border-slate-200 space-y-4">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900">Riwayat Rekonsiliasi Tutup Shift</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Selisih kas otomatis dijurnal ke Beban Selisih Kurang Kas (6-105) atau Pendapatan Selisih Lebih Kas (4-109).
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-slate-500">
                <th className="py-2.5 px-3 font-semibold">Waktu</th>
                <th className="py-2.5 px-3 font-semibold">Kasir</th>
                <th className="py-2.5 px-3 font-semibold text-right">Saldo Sistem</th>
                <th className="py-2.5 px-3 font-semibold text-right">Fisik Laci</th>
                <th className="py-2.5 px-3 font-semibold text-right">Selisih</th>
                <th className="py-2.5 px-3 font-semibold">Checker</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.shiftHistory.map((s, idx) => (
                <tr key={`${s.waktu}-${idx}`} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-mono-code text-[11px]">{s.waktu}</td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900">{s.kasir}</td>
                  <td className="py-2.5 px-3 text-right font-mono-code">{formatRp(s.saldoSistem)}</td>
                  <td className="py-2.5 px-3 text-right font-mono-code font-bold">{formatRp(s.fisikLaci)}</td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono-code font-bold ${
                      s.selisih < 0 ? 'text-rose-600' : s.selisih > 0 ? 'text-emerald-700' : 'text-slate-700'
                    }`}
                  >
                    {formatRp(s.selisih)}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">{s.checker}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
