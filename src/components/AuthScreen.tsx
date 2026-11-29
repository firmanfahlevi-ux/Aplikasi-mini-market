import React, { useState } from 'react';
import { AlertCircle, Lock, LogIn, Store, User } from 'lucide-react';
import { useErp } from '../context/ErpContext';

export const AuthScreen: React.FC = () => {
  const { state, login } = useErp();
  const activeOutlets = state.outlets.filter((o) => o.status === 'Aktif');
  const outlets = activeOutlets.length ? activeOutlets : state.outlets;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [outletId, setOutletId] = useState(state.currentOutlet || outlets[0]?.id || 'OUT-01');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = login(username, password, outletId);
    if (!ok) {
      setError('Username atau kata sandi tidak valid.');
    } else {
      setError('');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white rounded-2xl overflow-hidden border border-slate-800 shadow-2xl">
        {/* Left Brand & Control Panel */}
        <div className="lg:col-span-5 bg-slate-900 text-white p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center">
                <Store className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="font-display text-xl font-bold tracking-tight">
                  RetailPOS <span className="text-emerald-400">ERP</span>
                </h1>
                <p className="text-xs text-slate-400">Kasir Ritel &amp; Akuntansi Double-Entry</p>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <h2 className="font-display text-lg font-semibold leading-snug text-balance">
                Kontrol Operasional Minimarket dalam Satu Buku Besar Terpadu.
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Setiap transaksi kasir, penerimaan PO multi-satuan, pelunasan hutang/piutang, dan stock opname bulanan otomatis menjurnal seimbang Debit = Kredit.
              </p>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-800 space-y-2 text-[11px] text-slate-400">
            <p className="font-semibold text-slate-200">Referensi Kredensial Audit Internal (Input Manual)</p>
            <div className="space-y-1.5 font-mono-code">
              <div className="flex justify-between">
                <span>Kasir (Maker)</span>
                <span className="text-slate-200">kasir01 / 123456</span>
              </div>
              <div className="flex justify-between">
                <span>Supervisor (Checker)</span>
                <span className="text-slate-200">spv01 / 123456 (PIN 9999)</span>
              </div>
              <div className="flex justify-between">
                <span>Manajer (Approver)</span>
                <span className="text-slate-200">manajer01 / 123456 (PIN 8888)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Strict Login Form (No Auto-Fill Shortcut Buttons) */}
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="font-display text-xl font-bold text-slate-900">Masuk ke Terminal POS</h2>
            <p className="text-xs text-slate-500 mt-1">
              Masukkan kredensial petugas serta pilih cabang operasional yang aktif.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Username Pengguna</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan username (misal: kasir01)"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-transparent"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kata Sandi</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-transparent"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Cabang / Outlet Operasional</label>
              <select
                value={outletId}
                onChange={(e) => setOutletId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.id} — {o.nama}
                  </option>
                ))}
              </select>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Masuk ke Terminal POS</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
