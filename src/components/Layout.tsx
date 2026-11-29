import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpenCheck,
  Boxes,
  Calculator,
  ClipboardList,
  History,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShoppingCart,
  Store,
  Ticket,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ActiveTab } from '../types/erp';

const NAV_GROUPS: Array<{
  title: string;
  items: Array<{ id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    title: 'Utama',
    items: [
      { id: 'dashboard', label: 'Dashboard Keuangan', icon: LayoutDashboard },
      { id: 'pos', label: 'Kasir (POS)', icon: ShoppingCart },
    ],
  },
  {
    title: 'Penjualan & Kas',
    items: [
      { id: 'transactions', label: 'Riwayat & Void', icon: History },
      { id: 'shift', label: 'Tutup Kasir (Shift)', icon: Calculator },
      { id: 'vouchers', label: 'Voucher & Cetak A3', icon: Ticket },
    ],
  },
  {
    title: 'Persediaan & Gudang',
    items: [
      { id: 'inventory', label: 'Produk, PO & Vendor', icon: Boxes },
      { id: 'monthly-so', label: 'Stock Opname Bulanan', icon: ClipboardList },
    ],
  },
  {
    title: 'Keuangan & Akuntansi',
    items: [
      { id: 'accounting', label: 'Akuntansi & Rekon Bank', icon: BookOpenCheck },
      { id: 'ap-ar', label: 'Hutang & Piutang', icon: Landmark },
    ],
  },
  {
    title: 'Sistem',
    items: [{ id: 'audit', label: 'Pengaturan, User & Audit', icon: Settings }],
  },
];

const TAB_TITLES: Record<ActiveTab, { section: string; page: string }> = {
  dashboard: { section: 'Utama', page: 'Dashboard Keuangan' },
  pos: { section: 'Utama', page: 'Terminal Kasir (POS)' },
  transactions: { section: 'Penjualan & Kas', page: 'Riwayat & Void Transaksi' },
  shift: { section: 'Penjualan & Kas', page: 'Tutup Kasir (Blind Count)' },
  vouchers: { section: 'Penjualan & Kas', page: 'Voucher Barcode & Cetak A3' },
  inventory: { section: 'Persediaan & Gudang', page: 'Master Produk, PO & Vendor' },
  'monthly-so': { section: 'Persediaan & Gudang', page: 'Stock Opname Bulanan' },
  accounting: { section: 'Keuangan & Akuntansi', page: 'Akuntansi, Laporan & Rekon Bank' },
  'ap-ar': { section: 'Keuangan & Akuntansi', page: 'Hutang Vendor & Piutang Instansi' },
  audit: { section: 'Sistem', page: 'Pengaturan, User, Outlet & Audit Trail' },
};

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    currentUser,
    activeTab,
    setActiveTab,
    switchActiveOutlet,
    toggleNetworkMode,
    syncOfflineQueue,
    logout,
    toasts,
    dismissToast,
  } = useErp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const lowStockProducts = state.products.filter((p) => p.stok <= p.minStok);
  const lowStockCount = lowStockProducts.length;
  const apDueCount = state.vendorPayables.filter((ap) => ap.totalTagihan > ap.terbayar).length;
  const activeVouchersCount = state.vouchers.filter((v) => v.status === 'Aktif').length;
  const activeOutlets = state.outlets.filter((o) => o.status === 'Aktif');
  const outletOptions = activeOutlets.length ? activeOutlets : state.outlets;

  const getItemCounter = (id: ActiveTab): string | null => {
    if (id === 'inventory' && lowStockCount > 0) return String(lowStockCount);
    if (id === 'ap-ar' && apDueCount > 0) return String(apDueCount);
    if (id === 'vouchers' && activeVouchersCount > 0) return String(activeVouchersCount);
    return null;
  };

  const crumb = TAB_TITLES[activeTab];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-slate-950 text-slate-200 select-none">
      {/* Brand Header */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-800/80 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0">
            <Store className="w-4 h-4 text-white" />
          </div>
          <span className="font-display font-bold text-base tracking-tight text-white whitespace-nowrap">
            RetailPOS <span className="text-emerald-400">ERP</span>
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="Tutup Menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Outlet Switcher inside Sidebar */}
      <div className="px-4 py-3 border-b border-slate-800/80">
        <label className="block text-[11px] font-medium text-slate-400 mb-1">Cabang Aktif</label>
        <select
          value={state.currentOutlet}
          onChange={(e) => switchActiveOutlet(e.target.value)}
          className="w-full bg-slate-900 border border-slate-700/80 text-slate-100 text-xs rounded-lg px-2.5 py-2 focus:outline-none focus:ring-1 focus:ring-emerald-500"
        >
          {outletOptions.map((o) => (
            <option key={o.id} value={o.id}>
              {o.id} — {o.nama}
            </option>
          ))}
        </select>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-2.5 text-[11px] font-semibold text-slate-500 tracking-wide">
              {group.title}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const counter = getItemCounter(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-emerald-600 text-white font-semibold'
                      : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {counter && (
                    <span
                      className={`font-mono-code text-[11px] font-semibold ${
                        isActive ? 'text-emerald-100' : 'text-slate-400'
                      }`}
                    >
                      {counter}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Current User Footer */}
      <div className="p-4 border-t border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white truncate">{currentUser?.nama || '-'}</p>
          <p className="text-[11px] text-slate-400 truncate">{currentUser?.role || '-'}</p>
        </div>
        <button
          type="button"
          onClick={logout}
          title="Keluar / Ganti Pengguna"
          className="p-2 rounded-lg bg-slate-900 hover:bg-rose-600 text-slate-300 hover:text-white transition-colors shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="screen-only min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full shadow-2xl">{renderSidebarContent()}</div>
          <div
            className="flex-1 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean 3-Zone Top Header Bar */}
        <header className="h-14 bg-white border-b border-slate-200 sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Buka Navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">{crumb.section}</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-bold text-slate-900 truncate">{crumb.page}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {state.offlineQueue.length > 0 && (
              <button
                type="button"
                onClick={syncOfflineQueue}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sync Antrean ({state.offlineQueue.length})</span>
              </button>
            )}

            {/* Low-Stock Reorder Point Notification Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifikasi Stok Minimum"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  lowStockCount > 0
                    ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Bell className={`w-3.5 h-3.5 ${lowStockCount > 0 ? 'text-amber-600' : 'text-slate-400'}`} />
                <span className="hidden sm:inline">Stok Min</span>
                <span
                  className={`font-mono-code font-bold ${
                    lowStockCount > 0 ? 'text-rose-700' : 'text-slate-500'
                  }`}
                >
                  {lowStockCount}
                </span>
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden text-xs">
                    <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                      <span className="inline-flex items-center gap-1.5 font-display font-bold text-slate-900">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        Notifikasi Reorder Point ({lowStockCount})
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                      {lowStockProducts.length === 0 ? (
                        <div className="p-4 text-center text-slate-500">
                          Semua stok barang berada di atas batas minimum.
                        </div>
                      ) : (
                        lowStockProducts.map((p) => (
                          <div key={p.sku} className="px-4 py-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">{p.nama}</div>
                              <div className="font-mono-code text-[11px] text-slate-500">
                                {p.sku} · Min: {p.minStok} {p.satuanJual}
                              </div>
                            </div>
                            <span
                              className={`font-mono-code font-bold whitespace-nowrap ${
                                p.stok === 0 ? 'text-rose-700' : 'text-amber-700'
                              }`}
                            >
                              Sisa {p.stok}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="border-t border-slate-200 bg-slate-50 p-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('dashboard');
                          setNotifOpen(false);
                        }}
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-900 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                      >
                        Restock di Dashboard
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('inventory');
                          setNotifOpen(false);
                        }}
                        className="py-1.5 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                      >
                        Master Stok
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={toggleNetworkMode}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                state.isOnline
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
              }`}
            >
              {state.isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>{state.isOnline ? 'Mode Online' : 'Mode Offline'}</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1480px] w-full mx-auto">{children}</main>
      </div>

      {/* Global Toast Stack */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => {
          const tone =
            t.type === 'error'
              ? 'bg-rose-950 text-rose-50 border-rose-700'
              : t.type === 'warning'
              ? 'bg-amber-950 text-amber-50 border-amber-700'
              : 'bg-slate-900 text-white border-slate-700';
          return (
            <div
              key={t.id}
              className={`pointer-events-auto p-3.5 rounded-xl border shadow-lg text-xs flex items-start justify-between gap-3 ${tone}`}
            >
              <div>
                <p className="font-semibold">{t.title}</p>
                <p className="opacity-85 mt-0.5 leading-relaxed">{t.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="opacity-60 hover:opacity-100 shrink-0"
                aria-label="Tutup notifikasi"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
