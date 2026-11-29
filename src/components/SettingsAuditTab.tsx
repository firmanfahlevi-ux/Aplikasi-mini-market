import React, { useRef, useState } from 'react';
import {
  Award,
  Check,
  CloudUpload,
  Copy,
  Database,
  Download,
  Edit3,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Store,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { GAS_SCRIPT_TEMPLATE } from '../data/seedData';
import { Outlet, UserAccount, UserRole } from '../types/erp';
import { formatRp } from '../utils/format';

export const SettingsAuditTab: React.FC = () => {
  const {
    state,
    currentUser,
    canManageUsersAndOutlets,
    saveUser,
    deleteUser,
    saveOutlet,
    deleteOutlet,
    updateLoyaltyConfig,
    addCustomerMember,
    exportBackupJson,
    importBackupJson,
    resetDemoData,
    saveGasWebhookUrl,
    setServiceFeeEnabled,
    syncOfflineQueue,
    showToast,
  } = useErp();

  // User modal state
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | undefined>(undefined);
  const [uUsername, setUUsername] = useState('');
  const [uPassword, setUPassword] = useState('');
  const [uNama, setUNama] = useState('');
  const [uRole, setURole] = useState<UserRole>('Kasir (Maker)');
  const [uPin, setUPin] = useState('');

  // Outlet modal state
  const [showOutletModal, setShowOutletModal] = useState(false);
  const [editingOutletId, setEditingOutletId] = useState<string | undefined>(undefined);
  const [oId, setOId] = useState('');
  const [oNama, setONama] = useState('');
  const [oAlamat, setOAlamat] = useState('');
  const [oTelepon, setOTelepon] = useState('');
  const [oStatus, setOStatus] = useState<'Aktif' | 'Non-Aktif'>('Aktif');

  // Loyalty config state
  const [earnStep, setEarnStep] = useState(String(state.loyaltyConfig.earnStepAmount));
  const [redeemVal, setRedeemVal] = useState(String(state.loyaltyConfig.redeemPointValue));
  const [minRedeem, setMinRedeem] = useState(String(state.loyaltyConfig.minRedeemPoints));

  // Quick Add Member modal
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [mNama, setMNama] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mTier, setMTier] = useState<'Silver Member' | 'Gold Member'>('Silver Member');

  // GAS state
  const [gasUrl, setGasUrl] = useState(state.gasWebhookUrl);
  const [copiedGas, setCopiedGas] = useState(false);

  // Custom Confirm Modal (no window.confirm)
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => void;
  } | null>(null);

  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const openAddUser = () => {
    setEditingUserId(undefined);
    setUUsername('');
    setUPassword('123456');
    setUNama('');
    setURole('Kasir (Maker)');
    setUPin('');
    setShowUserModal(true);
  };

  const openEditUser = (u: UserAccount) => {
    setEditingUserId(u.id);
    setUUsername(u.username);
    setUPassword(u.password);
    setUNama(u.nama);
    setURole(u.role);
    setUPin(u.pin || '');
    setShowUserModal(true);
  };

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = saveUser(
      {
        username: uUsername.trim(),
        password: uPassword,
        nama: uNama.trim(),
        role: uRole,
        pin: uRole === 'Kasir (Maker)' ? null : uPin.trim() || '9999',
      },
      editingUserId
    );
    if (ok) setShowUserModal(false);
  };

  const openAddOutlet = () => {
    setEditingOutletId(undefined);
    setOId(`OUT-0${state.outlets.length + 1}`);
    setONama('');
    setOAlamat('');
    setOTelepon('');
    setOStatus('Aktif');
    setShowOutletModal(true);
  };

  const openEditOutlet = (o: Outlet) => {
    setEditingOutletId(o.id);
    setOId(o.id);
    setONama(o.nama);
    setOAlamat(o.alamat);
    setOTelepon(o.telepon);
    setOStatus(o.status);
    setShowOutletModal(true);
  };

  const handleSaveOutlet = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = saveOutlet(
      {
        id: oId.trim(),
        nama: oNama.trim(),
        alamat: oAlamat.trim(),
        telepon: oTelepon.trim(),
        status: oStatus,
      },
      editingOutletId
    );
    if (ok) setShowOutletModal(false);
  };

  const handleSaveLoyalty = (e: React.FormEvent) => {
    e.preventDefault();
    updateLoyaltyConfig({
      earnStepAmount: Math.max(1000, Number(earnStep) || 10000),
      redeemPointValue: Math.max(10, Number(redeemVal) || 100),
      minRedeemPoints: Math.max(1, Number(minRedeem) || 50),
    });
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mNama.trim() || !mPhone.trim()) return;
    addCustomerMember({
      nama: mNama.trim(),
      phone: mPhone.trim(),
      tier: mTier,
      points: 0,
    });
    setMNama('');
    setMPhone('');
    setShowMemberModal(false);
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importBackupJson(reader.result);
      }
    };
    reader.readAsText(file);
    if (restoreInputRef.current) restoreInputRef.current.value = '';
  };

  const handleCopyGas = async () => {
    try {
      await navigator.clipboard.writeText(GAS_SCRIPT_TEMPLATE);
      setCopiedGas(true);
      showToast('Tersalin', 'Kode Google Apps Script (Kode.gs) berhasil disalin.', 'success');
      setTimeout(() => setCopiedGas(false), 2000);
    } catch {
      showToast('Gagal Menyalin', 'Salin manual dari kotak skrip di bawah.', 'warning');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-900">
          Pengaturan Sistem, Hak Akses & Audit Trail
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Manajemen pengguna RBAC, cabang outlet, konfigurasi biaya layanan &amp; poin loyalitas, backup database, dan integrasi Cloud.
        </p>
      </div>

      {/* PAYMENT SERVICE FEE TOGGLE CARD */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-sm font-bold text-slate-900">
            Biaya Layanan Pembayaran Non-Tunai (POS)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Atur apakah transaksi QRIS (0,7%), E-Wallet (1,0%), dan EDC (1,5%) dikenakan biaya layanan pelanggan. Status saat ini:{' '}
            <strong className={state.serviceFeeEnabled ? 'text-emerald-700' : 'text-slate-700'}>
              {state.serviceFeeEnabled ? 'Aktif' : 'Nonaktif (Rp 0 untuk semua metode)'}
            </strong>
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={state.serviceFeeEnabled}
          onClick={() => setServiceFeeEnabled(!state.serviceFeeEnabled)}
          className={`inline-flex items-center gap-2.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition cursor-pointer shrink-0 ${
            state.serviceFeeEnabled
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
              : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <span
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
              state.serviceFeeEnabled ? 'bg-emerald-600' : 'bg-slate-400'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                state.serviceFeeEnabled ? 'translate-x-4.5' : 'translate-x-1'
              }`}
            />
          </span>
          <span>{state.serviceFeeEnabled ? 'Nonaktifkan Biaya Layanan' : 'Aktifkan Biaya Layanan'}</span>
        </button>
      </div>

      {/* ROW 1: USER MANAGEMENT + OUTLET MANAGEMENT */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Users */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-indigo-600" />
              <h2 className="font-display text-sm font-bold text-slate-900">
                Manajemen Pengguna & PIN Otorisasi
              </h2>
            </div>
            {canManageUsersAndOutlets && (
              <button
                type="button"
                onClick={openAddUser}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah User
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
                  <th className="px-4 py-2.5">Username</th>
                  <th className="px-4 py-2.5">Nama Lengkap</th>
                  <th className="px-4 py-2.5">Peran RBAC</th>
                  <th className="px-4 py-2.5">PIN</th>
                  <th className="px-4 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono-code font-semibold text-slate-900">{u.username}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">{u.nama}</td>
                    <td className="px-4 py-2.5 text-slate-600">{u.role}</td>
                    <td className="px-4 py-2.5 font-mono-code text-slate-500">
                      {u.pin ? '••••' : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      {canManageUsersAndOutlets ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditUser(u)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                            title="Ubah User"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          {u.id !== currentUser?.id && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDialog({
                                  title: 'Hapus Akun Pengguna',
                                  message: `Anda yakin ingin menghapus akun "${u.nama}" (${u.username})?`,
                                  confirmLabel: 'Hapus Akun',
                                  danger: true,
                                  onConfirm: () => deleteUser(u.id),
                                })
                              }
                              className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              title="Hapus User"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Hanya Baca</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Outlets */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex items-center gap-2">
              <Store className="h-4 w-4 text-indigo-600" />
              <h2 className="font-display text-sm font-bold text-slate-900">Cabang & Outlet Aktif</h2>
            </div>
            {canManageUsersAndOutlets && (
              <button
                type="button"
                onClick={openAddOutlet}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Outlet
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {state.outlets.map((o) => (
              <div key={o.id} className="flex items-start justify-between gap-3 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-code text-[11px] font-semibold text-indigo-700">{o.id}</span>
                    <span className="text-xs font-bold text-slate-900">{o.nama}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">{o.alamat}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    Telp: {o.telepon} · Status:{' '}
                    <span className={o.status === 'Aktif' ? 'font-semibold text-emerald-700' : 'text-slate-500'}>
                      {o.status}
                    </span>
                  </div>
                </div>
                {canManageUsersAndOutlets && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditOutlet(o)}
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    {state.outlets.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDialog({
                            title: 'Hapus Outlet',
                            message: `Hapus cabang "${o.nama}" dari daftar outlet?`,
                            confirmLabel: 'Hapus Outlet',
                            danger: true,
                            onConfirm: () => deleteOutlet(o.id),
                          })
                        }
                        className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ROW 2: LOYALTY POINTS CONFIG & MEMBERS + BACKUP/RESTORE */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Loyalty Config & Members */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-indigo-600" />
              <h2 className="font-display text-sm font-bold text-slate-900">
                Konfigurasi Poin Loyalitas & Saldo Member
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowMemberModal(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Daftar Member Baru
            </button>
          </div>

          <form onSubmit={handleSaveLoyalty} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">Belanja / 1 Poin (Rp)</label>
              <input
                type="number"
                min={1000}
                value={earnStep}
                onChange={(e) => setEarnStep(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono-code text-xs outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">Nilai Tukar 1 Poin (Rp)</label>
              <input
                type="number"
                min={10}
                value={redeemVal}
                onChange={(e) => setRedeemVal(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono-code text-xs outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">Min. Poin Ditukar</label>
              <input
                type="number"
                min={1}
                value={minRedeem}
                onChange={(e) => setMinRedeem(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono-code text-xs outline-none focus:border-indigo-500"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600"
              >
                Simpan Aturan
              </button>
            </div>
          </form>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {state.customers
              .filter((c) => c.id !== 'CUST-UMUM')
              .map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{c.nama}</div>
                    <div className="text-[11px] text-slate-500">
                      {c.phone} · {c.tier}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-code font-bold text-indigo-700">{c.points} pts</div>
                    <div className="text-[10px] text-slate-500">
                      ≈ {formatRp(c.points * state.loyaltyConfig.redeemPointValue)}
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>

        {/* Data Persistence & Backup */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5">
          <div>
            <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-3">
              <Database className="h-4 w-4 text-indigo-600" />
              <h2 className="font-display text-sm font-bold text-slate-900">
                Persistensi Data & Backup Database
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Seluruh transaksi kasir, stok gudang, jurnal buku besar, hutang/piutang, dan voucher disimpan otomatis di penyimpanan lokal peramban (<span className="font-mono-code">localStorage</span>). Gunakan fitur backup JSON secara berkala untuk arsip lokal.
            </p>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={exportBackupJson}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Download className="h-4 w-4" />
                Unduh Backup Database (.JSON)
              </button>

              <button
                type="button"
                onClick={() => restoreInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Upload className="h-4 w-4" />
                Pulihkan dari File Backup (.JSON)
              </button>
              <input
                ref={restoreInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleRestoreFile}
                className="hidden"
              />
            </div>
          </div>

          <div className="mt-5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() =>
                setConfirmDialog({
                  title: 'Reset Data ke Kondisi Awal Demo',
                  message:
                    'Semua transaksi, perubahan stok, jurnal, dan konfigurasi yang belum di-backup akan dikembalikan ke data seed awal. Lanjutkan?',
                  confirmLabel: 'Reset Data Demo',
                  danger: true,
                  onConfirm: resetDemoData,
                })
              }
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Semua Data ke Seed Awal
            </button>
          </div>
        </div>
      </div>

      {/* ROW 3: AUDIT TRAIL + GOOGLE APPS SCRIPT WEBHOOK */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Audit Trail */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-indigo-600" />
              <h2 className="font-display text-sm font-bold text-slate-900">
                Immutable Audit Trail Log ({state.auditLogs.length})
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">Tercatat otomatis di setiap otorisasi</span>
          </div>
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-slate-200 bg-white text-[11px] font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2">Waktu</th>
                  <th className="px-4 py-2">Pelaku</th>
                  <th className="px-4 py-2">Aktivitas</th>
                  <th className="px-4 py-2">Otorisasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.auditLogs.map((log, i) => (
                  <tr key={i} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-2 font-mono-code text-[11px] text-slate-500">
                      {log.waktu}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 font-medium text-slate-800">{log.pelaku}</td>
                    <td className="px-4 py-2 text-slate-700">{log.aksi}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-[11px] font-semibold text-indigo-700">
                      {log.otorisasi}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Google Apps Script Sync Panel */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5">
          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <CloudUpload className="h-4 w-4 text-indigo-600" />
              <h2 className="font-display text-sm font-bold text-slate-900">
                Integrasi Google Sheets (Kode.gs)
              </h2>
            </div>
            <button
              type="button"
              onClick={handleCopyGas}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              {copiedGas ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
              {copiedGas ? 'Tersalin' : 'Salin Skrip'}
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Web App URL (Google Apps Script)
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  placeholder="https://script.google.com/macros/s/.../exec"
                  value={gasUrl}
                  onChange={(e) => setGasUrl(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 font-mono-code text-[11px] outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => saveGasWebhookUrl(gasUrl.trim())}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600"
                >
                  Simpan
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              <span className="text-slate-600">
                Antrean Sinkronisasi Offline: <strong className="text-slate-900">{state.offlineQueue.length}</strong>
              </span>
              <button
                type="button"
                onClick={() => void syncOfflineQueue()}
                className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-800"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Sinkronkan Sekarang
              </button>
            </div>

            <pre className="max-h-44 overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono-code text-[10px] leading-relaxed text-slate-200">
              {GAS_SCRIPT_TEMPLATE}
            </pre>
          </div>
        </div>
      </div>

      {/* MODAL: ADD / EDIT USER */}
      {showUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="font-display text-base font-bold text-slate-900">
                {editingUserId ? 'Edit Pengguna' : 'Tambah Pengguna Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setShowUserModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="space-y-3.5 p-5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Username</label>
                  <input
                    type="text"
                    required
                    value={uUsername}
                    onChange={(e) => setUUsername(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Password</label>
                  <input
                    type="text"
                    required
                    value={uPassword}
                    onChange={(e) => setUPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={uNama}
                  onChange={(e) => setUNama(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Peran (Role)</label>
                  <select
                    value={uRole}
                    onChange={(e) => setURole(e.target.value as UserRole)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  >
                    <option value="Kasir (Maker)">Kasir (Maker)</option>
                    <option value="Supervisor (Checker)">Supervisor (Checker)</option>
                    <option value="Manajer (Approver)">Manajer (Approver)</option>
                    <option value="Super Admin">Super Admin</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">PIN Otorisasi (4 Digit)</label>
                  <input
                    type="text"
                    maxLength={6}
                    disabled={uRole === 'Kasir (Maker)'}
                    placeholder={uRole === 'Kasir (Maker)' ? 'Tidak diperlukan' : '9999'}
                    value={uPin}
                    onChange={(e) => setUPin(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs outline-none focus:border-indigo-500 disabled:bg-slate-100"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setShowUserModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Simpan Pengguna
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT OUTLET */}
      {showOutletModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="font-display text-base font-bold text-slate-900">
                {editingOutletId ? 'Edit Cabang Outlet' : 'Tambah Cabang Outlet'}
              </h3>
              <button
                type="button"
                onClick={() => setShowOutletModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveOutlet} className="space-y-3.5 p-5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Kode Outlet</label>
                  <input
                    type="text"
                    required
                    value={oId}
                    onChange={(e) => setOId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
                  <select
                    value={oStatus}
                    onChange={(e) => setOStatus(e.target.value as 'Aktif' | 'Non-Aktif')}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Non-Aktif">Non-Aktif</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Cabang</label>
                <input
                  type="text"
                  required
                  value={oNama}
                  onChange={(e) => setONama(e.target.value)}
                  placeholder="Contoh: Cabang Bandung — Dago"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Alamat Lengkap</label>
                <input
                  type="text"
                  required
                  value={oAlamat}
                  onChange={(e) => setOAlamat(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Telepon</label>
                <input
                  type="text"
                  required
                  value={oTelepon}
                  onChange={(e) => setOTelepon(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setShowOutletModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Simpan Outlet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD MEMBER */}
      {showMemberModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="font-display text-base font-bold text-slate-900">Registrasi Member Loyalitas</h3>
              <button
                type="button"
                onClick={() => setShowMemberModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddMember} className="space-y-3.5 p-5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Pelanggan</label>
                <input
                  type="text"
                  required
                  value={mNama}
                  onChange={(e) => setMNama(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">No. WhatsApp / HP</label>
                <input
                  type="text"
                  required
                  value={mPhone}
                  onChange={(e) => setMPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono-code text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Tingkat Keanggotaan</label>
                <select
                  value={mTier}
                  onChange={(e) => setMTier(e.target.value as 'Silver Member' | 'Gold Member')}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                >
                  <option value="Silver Member">Silver Member</option>
                  <option value="Gold Member">Gold Member</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setShowMemberModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Daftarkan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CUSTOM CONFIRM DIALOG */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3 className="font-display text-base font-bold text-slate-900">{confirmDialog.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">{confirmDialog.message}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmDialog.onConfirm();
                  setConfirmDialog(null);
                }}
                className={`rounded-lg px-4 py-2 text-xs font-semibold text-white ${
                  confirmDialog.danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
