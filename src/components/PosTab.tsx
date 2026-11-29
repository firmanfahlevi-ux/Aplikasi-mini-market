import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  PauseCircle,
  PlayCircle,
  Printer,
  QrCode,
  ScanBarcode,
  Search,
  ShoppingBag,
  Smartphone,
  Ticket,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { CartItem, PaymentMethod, TransactionRecord } from '../types/erp';
import { formatRp } from '../utils/format';
import { PinModal } from './PinModal';
import { WhatsAppReceiptSection } from './WhatsAppReceiptSection';

export const PosTab: React.FC = () => {
  const {
    state,
    processCheckout,
    addCustomerMember,
    parkCart,
    removeParkedCart,
    showToast,
    triggerPrint,
    setActiveTab,
    setServiceFeeEnabled,
  } = useErp();

  const barcodeRef = useRef<HTMLInputElement>(null);

  const [barcodeInput, setBarcodeInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('Semua');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerId, setCustomerId] = useState('UMUM');
  const [redeemPoints, setRedeemPoints] = useState(false);
  const [voucherInput, setVoucherInput] = useState('');
  const [appliedVoucherCode, setAppliedVoucherCode] = useState<string | null>(null);
  const [manualDiscount, setManualDiscount] = useState(0);
  const [discountApprover, setDiscountApprover] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('TUNAI');
  const [cashReceived, setCashReceived] = useState('');
  const [instansiEmpId, setInstansiEmpId] = useState(state.instansiEmployees[0]?.id || '');

  // Modals
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [newMemberOpen, setNewMemberOpen] = useState(false);
  const [receiptTrx, setReceiptTrx] = useState<TransactionRecord | null>(null);

  // New Member Form State
  const [mbrName, setMbrName] = useState('');
  const [mbrPhone, setMbrPhone] = useState('');
  const [mbrTier, setMbrTier] = useState<'Silver Member' | 'Gold Member'>('Silver Member');
  const [mbrPoints, setMbrPoints] = useState('0');

  useEffect(() => {
    if (!instansiEmpId && state.instansiEmployees.length > 0) {
      setInstansiEmpId(state.instansiEmployees[0].id);
    }
  }, [instansiEmpId, state.instansiEmployees]);

  // Keyboard shortcuts for cashier speed: F2 focus scanner, F4 exact cash
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        barcodeRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(state.products.map((p) => p.kategori)))],
    [state.products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.products.filter((p) => {
      const okCat = activeCategory === 'Semua' || p.kategori === activeCategory;
      const okSearch =
        !q ||
        p.nama.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.includes(q);
      return okCat && okSearch;
    });
  }, [state.products, activeCategory, searchQuery]);

  const selectedCustomer = useMemo(
    () => state.customers.find((c) => c.id === customerId) || null,
    [state.customers, customerId]
  );

  const appliedVoucher = useMemo(
    () =>
      appliedVoucherCode
        ? state.vouchers.find((v) => v.code === appliedVoucherCode && v.status === 'Aktif') || null
        : null,
    [state.vouchers, appliedVoucherCode]
  );

  const totals = useMemo(() => {
    const subtotal = cart.reduce((s, i) => s + i.harga * i.qty, 0);
    const bkpSubtotal = cart.filter((i) => i.isBkp).reduce((s, i) => s + i.harga * i.qty, 0);

    const tierDiscount =
      selectedCustomer && selectedCustomer.tier === 'Gold Member' ? Math.round(subtotal * 0.02) : 0;
    const diskon = Math.min(subtotal, manualDiscount + tierDiscount);
    const voucherDiscount = appliedVoucher
      ? Math.min(Math.max(0, subtotal - diskon), appliedVoucher.value)
      : 0;

    let pointsRedeemed = 0;
    let pointDiscount = 0;
    if (
      selectedCustomer &&
      redeemPoints &&
      selectedCustomer.points >= state.loyaltyConfig.minRedeemPoints
    ) {
      const maxNeed = Math.max(0, subtotal - diskon - voucherDiscount);
      const maxPts = Math.floor(maxNeed / state.loyaltyConfig.redeemPointValue);
      pointsRedeemed = Math.min(selectedCustomer.points, maxPts);
      pointDiscount = pointsRedeemed * state.loyaltyConfig.redeemPointValue;
    }

    const netBase = Math.max(0, subtotal - diskon - voucherDiscount - pointDiscount);
    const ratio = subtotal > 0 ? netBase / subtotal : 0;
    const ppn = Math.round(bkpSubtotal * ratio * 0.11);
    const beforeFee = netBase + ppn;

    const adminFee = !state.serviceFeeEnabled
      ? 0
      : paymentMethod === 'QRIS'
      ? Math.round(beforeFee * 0.007)
      : paymentMethod === 'EDC'
      ? Math.round(beforeFee * 0.015)
      : paymentMethod === 'EWALLET'
      ? Math.round(beforeFee * 0.01)
      : 0;

    const grandTotal = beforeFee + adminFee;
    const pointsEarned = selectedCustomer
      ? Math.floor(grandTotal / state.loyaltyConfig.earnStepAmount)
      : 0;

    return {
      subtotal,
      diskon,
      voucherDiscount,
      pointsRedeemed,
      pointDiscount,
      ppn,
      adminFee,
      grandTotal,
      pointsEarned,
    };
  }, [
    cart,
    selectedCustomer,
    manualDiscount,
    appliedVoucher,
    redeemPoints,
    state.loyaltyConfig,
    state.serviceFeeEnabled,
    paymentMethod,
  ]);

  const cashChange = Math.max(0, (Number(cashReceived) || 0) - totals.grandTotal);

  const selectedInstansiEmp = state.instansiEmployees.find((e) => e.id === instansiEmpId);
  const instansiRemainingLimit = useMemo(() => {
    if (!selectedInstansiEmp) return 0;
    const used = state.corporateReceivables
      .filter((r) => r.empId === selectedInstansiEmp.id && r.status === 'Belum Lunas')
      .reduce((s, r) => s + r.amount, 0);
    return Math.max(0, selectedInstansiEmp.monthlyLimit - used);
  }, [selectedInstansiEmp, state.corporateReceivables]);

  const addToCart = (sku: string) => {
    const prod = state.products.find((p) => p.sku === sku);
    if (!prod || prod.stok <= 0) return;

    setCart((prev) => {
      const existing = prev.find((i) => i.sku === sku);
      if (existing) {
        if (existing.qty + 1 > prod.stok) {
          showToast(
            'Stok Maksimal',
            `Stok ${prod.nama} hanya tersedia ${prod.stok} ${prod.satuanJual}.`,
            'warning'
          );
          return prev;
        }
        return prev.map((i) => (i.sku === sku ? { ...i, qty: i.qty + 1 } : i));
      }
      return [
        ...prev,
        {
          sku: prod.sku,
          nama: prod.nama,
          harga: prod.hargaJual,
          hpp: prod.hpp,
          isBkp: prod.statusPpn === 'BKP',
          qty: 1,
        },
      ];
    });
  };

  const updateQty = (sku: string, delta: number) => {
    const prod = state.products.find((p) => p.sku === sku);
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.sku !== sku) return item;
          const next = item.qty + delta;
          if (prod && next > prod.stok) {
            showToast('Stok Terbatas', `Maksimal stok tersedia: ${prod.stok}.`, 'warning');
            return item;
          }
          return { ...item, qty: next };
        })
        .filter((i) => i.qty > 0)
    );
  };

  const clearCart = () => {
    setCart([]);
    setManualDiscount(0);
    setDiscountApprover(null);
    setAppliedVoucherCode(null);
    setRedeemPoints(false);
    setCashReceived('');
  };

  const applyVoucherCode = (raw: string) => {
    const code = raw.trim().toUpperCase();
    if (!code) return;
    const vcr = state.vouchers.find((v) => v.code.toUpperCase() === code);
    if (!vcr) {
      showToast('Voucher Tidak Valid', `Kode voucher ${code} tidak ditemukan.`, 'error');
      return;
    }
    if (vcr.status !== 'Aktif') {
      showToast('Voucher Sudah Terpakai', `Voucher ${code} berstatus ${vcr.status}.`, 'warning');
      return;
    }
    if (totals.subtotal < vcr.minSpend) {
      showToast(
        'Minimal Belanja Kurang',
        `Voucher ${code} mensyaratkan minimal belanja ${formatRp(vcr.minSpend)}.`,
        'warning'
      );
      return;
    }
    setAppliedVoucherCode(vcr.code);
    setVoucherInput('');
    showToast('Voucher Diterapkan', `Potongan ${formatRp(vcr.value)} dari ${vcr.code} aktif.`);
  };

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const code = barcodeInput.trim();
    if (!code) return;
    if (code.toUpperCase().startsWith('VCR-')) {
      applyVoucherCode(code);
      setBarcodeInput('');
      return;
    }
    const prod = state.products.find(
      (p) => p.barcode === code || p.sku.toLowerCase() === code.toLowerCase()
    );
    if (prod) {
      addToCart(prod.sku);
      setBarcodeInput('');
    } else {
      showToast('Barcode Tidak Dikenal', `Kode "${code}" tidak ditemukan di master produk.`, 'warning');
    }
  };

  const handleCheckout = () => {
    const trx = processCheckout({
      cart,
      paymentMethod,
      customerId,
      manualDiscount,
      discountApprover,
      voucherCode: appliedVoucherCode,
      redeemPoints,
      cashReceived: Number(cashReceived) || 0,
      instansiEmpId: paymentMethod === 'PIUTANG_INSTANSI' ? instansiEmpId : null,
    });
    if (trx) {
      setReceiptTrx(trx);
      clearCart();
    }
  };

  const handleParkCart = () => {
    if (cart.length === 0) return;
    const label = selectedCustomer ? selectedCustomer.nama : `Antrean #${state.parkedCarts.length + 1}`;
    parkCart(label, customerId, cart);
    clearCart();
  };

  const handleResumeParkedCart = (parkedId: string) => {
    const found = state.parkedCarts.find((c) => c.id === parkedId);
    if (!found) return;
    setCart(found.items);
    setCustomerId(found.customerId);
    removeParkedCart(parkedId);
    showToast('Struk Dilanjutkan', `Keranjang "${found.label}" dimuat kembali ke kasir.`);
  };

  const handleAddMemberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const created = addCustomerMember({
      nama: mbrName.trim(),
      phone: mbrPhone.trim(),
      tier: mbrTier,
      points: Math.max(0, Number(mbrPoints) || 0),
    });
    setCustomerId(created.id);
    setMbrName('');
    setMbrPhone('');
    setMbrPoints('0');
    setNewMemberOpen(false);
  };

  const nextInvoiceLabel = `INV/${new Date().toISOString().slice(0, 7).replace('-', '')}/${String(
    state.invoiceCounter
  ).padStart(4, '0')}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT: Scanner, Filters & Product Grid (7 cols) */}
      <div className="lg:col-span-7 space-y-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <ScanBarcode className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={barcodeRef}
                type="text"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                onKeyDown={handleBarcodeEnter}
                placeholder="Scan Barcode / SKU / Voucher lalu ENTER (F2)..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div className="relative sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama produk..."
                className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  activeCategory === cat
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Parked / Held Carts Strip */}
        {state.parkedCarts.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-amber-900">
              Struk Ditunda ({state.parkedCarts.length}):
            </span>
            <div className="flex flex-wrap gap-2">
              {state.parkedCarts.map((pc) => (
                <div key={pc.id} className="inline-flex items-center gap-1 bg-white border border-amber-300 rounded-lg px-2.5 py-1">
                  <button
                    type="button"
                    onClick={() => handleResumeParkedCart(pc.id)}
                    className="flex items-center gap-1 font-semibold text-slate-900 hover:text-emerald-700 cursor-pointer"
                  >
                    <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{pc.label}</span>
                    <span className="text-slate-400 font-mono-code">({pc.items.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeParkedCart(pc.id)}
                    className="text-slate-400 hover:text-rose-600 ml-1 cursor-pointer"
                    aria-label="Hapus struk ditunda"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Product Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[640px] overflow-y-auto pr-1">
          {filteredProducts.map((p) => {
            const isLow = p.stok <= p.minStok;
            return (
              <button
                key={p.sku}
                type="button"
                disabled={p.stok <= 0}
                onClick={() => addToCart(p.sku)}
                className={`text-left p-3.5 bg-white rounded-xl border transition-colors flex flex-col justify-between gap-2.5 ${
                  p.stok <= 0
                    ? 'opacity-50 border-slate-200 cursor-not-allowed'
                    : 'border-slate-200 hover:border-emerald-500 cursor-pointer'
                }`}
              >
                <div>
                  <p className="text-[11px] text-slate-500 font-mono-code">
                    {p.sku} · {p.statusPpn}
                  </p>
                  <p className="font-display font-semibold text-xs text-slate-900 mt-1 line-clamp-2 leading-snug">
                    {p.nama}
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-end justify-between gap-1">
                  <div>
                    <p className="text-sm font-bold text-emerald-700 font-mono-code">
                      {formatRp(p.hargaJual)}
                    </p>
                    <p className="text-[10px] text-slate-400">per {p.satuanJual}</p>
                  </div>
                  <span
                    className={`text-[11px] font-mono-code font-semibold ${
                      isLow ? 'text-amber-700' : 'text-slate-600'
                    }`}
                  >
                    Stok {p.stok}
                  </span>
                </div>
              </button>
            );
          })}
          {filteredProducts.length === 0 && (
            <div className="col-span-full py-12 text-center bg-white rounded-xl border border-slate-200 text-xs text-slate-500">
              Produk tidak ditemukan. Coba kata kunci lain atau tambahkan di menu Master Produk.
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Active Cart & Multi-Payment Panel (5 cols) */}
      <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 flex flex-col sticky top-20">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-sm text-slate-900 flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-emerald-600" />
              <span>Keranjang Belanja</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Faktur: <span className="font-mono-code font-semibold text-slate-700">{nextInvoiceLabel}</span>
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {cart.length > 0 && (
              <button
                type="button"
                onClick={handleParkCart}
                title="Tunda struk sementara"
                className="text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2.5 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer"
              >
                <PauseCircle className="w-3.5 h-3.5" />
                <span>Tunda</span>
              </button>
            )}
            <button
              type="button"
              onClick={clearCart}
              className="text-xs font-semibold text-rose-600 hover:bg-rose-50 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              Kosongkan
            </button>
          </div>
        </div>

        {/* Customer & Loyalty */}
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-600 flex items-center gap-1.5 shrink-0">
              <Award className="w-4 h-4 text-amber-600" />
              Pelanggan
            </span>
            <div className="flex items-center gap-1.5 flex-1 justify-end min-w-0">
              <select
                value={customerId}
                onChange={(e) => {
                  setCustomerId(e.target.value);
                  setRedeemPoints(false);
                }}
                className="max-w-[220px] text-xs bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-medium truncate focus:outline-none focus:ring-1 focus:ring-emerald-600"
              >
                <option value="UMUM">Pelanggan Umum (Non-Member)</option>
                {state.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama} ({c.tier} · {c.points} Poin)
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setNewMemberOpen(true)}
                className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-[11px] flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Member</span>
              </button>
            </div>
          </div>

          {selectedCustomer && (
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2 text-[11px]">
              <div className="text-slate-600 font-mono-code">
                Saldo: <strong className="text-amber-700">{selectedCustomer.points}</strong> · Dapat:{' '}
                <strong className="text-emerald-700">+{totals.pointsEarned}</strong>
              </div>
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none font-semibold text-amber-900">
                <input
                  type="checkbox"
                  checked={redeemPoints}
                  disabled={selectedCustomer.points < state.loyaltyConfig.minRedeemPoints}
                  onChange={(e) => setRedeemPoints(e.target.checked)}
                  className="accent-amber-600 rounded"
                />
                <span>
                  Tukar Poin ({formatRp(selectedCustomer.points * state.loyaltyConfig.redeemPointValue)})
                </span>
              </label>
            </div>
          )}
        </div>

        {/* Cart Items */}
        <div className="p-4 max-h-[270px] overflow-y-auto divide-y divide-slate-100">
          {cart.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">
              Keranjang kosong. Scan barcode atau pilih produk di sebelah kiri.
            </p>
          ) : (
            cart.map((item) => (
              <div key={item.sku} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900 truncate">{item.nama}</p>
                  <p className="text-[11px] text-slate-500 font-mono-code">
                    {formatRp(item.harga)} × {item.qty} {item.isBkp ? '· BKP' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateQty(item.sku, -1)}
                    className="w-7 h-7 rounded-md bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-7 text-center font-mono-code font-bold">{item.qty}</span>
                  <button
                    type="button"
                    onClick={() => updateQty(item.sku, 1)}
                    className="w-7 h-7 rounded-md bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 cursor-pointer"
                  >
                    +
                  </button>
                </div>
                <div className="w-24 text-right font-mono-code font-bold text-slate-900">
                  {formatRp(item.harga * item.qty)}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Voucher + Tax Breakdown */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-2 text-xs">
          <div className="pb-2.5 mb-1 border-b border-slate-200 space-y-2">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Ticket className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={voucherInput}
                  onChange={(e) => setVoucherInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      applyVoucherCode(voucherInput);
                    }
                  }}
                  placeholder="Scan / ketik kode voucher..."
                  className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono-code text-[11px] font-semibold uppercase focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
              <button
                type="button"
                onClick={() => applyVoucherCode(voucherInput)}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-[11px] cursor-pointer"
              >
                Pakai
              </button>
            </div>
            {appliedVoucher && (
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px]">
                <span className="font-mono-code font-semibold">
                  {appliedVoucher.code} (−{formatRp(totals.voucherDiscount)})
                </span>
                <button
                  type="button"
                  onClick={() => setAppliedVoucherCode(null)}
                  className="text-rose-600 hover:text-rose-800 font-semibold cursor-pointer"
                >
                  Hapus
                </button>
              </div>
            )}
          </div>

          <div className="flex justify-between text-slate-600">
            <span>Subtotal Barang</span>
            <span className="font-mono-code font-semibold text-slate-900">{formatRp(totals.subtotal)}</span>
          </div>
          <div className="flex justify-between items-center text-slate-600">
            <div className="flex items-center gap-2">
              <span>Diskon Manual / Member</span>
              <button
                type="button"
                onClick={() => setPinModalOpen(true)}
                className="text-[11px] font-semibold text-amber-800 hover:underline cursor-pointer"
              >
                + Diskon (PIN)
              </button>
            </div>
            <span className="font-mono-code font-semibold text-rose-600">− {formatRp(totals.diskon)}</span>
          </div>
          {totals.voucherDiscount > 0 && (
            <div className="flex justify-between text-emerald-700 font-medium">
              <span>Potongan Voucher ({appliedVoucher?.code})</span>
              <span className="font-mono-code font-semibold">− {formatRp(totals.voucherDiscount)}</span>
            </div>
          )}
          {totals.pointDiscount > 0 && (
            <div className="flex justify-between text-amber-700 font-medium">
              <span>Tukar Poin ({totals.pointsRedeemed} Poin)</span>
              <span className="font-mono-code font-semibold">− {formatRp(totals.pointDiscount)}</span>
            </div>
          )}
          <div className="flex justify-between text-slate-600">
            <span>PPN Keluaran (11% item BKP)</span>
            <span className="font-mono-code font-semibold text-slate-900">{formatRp(totals.ppn)}</span>
          </div>
          <div className="flex justify-between items-center text-slate-600">
            <div className="flex items-center gap-2">
              <span>Biaya Layanan Pembayaran</span>
              <button
                type="button"
                onClick={() => setServiceFeeEnabled(!state.serviceFeeEnabled)}
                className={`text-[11px] font-semibold cursor-pointer hover:underline ${
                  state.serviceFeeEnabled ? 'text-emerald-700' : 'text-slate-400'
                }`}
                title="Klik untuk mengaktifkan atau menonaktifkan biaya layanan"
              >
                {state.serviceFeeEnabled ? '(Aktif · Nonaktifkan)' : '(Nonaktif · Aktifkan)'}
              </button>
            </div>
            <span
              className={`font-mono-code font-semibold ${
                state.serviceFeeEnabled ? 'text-slate-900' : 'text-slate-400 line-through'
              }`}
            >
              {formatRp(totals.adminFee)}
            </span>
          </div>
          <div className="pt-2.5 border-t border-slate-200 flex justify-between items-center">
            <span className="font-display text-sm font-bold text-slate-900">Total Tagihan</span>
            <span className="text-xl font-bold font-mono-code text-emerald-700">
              {formatRp(totals.grandTotal)}
            </span>
          </div>
        </div>

        {/* Multi-Payment Controls */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="grid grid-cols-5 gap-1.5">
            {(
              [
                { id: 'TUNAI', label: 'Tunai', Icon: Banknote },
                { id: 'QRIS', label: 'QRIS', Icon: QrCode },
                { id: 'EDC', label: 'EDC', Icon: CreditCard },
                { id: 'EWALLET', label: 'E-Wallet', Icon: Smartphone },
                { id: 'PIUTANG_INSTANSI', label: 'Instansi', Icon: Building2 },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = paymentMethod === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
                  className={`py-2 px-1 rounded-lg border text-[11px] font-semibold flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                    active
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="whitespace-nowrap">{label}</span>
                </button>
              );
            })}
          </div>

          {paymentMethod === 'PIUTANG_INSTANSI' && (
            <div className="bg-amber-50 p-3 rounded-lg border border-amber-200 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-amber-950">Karyawan Instansi (Potong Gaji)</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('ap-ar')}
                  className="text-[11px] font-semibold text-amber-800 underline cursor-pointer"
                >
                  Kelola Instansi
                </button>
              </div>
              <select
                value={instansiEmpId}
                onChange={(e) => setInstansiEmpId(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-amber-300 rounded-lg font-medium text-slate-800"
              >
                {state.instansiEmployees.map((emp) => {
                  const inst = state.instansiList.find((i) => i.id === emp.instansiId);
                  return (
                    <option key={emp.id} value={emp.id}>
                      {emp.nama} ({emp.nip}) — {inst?.nama || ''}
                    </option>
                  );
                })}
              </select>
              <p className="text-[11px] text-amber-900 font-mono-code">
                Sisa plafon bulanan: {formatRp(instansiRemainingLimit)}
              </p>
            </div>
          )}

          {paymentMethod === 'TUNAI' && (
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <label className="font-semibold text-slate-700">Uang Diterima (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  placeholder="0"
                  className="w-40 text-right px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-mono-code font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div className="flex gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setCashReceived(String(totals.grandTotal))}
                  className="px-2.5 py-1 bg-white border border-slate-300 hover:bg-slate-100 rounded-md text-[11px] font-semibold cursor-pointer"
                >
                  Uang Pas
                </button>
                {[20000, 50000, 100000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setCashReceived(String((Number(cashReceived) || 0) + val))}
                    className="px-2.5 py-1 bg-white border border-slate-300 hover:bg-slate-100 rounded-md text-[11px] font-mono-code font-semibold cursor-pointer"
                  >
                    +{val / 1000}rb
                  </button>
                ))}
              </div>
              <div className="flex justify-between items-center pt-1.5 border-t border-slate-200">
                <span className="text-slate-600 font-medium">Kembalian</span>
                <span className="font-mono-code font-bold text-slate-900 text-sm">
                  {formatRp(cashChange)}
                </span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleCheckout}
            className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 text-sm cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Proses Pembayaran &amp; Cetak Struk</span>
          </button>
        </div>
      </div>

      {/* PIN Modal for Manual Discount */}
      <PinModal
        open={pinModalOpen}
        title="Otorisasi Diskon Manual"
        description="Masukkan nominal diskon manual dan PIN Supervisor atau Manajer."
        showAmountInput
        onClose={() => setPinModalOpen(false)}
        onAuthorized={(approver, amt) => {
          const val = amt || 0;
          setManualDiscount(val);
          setDiscountApprover(approver.nama);
          showToast('Diskon Disetujui', `Diskon ${formatRp(val)} diotorisasi oleh ${approver.nama}.`);
        }}
      />

      {/* New Member Modal */}
      {newMemberOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display font-bold text-slate-900 text-base">Pendaftaran Member Baru</h3>
                <p className="text-xs text-slate-500 font-mono-code">
                  MBR-{String(state.customers.length + 1).padStart(3, '0')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewMemberOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddMemberSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={mbrName}
                  onChange={(e) => setMbrName(e.target.value)}
                  placeholder="Contoh: Ahmad Fauzi"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">No. HP / WhatsApp *</label>
                  <input
                    type="tel"
                    required
                    value={mbrPhone}
                    onChange={(e) => setMbrPhone(e.target.value)}
                    placeholder="081234567890"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono-code"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tier Member</label>
                  <select
                    value={mbrTier}
                    onChange={(e) => setMbrTier(e.target.value as 'Silver Member' | 'Gold Member')}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                  >
                    <option value="Silver Member">Silver Member</option>
                    <option value="Gold Member">Gold Member (Diskon 2%)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Poin Awal</label>
                <input
                  type="number"
                  min={0}
                  value={mbrPoints}
                  onChange={(e) => setMbrPoints(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono-code font-bold"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewMemberOpen(false)}
                  className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg"
                >
                  Simpan Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Digital Thermal Receipt Preview Modal */}
      {receiptTrx && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full max-h-[92vh] overflow-y-auto p-5 border border-slate-200 shadow-xl space-y-4">
            <div className="p-4 bg-white text-slate-900 font-mono-code text-xs space-y-2 border border-dashed border-slate-300 rounded-lg">
              <div className="text-center border-b border-dashed border-slate-300 pb-2">
                <p className="font-bold text-sm">RETAILPOS MINIMARKET</p>
                <p className="text-[11px]">{receiptTrx.outlet} — Jakarta Selatan</p>
                <p className="text-[10px] text-slate-500">NPWP: 01.234.567.8-012.000</p>
              </div>
              <div className="text-[11px] space-y-0.5 border-b border-dashed border-slate-300 pb-2">
                <div className="flex justify-between"><span>No. Faktur:</span><span className="font-bold">{receiptTrx.noFaktur}</span></div>
                <div className="flex justify-between"><span>Tanggal:</span><span>{receiptTrx.tanggal}</span></div>
                <div className="flex justify-between"><span>Kasir:</span><span>{receiptTrx.kasir}</span></div>
                <div className="flex justify-between"><span>Metode:</span><span>{receiptTrx.metodeBayar}</span></div>
                {receiptTrx.customerName && (
                  <div className="flex justify-between"><span>Member:</span><span>{receiptTrx.customerName}</span></div>
                )}
              </div>
              <div className="space-y-1 border-b border-dashed border-slate-300 pb-2">
                {receiptTrx.items.map((item) => (
                  <div key={item.sku} className="flex justify-between gap-2">
                    <span className="truncate">{item.nama} x{item.qty}</span>
                    <span className="shrink-0">{formatRp(item.harga * item.qty)}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between"><span>Subtotal:</span><span>{formatRp(receiptTrx.subtotal)}</span></div>
                <div className="flex justify-between"><span>Diskon:</span><span>− {formatRp(receiptTrx.diskon)}</span></div>
                {(receiptTrx.voucherDiscount || 0) > 0 && (
                  <div className="flex justify-between"><span>Voucher ({receiptTrx.voucherCode}):</span><span>− {formatRp(receiptTrx.voucherDiscount || 0)}</span></div>
                )}
                {(receiptTrx.pointDiscount || 0) > 0 && (
                  <div className="flex justify-between"><span>Tukar Poin:</span><span>− {formatRp(receiptTrx.pointDiscount || 0)}</span></div>
                )}
                <div className="flex justify-between"><span>PPN (11% BKP):</span><span>{formatRp(receiptTrx.ppn)}</span></div>
                {(receiptTrx.adminFee || 0) > 0 && (
                  <div className="flex justify-between"><span>Biaya Layanan:</span><span>{formatRp(receiptTrx.adminFee)}</span></div>
                )}
                <div className="flex justify-between font-bold text-sm pt-1 border-t border-slate-300">
                  <span>TOTAL:</span><span>{formatRp(receiptTrx.grandTotal)}</span>
                </div>
                <div className="flex justify-between"><span>Bayar:</span><span>{formatRp(receiptTrx.paidAmount ?? receiptTrx.grandTotal)}</span></div>
                <div className="flex justify-between"><span>Kembali:</span><span>{formatRp(receiptTrx.changeAmount || 0)}</span></div>
                {receiptTrx.customerName && (
                  <div className="pt-1 border-t border-dashed border-slate-300 text-[10px]">
                    <div className="flex justify-between"><span>Poin Diperoleh:</span><span className="font-bold">+{receiptTrx.pointsEarned || 0} Poin</span></div>
                    <div className="flex justify-between"><span>Saldo Poin Akhir:</span><span className="font-bold">{receiptTrx.pointsBalanceAfter ?? 0} Poin</span></div>
                  </div>
                )}
              </div>
            </div>

            <WhatsAppReceiptSection trx={receiptTrx} />

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => triggerPrint({ type: 'RECEIPT', trx: receiptTrx })}
                className="flex-1 py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Struk</span>
              </button>
              <button
                type="button"
                onClick={() => setReceiptTrx(null)}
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
