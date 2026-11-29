import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createInitialSeedState } from '../data/seedData';
import {
  ActiveTab,
  BankMutation,
  CartItem,
  CoaAccount,
  CustomerMember,
  ErpPersistedState,
  Instansi,
  InstansiEmployee,
  JournalEntry,
  LoyaltyConfig,
  Outlet,
  ParkedCart,
  PaymentMethod,
  PrintPayload,
  Product,
  ToastMessage,
  TransactionRecord,
  UserAccount,
  Vendor,
} from '../types/erp';
import { computeLedgerBalances, formatRp, getCurrentTimestamp, getTodayIsoDate } from '../utils/format';

const STORAGE_KEY = 'retailpos_erp_state_v2';

function loadPersistedState(): ErpPersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ErpPersistedState>;
      const seed = createInitialSeedState();
      const mergedPayables = (parsed.vendorPayables || seed.vendorPayables).map((ap) => {
        if (ap.items && ap.items.length > 0) return ap;
        const seedMatch = seed.vendorPayables.find((s) => s.id === ap.id);
        return seedMatch
          ? {
              ...seedMatch,
              ...ap,
              items: seedMatch.items,
              payments: ap.payments || seedMatch.payments,
            }
          : ap;
      });
      return {
        ...seed,
        ...parsed,
        vendorPayables: mergedPayables,
        serviceFeeEnabled: parsed.serviceFeeEnabled ?? true,
        loyaltyConfig: { ...seed.loyaltyConfig, ...(parsed.loyaltyConfig || {}) },
      };
    }
  } catch {
    // Fallback to initial seed
  }
  return createInitialSeedState();
}

interface CheckoutPayload {
  cart: CartItem[];
  paymentMethod: PaymentMethod;
  customerId: string;
  manualDiscount: number;
  discountApprover: string | null;
  voucherCode: string | null;
  redeemPoints: boolean;
  cashReceived: number;
  instansiEmpId: string | null;
}

interface ErpContextValue {
  state: ErpPersistedState;
  currentUser: UserAccount | null;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  showToast: (title: string, message: string, type?: 'success' | 'warning' | 'error') => void;
  printPayload: PrintPayload | null;
  triggerPrint: (payload: PrintPayload) => void;
  clearPrint: () => void;

  // Auth & permissions
  login: (username: string, password: string, outletId: string) => boolean;
  logout: () => void;
  verifyPin: (pin: string, minRole?: 'CHECKER' | 'APPROVER') => UserAccount | null;
  canManageUsersAndOutlets: boolean;
  canSupervisorAction: boolean;
  switchActiveOutlet: (outletId: string) => void;

  // Network & sync
  toggleNetworkMode: () => void;
  syncOfflineQueue: () => Promise<void>;
  saveGasWebhookUrl: (url: string) => void;
  setServiceFeeEnabled: (enabled: boolean) => void;

  // POS & Park Cart
  processCheckout: (payload: CheckoutPayload) => TransactionRecord | null;
  parkCart: (label: string, customerId: string, items: CartItem[]) => void;
  removeParkedCart: (id: string) => void;
  voidTransaction: (noFaktur: string, approver: UserAccount) => void;

  // Shift
  processBlindShiftClosing: (physicalCash: number, checker: UserAccount) => number;

  // Customers / Loyalty
  addCustomerMember: (data: Omit<CustomerMember, 'id'>) => CustomerMember;
  updateLoyaltyConfig: (cfg: LoyaltyConfig) => void;

  // Products / Vendors / PO / Opname
  addProduct: (data: Omit<Product, 'sku'>) => Product;
  updateProduct: (sku: string, patch: Partial<Product>) => void;
  addVendor: (data: Omit<Vendor, 'id'>) => Vendor;
  submitPurchaseOrder: (params: {
    vendorId: string;
    sku: string;
    qtyBeli: number;
    hargaBeli: number;
    payAcc: '2-101' | '1-101';
    dueDays: number;
  }) => boolean;
  submitQuickOpname: (params: {
    sku: string;
    physicalStock: number;
    reason: string;
    approver: UserAccount;
  }) => boolean;

  // Monthly Stock Opname
  createMonthlySoSession: (period: string) => void;
  selectMonthlySoSession: (id: string) => void;
  updateMonthlySoLine: (sku: string, field: 'physicalQty' | 'damagedQty', value: number) => void;
  syncMonthlySoSnapshot: () => void;
  saveMonthlySoDraft: () => void;
  submitMonthlySoToChecker: () => void;
  verifyMonthlySoByChecker: () => void;
  approveMonthlySo: (approver: UserAccount) => void;

  // Accounting & Bank Recon
  addCoaAccount: (acc: CoaAccount) => boolean;
  postManualJournal: (params: {
    date: string;
    ref: string;
    memo: string;
    lines: Array<{ kodeAkun: string; memo: string; debit: number; kredit: number }>;
  }) => boolean;
  addBankMutation: (params: { tanggal: string; type: 'CR' | 'DB'; keterangan: string; amount: number }) => void;
  importBankMutations: (rows: Array<{ tanggal: string; keterangan: string; amount: number }>) => void;
  reconcileBankMutation: (bmId: string) => void;
  autoMatchBankMutations: () => void;

  // AP & Corporate AR
  payVendorPayable: (apId: string, amount: number, sourceAcc: '1-101' | '1-102') => boolean;
  addInstansi: (nama: string, pic: string) => void;
  addInstansiEmployee: (instansiId: string, nip: string, nama: string, monthlyLimit: number) => void;
  settleCorporateAr: (params: {
    instansiId: string;
    period: string;
    settleDate: string;
    channel: 'TUNAI' | 'BANK_MANDIRI' | 'BANK_BCA' | 'BANK_BRI' | 'BANK_BNI';
    refNote: string;
  }) => void;

  // Vouchers
  generateVouchers: (params: {
    title: string;
    value: number;
    qty: number;
    minSpend: number;
    expiry: string;
    prefix: string;
  }) => void;
  setVoucherLogo: (url: string | null, name: string) => void;

  // Users, Outlets, Data Backup
  saveUser: (user: Omit<UserAccount, 'id'>, editId?: string) => boolean;
  deleteUser: (id: string) => void;
  saveOutlet: (outlet: Outlet, editId?: string) => boolean;
  deleteOutlet: (id: string) => void;
  exportBackupJson: () => void;
  importBackupJson: (jsonText: string) => boolean;
  resetDemoData: () => void;
}

const ErpContext = createContext<ErpContextValue | null>(null);

export const ErpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<ErpPersistedState>(() => loadPersistedState());
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('pos');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [printPayload, setPrintPayload] = useState<PrintPayload | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (title: string, message: string, type: 'success' | 'warning' | 'error' = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, title, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  const triggerPrint = useCallback((payload: PrintPayload) => {
    setPrintPayload(payload);
    setTimeout(() => {
      window.print();
    }, 120);
  }, []);

  const clearPrint = useCallback(() => {
    setPrintPayload(null);
  }, []);

  const appendAudit = useCallback(
    (
      prev: ErpPersistedState,
      aksi: string,
      otorisasi: string,
      actorOverride?: string
    ): ErpPersistedState['auditLogs'] => {
      const pelaku =
        actorOverride ||
        (currentUser ? `${currentUser.nama} (${currentUser.role})` : 'Sistem ERP');
      return [
        {
          waktu: getCurrentTimestamp(),
          pelaku,
          aksi,
          otorisasi: otorisasi || 'Direct',
        },
        ...prev.auditLogs,
      ];
    },
    [currentUser]
  );

  const createJournals = (
    existingJournals: JournalEntry[],
    coaList: CoaAccount[],
    rows: Array<{
      tanggal: string;
      noRef: string;
      kodeAkun: string;
      keterangan: string;
      debit: number;
      kredit: number;
    }>
  ): JournalEntry[] => {
    let counter = existingJournals.length;
    const added = rows
      .filter((r) => Math.round(r.debit) > 0 || Math.round(r.kredit) > 0)
      .map((r) => {
        counter += 1;
        const coa = coaList.find((c) => c.kode === r.kodeAkun);
        return {
          id: `JRN-${String(counter).padStart(4, '0')}`,
          tanggal: r.tanggal,
          noRef: r.noRef,
          kodeAkun: r.kodeAkun,
          namaAkun: coa ? coa.nama : 'Akun Umum',
          keterangan: r.keterangan,
          debit: Math.round(r.debit),
          kredit: Math.round(r.kredit),
        };
      });
    return [...existingJournals, ...added];
  };

  const canManageUsersAndOutlets = useMemo(() => {
    if (!currentUser) return false;
    return currentUser.role.includes('Manajer') || currentUser.role.includes('Super Admin');
  }, [currentUser]);

  const canSupervisorAction = useMemo(() => {
    if (!currentUser) return false;
    return !currentUser.role.includes('Kasir');
  }, [currentUser]);

  const login = useCallback(
    (username: string, password: string, outletId: string): boolean => {
      const found = state.users.find(
        (u) => u.username.toLowerCase() === username.trim().toLowerCase() && u.password === password.trim()
      );
      if (!found) return false;
      setCurrentUser(found);
      setState((prev) => ({
        ...prev,
        currentOutlet: outletId || prev.currentOutlet,
        auditLogs: [
          {
            waktu: getCurrentTimestamp(),
            pelaku: `${found.nama} (${found.role})`,
            aksi: `Login berhasil ke terminal ${outletId}`,
            otorisasi: `${found.nama} (${found.role})`,
          },
          ...prev.auditLogs,
        ],
      }));
      setActiveTab('pos');
      showToast('Selamat Datang', `Login sebagai ${found.nama} (${found.role}) di ${outletId}.`);
      return true;
    },
    [state.users, showToast]
  );

  const logout = useCallback(() => {
    if (currentUser) {
      setState((prev) => ({
        ...prev,
        auditLogs: appendAudit(prev, `Logout dari terminal ${prev.currentOutlet}`, currentUser.nama),
      }));
    }
    setCurrentUser(null);
  }, [currentUser, appendAudit]);

  const verifyPin = useCallback(
    (pin: string, minRole: 'CHECKER' | 'APPROVER' = 'CHECKER'): UserAccount | null => {
      const trimmed = pin.trim();
      const matched = state.users.find((u) => {
        if (!u.pin || u.pin !== trimmed) return false;
        if (minRole === 'APPROVER') {
          return u.role.includes('Manajer') || u.role.includes('Super Admin');
        }
        return !u.role.includes('Kasir');
      });
      return matched || null;
    },
    [state.users]
  );

  const switchActiveOutlet = useCallback(
    (outletId: string) => {
      setState((prev) => ({
        ...prev,
        currentOutlet: outletId,
        auditLogs: appendAudit(
          prev,
          `Berpindah cabang operasional ke ${outletId}`,
          currentUser ? currentUser.nama : 'System'
        ),
      }));
      showToast('Cabang Aktif Diperbarui', `Terminal beroperasi pada outlet ${outletId}.`);
    },
    [appendAudit, currentUser, showToast]
  );

  const toggleNetworkMode = useCallback(() => {
    setState((prev) => {
      const next = !prev.isOnline;
      showToast(
        next ? 'Koneksi Online' : 'Mode Offline Aktif',
        next
          ? 'Terminal POS terhubung kembali.'
          : 'Transaksi baru akan disimpan ke antrean lokal hingga sinkronisasi.',
        next ? 'success' : 'warning'
      );
      return { ...prev, isOnline: next };
    });
  }, [showToast]);

  const syncOfflineQueue = useCallback(async () => {
    if (!state.isOnline) {
      showToast('Masih Offline', 'Aktifkan Mode Online terlebih dahulu untuk sinkronisasi.', 'warning');
      return;
    }
    const queueCount = state.offlineQueue.length;
    if (queueCount === 0 && !state.gasWebhookUrl) {
      showToast('Antrean Kosong', 'Tidak ada transaksi offline yang tertunda.');
      return;
    }

    if (state.gasWebhookUrl) {
      try {
        await fetch(state.gasWebhookUrl, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'SYNC_POS_BATCH',
            transactions: state.offlineQueue.length ? state.offlineQueue : state.transactions.slice(0, 10),
            journals: state.journals.slice(-30),
          }),
        });
      } catch {
        // Handle silently for offline/CORS fallback while still recording local sync
      }
    }

    setState((prev) => ({
      ...prev,
      offlineQueue: [],
      auditLogs: appendAudit(
        prev,
        `Sinkronisasi ${queueCount} transaksi antrean offline${prev.gasWebhookUrl ? ' ke Google Apps Script' : ''}`,
        currentUser ? currentUser.nama : 'Kasir'
      ),
    }));
    showToast('Sinkronisasi Berhasil', `${queueCount} transaksi offline berhasil disinkronkan.`);
  }, [state.isOnline, state.offlineQueue, state.gasWebhookUrl, state.transactions, state.journals, appendAudit, currentUser, showToast]);

  const saveGasWebhookUrl = useCallback(
    (url: string) => {
      setState((prev) => ({ ...prev, gasWebhookUrl: url.trim() }));
      showToast('URL Webhook Disimpan', url.trim() ? 'Endpoint Google Apps Script aktif.' : 'URL webhook dikosongkan.');
    },
    [showToast]
  );

  const parkCart = useCallback(
    (label: string, customerId: string, items: CartItem[]) => {
      if (items.length === 0) return;
      const parked: ParkedCart = {
        id: `HOLD-${Date.now().toString().slice(-4)}`,
        label: label.trim() || `Pelanggan #${state.parkedCarts.length + 1}`,
        savedAt: getCurrentTimestamp().slice(11),
        customerId,
        items: JSON.parse(JSON.stringify(items)),
      };
      setState((prev) => ({ ...prev, parkedCarts: [parked, ...prev.parkedCarts] }));
      showToast('Struk Ditunda', `Keranjang "${parked.label}" disimpan sementara.`);
    },
    [state.parkedCarts.length, showToast]
  );

  const removeParkedCart = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      parkedCarts: prev.parkedCarts.filter((c) => c.id !== id),
    }));
  }, []);

  const processCheckout = useCallback(
    (payload: CheckoutPayload): TransactionRecord | null => {
      const {
        cart,
        paymentMethod,
        customerId,
        manualDiscount,
        discountApprover,
        voucherCode,
        redeemPoints,
        cashReceived,
        instansiEmpId,
      } = payload;

      if (cart.length === 0) {
        showToast('Keranjang Kosong', 'Tambahkan minimal 1 produk sebelum memproses pembayaran.', 'warning');
        return null;
      }

      const subtotal = cart.reduce((s, i) => s + i.harga * i.qty, 0);
      const bkpSubtotal = cart.filter((i) => i.isBkp).reduce((s, i) => s + i.harga * i.qty, 0);

      const cust = state.customers.find((c) => c.id === customerId) || null;
      const tierDiscount = cust && cust.tier === 'Gold Member' ? Math.round(subtotal * 0.02) : 0;
      const diskon = Math.min(subtotal, manualDiscount + tierDiscount);

      const vcr = voucherCode
        ? state.vouchers.find((v) => v.code === voucherCode && v.status === 'Aktif') || null
        : null;
      const voucherDiscount = vcr ? Math.min(Math.max(0, subtotal - diskon), vcr.value) : 0;

      let pointsRedeemed = 0;
      let pointDiscount = 0;
      if (cust && redeemPoints && cust.points >= state.loyaltyConfig.minRedeemPoints) {
        const maxNeed = Math.max(0, subtotal - diskon - voucherDiscount);
        const maxPts = Math.floor(maxNeed / state.loyaltyConfig.redeemPointValue);
        pointsRedeemed = Math.min(cust.points, maxPts);
        pointDiscount = pointsRedeemed * state.loyaltyConfig.redeemPointValue;
      }

      const netTaxableBase = Math.max(0, subtotal - diskon - voucherDiscount - pointDiscount);
      const ratioAfterDisc = subtotal > 0 ? netTaxableBase / subtotal : 0;
      const ppn = Math.round(bkpSubtotal * ratioAfterDisc * 0.11);
      const baseBeforeFee = netTaxableBase + ppn;

      const adminFee = !state.serviceFeeEnabled
        ? 0
        : paymentMethod === 'QRIS'
        ? Math.round(baseBeforeFee * 0.007)
        : paymentMethod === 'EDC'
        ? Math.round(baseBeforeFee * 0.015)
        : paymentMethod === 'EWALLET'
        ? Math.round(baseBeforeFee * 0.01)
        : 0;

      const grandTotal = baseBeforeFee + adminFee;
      const pointsEarned = cust ? Math.floor(grandTotal / state.loyaltyConfig.earnStepAmount) : 0;

      let paidAmount = grandTotal;
      let changeAmount = 0;
      if (paymentMethod === 'TUNAI') {
        if (cashReceived < grandTotal) {
          showToast('Uang Tunai Kurang', `Minimal pembayaran tunai adalah ${formatRp(grandTotal)}.`, 'error');
          return null;
        }
        paidAmount = cashReceived;
        changeAmount = cashReceived - grandTotal;
      }

      let instansiEmp: InstansiEmployee | null = null;
      let instansiObj: Instansi | null = null;
      if (paymentMethod === 'PIUTANG_INSTANSI') {
        instansiEmp = state.instansiEmployees.find((e) => e.id === instansiEmpId) || null;
        if (!instansiEmp) {
          showToast('Pilih Karyawan Instansi', 'Silakan pilih karyawan instansi peserta potong gaji.', 'warning');
          return null;
        }
        const emp = instansiEmp;
        instansiObj = state.instansiList.find((i) => i.id === emp.instansiId) || null;
        const usedThisMonth = state.corporateReceivables
          .filter((r) => r.empId === emp.id && r.status === 'Belum Lunas')
          .reduce((s, r) => s + r.amount, 0);
        if (usedThisMonth + grandTotal > emp.monthlyLimit) {
          showToast('Plafon Bulanan Terlampaui', `Sisa plafon ${emp.nama} tidak mencukupi.`, 'error');
          return null;
        }
      }

      const tanggal = getCurrentTimestamp();
      const ymCompact = tanggal.slice(0, 7).replace('-', '');
      const noFaktur = `INV/${ymCompact}/${String(state.invoiceCounter).padStart(4, '0')}`;
      const kasirName = currentUser ? currentUser.nama : 'Kasir POS';

      const totalHpp = cart.reduce((s, item) => s + item.hpp * item.qty, 0);
      const nextPointsBalance = cust ? Math.max(0, cust.points - pointsRedeemed) + pointsEarned : undefined;

      const trx: TransactionRecord = {
        noFaktur,
        tanggal,
        outlet: state.currentOutlet,
        kasir: kasirName,
        metodeBayar: paymentMethod,
        customerId: cust?.id,
        customerName: cust?.nama,
        subtotal,
        diskon,
        voucherCode: vcr ? vcr.code : null,
        voucherDiscount,
        pointsRedeemed,
        pointDiscount,
        pointsEarned,
        pointsBalanceAfter: nextPointsBalance,
        ppn,
        adminFee,
        grandTotal,
        paidAmount,
        changeAmount,
        status: 'Completed',
        approvedBy: instansiObj ? instansiObj.nama : discountApprover || '-',
        items: JSON.parse(JSON.stringify(cart)),
      };

      const debitAccount =
        paymentMethod === 'TUNAI'
          ? '1-101'
          : paymentMethod === 'PIUTANG_INSTANSI'
          ? '1-103'
          : '1-102';

      const journalRows = [
        { tanggal, noRef: noFaktur, kodeAkun: debitAccount, keterangan: `Penjualan ${paymentMethod} ${noFaktur}`, debit: grandTotal, kredit: 0 },
        { tanggal, noRef: noFaktur, kodeAkun: '6-101', keterangan: `Diskon Penjualan ${noFaktur}`, debit: diskon, kredit: 0 },
        { tanggal, noRef: noFaktur, kodeAkun: '6-107', keterangan: `Penukaran Voucher/Poin ${noFaktur}`, debit: voucherDiscount + pointDiscount, kredit: 0 },
        { tanggal, noRef: noFaktur, kodeAkun: '4-101', keterangan: `Pendapatan Penjualan ${noFaktur}`, debit: 0, kredit: subtotal },
        { tanggal, noRef: noFaktur, kodeAkun: '2-102', keterangan: `PPN Keluaran 11% ${noFaktur}`, debit: 0, kredit: ppn },
        { tanggal, noRef: noFaktur, kodeAkun: '4-102', keterangan: `Biaya Layanan ${paymentMethod} ${noFaktur}`, debit: 0, kredit: adminFee },
        { tanggal, noRef: noFaktur, kodeAkun: '5-101', keterangan: `HPP Perpetual ${noFaktur}`, debit: totalHpp, kredit: 0 },
        { tanggal, noRef: noFaktur, kodeAkun: '1-104', keterangan: `Pengurangan Persediaan ${noFaktur}`, debit: 0, kredit: totalHpp },
      ];

      setState((prev) => {
        const nextProducts = prev.products.map((p) => {
          const sold = cart.find((c) => c.sku === p.sku);
          return sold ? { ...p, stok: Math.max(0, p.stok - sold.qty) } : p;
        });

        const nextVouchers = vcr
          ? prev.vouchers.map((v) =>
              v.code === vcr.code ? { ...v, status: 'Terpakai' as const, usedInInvoice: noFaktur } : v
            )
          : prev.vouchers;

        const nextCustomers = cust
          ? prev.customers.map((c) =>
              c.id === cust.id ? { ...c, points: nextPointsBalance ?? c.points } : c
            )
          : prev.customers;

        const nextCorporateAr =
          paymentMethod === 'PIUTANG_INSTANSI' && instansiEmp && instansiObj
            ? [
                {
                  id: `AR-${String(prev.corporateReceivables.length + 1).padStart(3, '0')}`,
                  noFaktur,
                  tanggal,
                  period: tanggal.slice(0, 7),
                  instansiId: instansiObj.id,
                  empId: instansiEmp.id,
                  empNip: instansiEmp.nip,
                  empName: instansiEmp.nama,
                  itemsSummary: cart.map((i) => `${i.nama} (${i.qty})`).join(', '),
                  amount: grandTotal,
                  status: 'Belum Lunas' as const,
                },
                ...prev.corporateReceivables,
              ]
            : prev.corporateReceivables;

        return {
          ...prev,
          invoiceCounter: prev.invoiceCounter + 1,
          products: nextProducts,
          vouchers: nextVouchers,
          customers: nextCustomers,
          corporateReceivables: nextCorporateAr,
          transactions: [trx, ...prev.transactions],
          offlineQueue: !prev.isOnline ? [...prev.offlineQueue, trx] : prev.offlineQueue,
          journals: createJournals(prev.journals, prev.coaList, journalRows),
        };
      });

      showToast('Transaksi Berhasil', `Faktur ${noFaktur} (${formatRp(grandTotal)}) telah dibukukan.`);

      const newlyLowStock = cart
        .map((c) => {
          const prod = state.products.find((p) => p.sku === c.sku);
          if (!prod) return null;
          const remaining = Math.max(0, prod.stok - c.qty);
          return remaining <= prod.minStok ? { prod, remaining } : null;
        })
        .filter((x): x is { prod: Product; remaining: number } => Boolean(x));

      if (newlyLowStock.length > 0) {
        const first = newlyLowStock[0];
        const extra = newlyLowStock.length > 1 ? ` (+${newlyLowStock.length - 1} produk lainnya)` : '';
        showToast(
          'Peringatan Reorder Point',
          `Stok ${first.prod.nama} tersisa ${first.remaining} ${first.prod.satuanJual} (batas min: ${first.prod.minStok})${extra}. Segera lakukan restock.`,
          'warning'
        );
      }

      return trx;
    },
    [state, currentUser, showToast]
  );

  const voidTransaction = useCallback(
    (noFaktur: string, approver: UserAccount) => {
      const trx = state.transactions.find((t) => t.noFaktur === noFaktur);
      if (!trx || trx.status === 'Void') return;

      const tgl = getCurrentTimestamp();
      const totalHpp = (trx.items || []).reduce((s, i) => s + i.hpp * i.qty, 0);
      const creditAcc =
        trx.metodeBayar === 'TUNAI'
          ? '1-101'
          : trx.metodeBayar === 'PIUTANG_INSTANSI'
          ? '1-103'
          : '1-102';

      // Exact balanced double-entry reversal for every single leg
      const promoReversal = (trx.voucherDiscount || 0) + (trx.pointDiscount || 0);
      const reversalRows = [
        { tanggal: tgl, noRef: `VOID-${noFaktur}`, kodeAkun: '4-101', keterangan: `Pembalikan Pendapatan Void ${noFaktur}`, debit: trx.subtotal, kredit: 0 },
        { tanggal: tgl, noRef: `VOID-${noFaktur}`, kodeAkun: '2-102', keterangan: `Pembalikan PPN Void ${noFaktur}`, debit: trx.ppn || 0, kredit: 0 },
        { tanggal: tgl, noRef: `VOID-${noFaktur}`, kodeAkun: '4-102', keterangan: `Pembalikan Biaya Layanan Void ${noFaktur}`, debit: trx.adminFee || 0, kredit: 0 },
        { tanggal: tgl, noRef: `VOID-${noFaktur}`, kodeAkun: creditAcc, keterangan: `Pengembalian Kas/Piutang Void ${noFaktur}`, debit: 0, kredit: trx.grandTotal },
        { tanggal: tgl, noRef: `VOID-${noFaktur}`, kodeAkun: '6-101', keterangan: `Pembalikan Diskon Void ${noFaktur}`, debit: 0, kredit: trx.diskon || 0 },
        { tanggal: tgl, noRef: `VOID-${noFaktur}`, kodeAkun: '6-107', keterangan: `Pembalikan Voucher/Poin Void ${noFaktur}`, debit: 0, kredit: promoReversal },
        { tanggal: tgl, noRef: `VOID-${noFaktur}`, kodeAkun: '1-104', keterangan: `Pengembalian Persediaan Void ${noFaktur}`, debit: totalHpp, kredit: 0 },
        { tanggal: tgl, noRef: `VOID-${noFaktur}`, kodeAkun: '5-101', keterangan: `Pembalikan HPP Void ${noFaktur}`, debit: 0, kredit: totalHpp },
      ];

      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.noFaktur === noFaktur ? { ...t, status: 'Void', approvedBy: `Void by ${approver.nama}` } : t
        ),
        products: prev.products.map((p) => {
          const item = (trx.items || []).find((i) => i.sku === p.sku);
          return item ? { ...p, stok: p.stok + item.qty } : p;
        }),
        vouchers: trx.voucherCode
          ? prev.vouchers.map((v) =>
              v.code === trx.voucherCode ? { ...v, status: 'Aktif', usedInInvoice: null } : v
            )
          : prev.vouchers,
        customers: trx.customerId
          ? prev.customers.map((c) =>
              c.id === trx.customerId
                ? {
                    ...c,
                    points: Math.max(0, c.points - (trx.pointsEarned || 0) + (trx.pointsRedeemed || 0)),
                  }
                : c
            )
          : prev.customers,
        corporateReceivables: prev.corporateReceivables.map((r) =>
          r.noFaktur === noFaktur ? { ...r, status: 'Void' } : r
        ),
        journals: createJournals(prev.journals, prev.coaList, reversalRows),
        auditLogs: appendAudit(
          prev,
          `Pembatalan (Void) faktur ${noFaktur} senilai ${formatRp(trx.grandTotal)}`,
          `PIN: ${approver.nama}`
        ),
      }));

      showToast('Transaksi Di-Void', `Faktur ${noFaktur} dibatalkan, stok & jurnal pembalik telah diposting.`);
    },
    [state.transactions, appendAudit, showToast]
  );

  const processBlindShiftClosing = useCallback(
    (physicalCash: number, checker: UserAccount): number => {
      const ledger = computeLedgerBalances(state.coaList, state.journals);
      const cashSystem = ledger['1-101'] ? ledger['1-101'].saldo : 0;
      const diff = physicalCash - cashSystem;
      const tgl = getCurrentTimestamp();
      const kasir = currentUser ? currentUser.nama : 'Kasir';

      const journalRows: Array<{
        tanggal: string;
        noRef: string;
        kodeAkun: string;
        keterangan: string;
        debit: number;
        kredit: number;
      }> = [];

      if (diff < 0) {
        const shortAmt = Math.abs(diff);
        journalRows.push(
          { tanggal: tgl, noRef: 'SHIFT-CLOSE', kodeAkun: '6-105', keterangan: `Selisih Kurang Kas Shift (${kasir})`, debit: shortAmt, kredit: 0 },
          { tanggal: tgl, noRef: 'SHIFT-CLOSE', kodeAkun: '1-101', keterangan: `Penyesuaian Fisik Kas Laci`, debit: 0, kredit: shortAmt }
        );
      } else if (diff > 0) {
        journalRows.push(
          { tanggal: tgl, noRef: 'SHIFT-CLOSE', kodeAkun: '1-101', keterangan: `Selisih Lebih Kas Shift (${kasir})`, debit: diff, kredit: 0 },
          { tanggal: tgl, noRef: 'SHIFT-CLOSE', kodeAkun: '4-109', keterangan: `Pendapatan Selisih Lebih Kas`, debit: 0, kredit: diff }
        );
      }

      setState((prev) => ({
        ...prev,
        shiftHistory: [
          {
            waktu: tgl,
            outlet: prev.currentOutlet,
            kasir,
            saldoSistem: cashSystem,
            fisikLaci: physicalCash,
            selisih: diff,
            checker: checker.nama,
          },
          ...prev.shiftHistory,
        ],
        journals: createJournals(prev.journals, prev.coaList, journalRows),
        auditLogs: appendAudit(
          prev,
          `Tutup Kasir (Blind Count) oleh ${kasir}, selisih ${formatRp(diff)}`,
          `Checker: ${checker.nama}`
        ),
      }));

      showToast('Shift Ditutup', `Rekonsiliasi laci selesai dengan selisih ${formatRp(diff)}.`);
      return diff;
    },
    [state.coaList, state.journals, currentUser, appendAudit, showToast]
  );

  const addCustomerMember = useCallback(
    (data: Omit<CustomerMember, 'id'>): CustomerMember => {
      const id = `MBR-${String(state.customers.length + 1).padStart(3, '0')}`;
      const member: CustomerMember = { ...data, id };
      setState((prev) => ({
        ...prev,
        customers: [...prev.customers, member],
        auditLogs: appendAudit(
          prev,
          `Pendaftaran member baru ${id}: ${data.nama} (${data.tier})`,
          currentUser ? currentUser.nama : 'Kasir'
        ),
      }));
      showToast('Member Terdaftar', `${data.nama} (${id}) berhasil ditambahkan.`);
      return member;
    },
    [state.customers.length, appendAudit, currentUser, showToast]
  );

  const updateLoyaltyConfig = useCallback(
    (cfg: LoyaltyConfig) => {
      setState((prev) => ({
        ...prev,
        loyaltyConfig: cfg,
        auditLogs: appendAudit(
          prev,
          `Memperbarui aturan poin loyalitas (1 poin/${formatRp(cfg.earnStepAmount)}, tukar ${formatRp(cfg.redeemPointValue)})`,
          currentUser ? currentUser.nama : 'Manajer'
        ),
      }));
      showToast('Pengaturan Disimpan', 'Skema perolehan dan penukaran poin loyalitas diperbarui.');
    },
    [appendAudit, currentUser, showToast]
  );

  const addProduct = useCallback(
    (data: Omit<Product, 'sku'>): Product => {
      const sku = `SKU-${String(state.products.length + 1).padStart(3, '0')}`;
      const product: Product = { ...data, sku };
      const tgl = getCurrentTimestamp();
      const val = product.stok * product.hpp;

      const journalRows =
        val > 0
          ? [
              { tanggal: tgl, noRef: `INIT-${sku}`, kodeAkun: '1-104', keterangan: `Saldo Awal Produk Baru ${product.nama}`, debit: val, kredit: 0 },
              { tanggal: tgl, noRef: `INIT-${sku}`, kodeAkun: '3-101', keterangan: `Modal Saldo Awal Produk ${product.nama}`, debit: 0, kredit: val },
            ]
          : [];

      setState((prev) => ({
        ...prev,
        products: [...prev.products, product],
        journals: createJournals(prev.journals, prev.coaList, journalRows),
        auditLogs: appendAudit(
          prev,
          `Menambahkan produk baru ${sku}: ${product.nama}`,
          currentUser ? currentUser.nama : 'Admin'
        ),
      }));
      showToast('Produk Ditambahkan', `${product.nama} (${sku}) berhasil ditambahkan ke katalog.`);
      return product;
    },
    [state.products.length, appendAudit, currentUser, showToast]
  );

  const updateProduct = useCallback(
    (sku: string, patch: Partial<Product>) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.sku === sku ? { ...p, ...patch } : p)),
        auditLogs: appendAudit(
          prev,
          `Memperbarui data produk ${sku}${patch.nama ? ` (${patch.nama})` : ''}`,
          currentUser ? currentUser.nama : 'Admin'
        ),
      }));
      showToast('Produk Diperbarui', `Perubahan pada ${sku} berhasil disimpan.`);
    },
    [appendAudit, currentUser, showToast]
  );

  const addVendor = useCallback(
    (data: Omit<Vendor, 'id'>): Vendor => {
      const id = `SUP-${String(state.vendors.length + 1).padStart(3, '0')}`;
      const vendor: Vendor = { ...data, id };
      setState((prev) => ({
        ...prev,
        vendors: [...prev.vendors, vendor],
        auditLogs: appendAudit(
          prev,
          `Menambahkan vendor baru ${id}: ${vendor.nama}`,
          currentUser ? currentUser.nama : 'Admin'
        ),
      }));
      showToast('Vendor Ditambahkan', `${vendor.nama} (${id}) berhasil disimpan.`);
      return vendor;
    },
    [state.vendors.length, appendAudit, currentUser, showToast]
  );

  const submitPurchaseOrder = useCallback(
    (params: {
      vendorId: string;
      sku: string;
      qtyBeli: number;
      hargaBeli: number;
      payAcc: '2-101' | '1-101';
      dueDays: number;
    }): boolean => {
      const vendor = state.vendors.find((v) => v.id === params.vendorId);
      const prod = state.products.find((p) => p.sku === params.sku);
      if (!vendor || !prod || params.qtyBeli <= 0 || params.hargaBeli <= 0) {
        showToast('Data PO Belum Lengkap', 'Lengkapi vendor, produk, qty beli, dan harga beli.', 'warning');
        return false;
      }

      const addedRetailQty = params.qtyBeli * prod.konversi;
      const totalCost = params.qtyBeli * params.hargaBeli;
      const newAvgHpp = Math.round((prod.stok * prod.hpp + totalCost) / (prod.stok + addedRetailQty));

      const tgl = getCurrentTimestamp();
      const poNo = `PO-${tgl.slice(0, 7).replace('-', '')}-${String(state.vendorPayables.length + 1).padStart(2, '0')}`;
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + params.dueDays);
      const dueStr = dueDate.toISOString().slice(0, 10);

      const journalRows = [
        { tanggal: tgl, noRef: poNo, kodeAkun: '1-104', keterangan: `Penerimaan PO ${prod.nama} (${params.qtyBeli} ${prod.satuanBeli})`, debit: totalCost, kredit: 0 },
        { tanggal: tgl, noRef: poNo, kodeAkun: params.payAcc, keterangan: `Pembelian PO dari ${vendor.nama}`, debit: 0, kredit: totalCost },
      ];

      const isCashPo = params.payAcc === '1-101';
      const newPoRecord = {
        id: poNo,
        vendorId: vendor.id,
        vendor: vendor.nama,
        tanggalBeli: tgl.slice(0, 10),
        jatuhTempo: isCashPo ? tgl.slice(0, 10) : dueStr,
        totalTagihan: totalCost,
        terbayar: isCashPo ? totalCost : 0,
        status: (isCashPo ? 'Lunas' : 'Belum Lunas') as 'Lunas' | 'Belum Lunas',
        outlet: state.currentOutlet,
        dibuatOleh: currentUser ? currentUser.nama : 'Kasir',
        metodeBayar: (isCashPo ? 'Tunai (Kas Toko)' : 'Kredit (Tempo)') as 'Tunai (Kas Toko)' | 'Kredit (Tempo)',
        items: [
          {
            sku: prod.sku,
            nama: prod.nama,
            satuanBeli: prod.satuanBeli,
            qtyBeli: params.qtyBeli,
            konversi: prod.konversi,
            satuanJual: prod.satuanJual,
            qtyEceran: addedRetailQty,
            hargaBeli: params.hargaBeli,
            subtotal: totalCost,
            hppSebelum: prod.hpp,
            hppSesudah: newAvgHpp,
          },
        ],
        payments: isCashPo
          ? [
              {
                tanggal: tgl,
                noRef: poNo,
                nominal: totalCost,
                sumberDana: '1-101 — Kas Tunai Toko',
                petugas: currentUser ? currentUser.nama : 'Kasir',
              },
            ]
          : [],
      };

      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.sku === prod.sku ? { ...p, stok: p.stok + addedRetailQty, hpp: newAvgHpp } : p
        ),
        vendorPayables: [newPoRecord, ...prev.vendorPayables],
        journals: createJournals(prev.journals, prev.coaList, journalRows),
        auditLogs: appendAudit(
          prev,
          `Penerimaan PO ${poNo} dari ${vendor.nama} (+${addedRetailQty} ${prod.satuanJual})`,
          currentUser ? currentUser.nama : 'Kasir'
        ),
      }));

      showToast(
        'PO Berhasil Diterima',
        `Stok ${prod.nama} bertambah ${addedRetailQty} ${prod.satuanJual} (HPP Baru: ${formatRp(newAvgHpp)}).`
      );
      return true;
    },
    [state.vendors, state.products, state.vendorPayables.length, appendAudit, currentUser, showToast]
  );

  const submitQuickOpname = useCallback(
    (params: { sku: string; physicalStock: number; reason: string; approver: UserAccount }): boolean => {
      const prod = state.products.find((p) => p.sku === params.sku);
      if (!prod) return false;
      const diff = params.physicalStock - prod.stok;
      if (diff === 0) {
        showToast('Tidak Ada Selisih', 'Stok fisik sudah sama dengan stok sistem.', 'warning');
        return false;
      }

      const val = Math.abs(diff) * prod.hpp;
      const tgl = getCurrentTimestamp();
      const journalRows =
        diff < 0
          ? [
              { tanggal: tgl, noRef: `ADJ-${prod.sku}`, kodeAkun: '6-106', keterangan: `Penyusutan Stok ${prod.nama}: ${params.reason}`, debit: val, kredit: 0 },
              { tanggal: tgl, noRef: `ADJ-${prod.sku}`, kodeAkun: '1-104', keterangan: `Pengurangan Persediaan ${prod.nama}`, debit: 0, kredit: val },
            ]
          : [
              { tanggal: tgl, noRef: `ADJ-${prod.sku}`, kodeAkun: '1-104', keterangan: `Selisih Lebih Opname ${prod.nama}`, debit: val, kredit: 0 },
              { tanggal: tgl, noRef: `ADJ-${prod.sku}`, kodeAkun: '4-109', keterangan: `Pendapatan Selisih Opname ${prod.nama}`, debit: 0, kredit: val },
            ];

      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.sku === prod.sku ? { ...p, stok: params.physicalStock } : p
        ),
        journals: createJournals(prev.journals, prev.coaList, journalRows),
        auditLogs: appendAudit(
          prev,
          `Opname cepat ${prod.nama} (selisih ${diff} ${prod.satuanJual})`,
          `PIN: ${params.approver.nama}`
        ),
      }));

      showToast('Opname Diproses', `Stok ${prod.nama} disesuaikan menjadi ${params.physicalStock} ${prod.satuanJual}.`);
      return true;
    },
    [state.products, appendAudit, showToast]
  );

  // Monthly Stock Opname actions
  const createMonthlySoSession = useCallback(
    (period: string) => {
      const id = `SO-${period.replace('-', '')}-${String(state.monthlySoSessions.length + 1).padStart(2, '0')}`;
      setState((prev) => ({
        ...prev,
        activeMonthlySoId: id,
        monthlySoSessions: [
          {
            id,
            period,
            outlet: prev.currentOutlet,
            status: 'Draft',
            maker: currentUser ? currentUser.nama : 'Kasir',
            checker: '-',
            approver: '-',
            lines: prev.products.map((p) => ({
              sku: p.sku,
              nama: p.nama,
              kategori: p.kategori,
              statusPpn: p.statusPpn,
              hpp: p.hpp,
              systemQty: p.stok,
              physicalQty: p.stok,
              damagedQty: 0,
            })),
          },
          ...prev.monthlySoSessions,
        ],
      }));
      showToast('Sesi SO Dibuat', `Sesi Stock Opname ${id} siap diisi.`);
    },
    [state.monthlySoSessions.length, currentUser, showToast]
  );

  const selectMonthlySoSession = useCallback((id: string) => {
    setState((prev) => ({ ...prev, activeMonthlySoId: id }));
  }, []);

  const updateMonthlySoLine = useCallback((sku: string, field: 'physicalQty' | 'damagedQty', value: number) => {
    setState((prev) => ({
      ...prev,
      monthlySoSessions: prev.monthlySoSessions.map((s) => {
        if (s.id !== prev.activeMonthlySoId || s.status === 'Approved') return s;
        return {
          ...s,
          lines: s.lines.map((l) => (l.sku === sku ? { ...l, [field]: Math.max(0, value) } : l)),
        };
      }),
    }));
  }, []);

  const syncMonthlySoSnapshot = useCallback(() => {
    setState((prev) => ({
      ...prev,
      monthlySoSessions: prev.monthlySoSessions.map((s) => {
        if (s.id !== prev.activeMonthlySoId || s.status === 'Approved') return s;
        const existingSkus = new Set(s.lines.map((l) => l.sku));
        const updatedLines = s.lines.map((l) => {
          const prod = prev.products.find((p) => p.sku === l.sku);
          return prod ? { ...l, systemQty: prod.stok, hpp: prod.hpp } : l;
        });
        const newLines = prev.products
          .filter((p) => !existingSkus.has(p.sku))
          .map((p) => ({
            sku: p.sku,
            nama: p.nama,
            kategori: p.kategori,
            statusPpn: p.statusPpn,
            hpp: p.hpp,
            systemQty: p.stok,
            physicalQty: p.stok,
            damagedQty: 0,
          }));
        return { ...s, lines: [...updatedLines, ...newLines] };
      }),
    }));
    showToast('Snapshot Diperbarui', 'Saldo stok sistem terkini disinkronkan ke kertas kerja SO.');
  }, [showToast]);

  const saveMonthlySoDraft = useCallback(() => {
    setState((prev) => ({
      ...prev,
      monthlySoSessions: prev.monthlySoSessions.map((s) =>
        s.id === prev.activeMonthlySoId && s.status !== 'Approved'
          ? { ...s, maker: currentUser ? currentUser.nama : s.maker }
          : s
      ),
    }));
    showToast('Draf Tersimpan', 'Kertas kerja Stock Opname bulanan berhasil disimpan.');
  }, [currentUser, showToast]);

  const submitMonthlySoToChecker = useCallback(() => {
    setState((prev) => {
      const target = prev.monthlySoSessions.find((s) => s.id === prev.activeMonthlySoId);
      if (!target || target.status === 'Approved') return prev;
      const maker = currentUser ? currentUser.nama : target.maker;
      return {
        ...prev,
        monthlySoSessions: prev.monthlySoSessions.map((s) =>
          s.id === target.id ? { ...s, status: 'Submitted (Menunggu Checker)', maker } : s
        ),
        auditLogs: appendAudit(prev, `Mengajukan Stock Opname ${target.id} ke Checker`, maker),
      };
    });
    showToast('Diajukan ke Checker', 'Sesi Stock Opname menunggu verifikasi Supervisor.');
  }, [currentUser, appendAudit, showToast]);

  const verifyMonthlySoByChecker = useCallback(() => {
    if (!canSupervisorAction) {
      showToast('Akses Checker Diperlukan', 'Hanya Supervisor atau Manajer yang dapat memverifikasi SO.', 'error');
      return;
    }
    setState((prev) => {
      const target = prev.monthlySoSessions.find((s) => s.id === prev.activeMonthlySoId);
      if (!target || target.status === 'Approved') return prev;
      const checker = currentUser ? currentUser.nama : 'Supervisor';
      return {
        ...prev,
        monthlySoSessions: prev.monthlySoSessions.map((s) =>
          s.id === target.id ? { ...s, status: 'Verified (Menunggu Approver)', checker } : s
        ),
        auditLogs: appendAudit(prev, `Verifikasi Stock Opname ${target.id} oleh Checker`, checker),
      };
    });
    showToast('Terverifikasi', 'Sesi SO siap disetujui dengan PIN Approver.');
  }, [canSupervisorAction, currentUser, appendAudit, showToast]);

  const approveMonthlySo = useCallback(
    (approver: UserAccount) => {
      const target = state.monthlySoSessions.find((s) => s.id === state.activeMonthlySoId);
      if (!target || target.status === 'Approved') return;

      const tgl = getCurrentTimestamp();
      let netAdj = 0;
      const journalRows: Array<{
        tanggal: string;
        noRef: string;
        kodeAkun: string;
        keterangan: string;
        debit: number;
        kredit: number;
      }> = [];

      const goodStockMap: Record<string, number> = {};
      target.lines.forEach((line) => {
        const goodStock = Math.max(0, line.physicalQty - line.damagedQty);
        goodStockMap[line.sku] = goodStock;
        const variance = goodStock - line.systemQty;
        if (variance !== 0) {
          const val = Math.abs(variance) * line.hpp;
          if (variance < 0) {
            netAdj -= val;
            journalRows.push(
              { tanggal: tgl, noRef: target.id, kodeAkun: '6-106', keterangan: `Penyusutan SO Bulanan ${line.nama}`, debit: val, kredit: 0 },
              { tanggal: tgl, noRef: target.id, kodeAkun: '1-104', keterangan: `Koreksi Stok SO ${line.nama}`, debit: 0, kredit: val }
            );
          } else {
            netAdj += val;
            journalRows.push(
              { tanggal: tgl, noRef: target.id, kodeAkun: '1-104', keterangan: `Selisih Lebih SO ${line.nama}`, debit: val, kredit: 0 },
              { tanggal: tgl, noRef: target.id, kodeAkun: '4-109', keterangan: `Pendapatan Selisih SO ${line.nama}`, debit: 0, kredit: val }
            );
          }
        }
      });

      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.sku in goodStockMap ? { ...p, stok: goodStockMap[p.sku] } : p
        ),
        monthlySoSessions: prev.monthlySoSessions.map((s) =>
          s.id === target.id ? { ...s, status: 'Approved', approver: approver.nama } : s
        ),
        journals: createJournals(prev.journals, prev.coaList, journalRows),
        auditLogs: appendAudit(
          prev,
          `Approval Final SO ${target.id} (Dampak Bersih: ${formatRp(netAdj)})`,
          `PIN: ${approver.nama}`
        ),
      }));
      showToast('SO Disetujui & Dijurnal', `Persediaan dan jurnal penyesuaian ${target.id} telah diposting.`);
    },
    [state.monthlySoSessions, state.activeMonthlySoId, appendAudit, showToast]
  );

  // Accounting & Bank Recon
  const addCoaAccount = useCallback(
    (acc: CoaAccount): boolean => {
      if (state.coaList.some((c) => c.kode === acc.kode.trim())) {
        showToast('Kode Akun Duplikat', `Kode ${acc.kode} sudah ada dalam COA.`, 'error');
        return false;
      }
      setState((prev) => ({
        ...prev,
        coaList: [...prev.coaList, { ...acc, kode: acc.kode.trim(), nama: acc.nama.trim() }].sort((a, b) =>
          a.kode.localeCompare(b.kode)
        ),
        auditLogs: appendAudit(
          prev,
          `Menambahkan akun COA baru ${acc.kode} — ${acc.nama}`,
          currentUser ? currentUser.nama : 'Admin'
        ),
      }));
      showToast('Akun COA Ditambahkan', `${acc.kode} — ${acc.nama} siap digunakan pada jurnal.`);
      return true;
    },
    [state.coaList, appendAudit, currentUser, showToast]
  );

  const postManualJournal = useCallback(
    (params: {
      date: string;
      ref: string;
      memo: string;
      lines: Array<{ kodeAkun: string; memo: string; debit: number; kredit: number }>;
    }): boolean => {
      const dr = params.lines.reduce((s, l) => s + l.debit, 0);
      const cr = params.lines.reduce((s, l) => s + l.kredit, 0);
      if (dr <= 0 || dr !== cr) {
        showToast('Jurnal Tidak Seimbang', 'Total Debit harus sama dengan Total Kredit dan > 0.', 'error');
        return false;
      }
      const tgl = `${params.date} 12:00`;
      const rows = params.lines.map((l) => ({
        tanggal: tgl,
        noRef: params.ref.trim(),
        kodeAkun: l.kodeAkun,
        keterangan: l.memo.trim() || params.memo.trim(),
        debit: l.debit,
        kredit: l.kredit,
      }));
      setState((prev) => ({
        ...prev,
        journals: createJournals(prev.journals, prev.coaList, rows),
        auditLogs: appendAudit(
          prev,
          `Posting Jurnal Umum Manual ${params.ref}: ${params.memo} (${formatRp(dr)})`,
          currentUser ? currentUser.nama : 'Akuntan'
        ),
      }));
      showToast('Jurnal Diposting', `Jurnal manual ${params.ref} berhasil dibukukan.`);
      return true;
    },
    [appendAudit, currentUser, showToast]
  );

  const addBankMutation = useCallback(
    (params: { tanggal: string; type: 'CR' | 'DB'; keterangan: string; amount: number }) => {
      const signed = params.type === 'DB' ? -Math.abs(params.amount) : Math.abs(params.amount);
      setState((prev) => ({
        ...prev,
        bankMutations: [
          ...prev.bankMutations,
          {
            id: `BM-${String(prev.bankMutations.length + 1).padStart(3, '0')}`,
            tanggal: params.tanggal,
            keterangan: params.keterangan.trim(),
            amount: signed,
            status: 'Unmatched',
            matchedJournalId: null,
          },
        ],
      }));
      showToast('Mutasi Bank Ditambahkan', 'Baris rekening koran berhasil ditambahkan.');
    },
    [showToast]
  );

  const importBankMutations = useCallback(
    (rows: Array<{ tanggal: string; keterangan: string; amount: number }>) => {
      const valid = rows.filter((r) => r.amount !== 0);
      setState((prev) => {
        const added: BankMutation[] = valid.map((r, idx) => ({
          id: `BM-${String(prev.bankMutations.length + idx + 1).padStart(3, '0')}`,
          tanggal: r.tanggal || getTodayIsoDate(),
          keterangan: r.keterangan || 'Mutasi Rekening Koran',
          amount: Math.round(r.amount),
          status: 'Unmatched',
          matchedJournalId: null,
        }));
        return { ...prev, bankMutations: [...prev.bankMutations, ...added] };
      });
      showToast('File Mutasi Diimpor', `${valid.length} baris mutasi bank berhasil dimuat.`);
    },
    [showToast]
  );

  const reconcileBankMutation = useCallback(
    (bmId: string) => {
      const mut = state.bankMutations.find((m) => m.id === bmId);
      if (!mut || mut.status === 'Matched') return;

      const usedIds = new Set(state.bankMutations.map((m) => m.matchedJournalId).filter(Boolean));
      const bookMatch = state.journals.find(
        (j) => j.kodeAkun === '1-102' && j.debit - j.kredit === mut.amount && !usedIds.has(j.id)
      );

      if (bookMatch) {
        setState((prev) => ({
          ...prev,
          bankMutations: prev.bankMutations.map((m) =>
            m.id === bmId ? { ...m, status: 'Matched', matchedJournalId: bookMatch.id } : m
          ),
        }));
        showToast('Mutasi Cocok', `Dicocokkan dengan jurnal ${bookMatch.id} (${bookMatch.noRef}).`);
        return;
      }

      const tgl = `${mut.tanggal} 17:00`;
      const journalRows =
        mut.amount < 0
          ? [
              { tanggal: tgl, noRef: mut.id, kodeAkun: '6-102', keterangan: `Penyesuaian Rekon Bank: ${mut.keterangan}`, debit: Math.abs(mut.amount), kredit: 0 },
              { tanggal: tgl, noRef: mut.id, kodeAkun: '1-102', keterangan: `Potongan Bank: ${mut.keterangan}`, debit: 0, kredit: Math.abs(mut.amount) },
            ]
          : [
              { tanggal: tgl, noRef: mut.id, kodeAkun: '1-102', keterangan: `Penerimaan Rekon Bank: ${mut.keterangan}`, debit: mut.amount, kredit: 0 },
              { tanggal: tgl, noRef: mut.id, kodeAkun: '4-109', keterangan: `Pendapatan Jasa Giro / Rekon Bank`, debit: 0, kredit: mut.amount },
            ];

      setState((prev) => {
        const nextJournals = createJournals(prev.journals, prev.coaList, journalRows);
        const bankEntry = nextJournals.slice(-2).find((j) => j.kodeAkun === '1-102');
        return {
          ...prev,
          journals: nextJournals,
          bankMutations: prev.bankMutations.map((m) =>
            m.id === bmId ? { ...m, status: 'Matched', matchedJournalId: bankEntry ? bankEntry.id : 'AUTO' } : m
          ),
          auditLogs: appendAudit(prev, `Rekonsiliasi & jurnal penyesuaian mutasi bank ${mut.id}`, currentUser ? currentUser.nama : 'Akuntan'),
        };
      });
      showToast('Jurnal Penyesuaian Dibuat', `Mutasi ${mut.id} otomatis dijurnal ke buku besar.`);
    },
    [state.bankMutations, state.journals, appendAudit, currentUser, showToast]
  );

  const autoMatchBankMutations = useCallback(() => {
    let matchedCount = 0;
    const usedIds = new Set(state.bankMutations.map((m) => m.matchedJournalId).filter(Boolean));
    const nextMutations = state.bankMutations.map((mut) => {
      if (mut.status === 'Matched') return mut;
      const found = state.journals.find(
        (j) => j.kodeAkun === '1-102' && j.debit - j.kredit === mut.amount && !usedIds.has(j.id)
      );
      if (found) {
        usedIds.add(found.id);
        matchedCount += 1;
        return { ...mut, status: 'Matched' as const, matchedJournalId: found.id };
      }
      return mut;
    });
    setState((prev) => ({ ...prev, bankMutations: nextMutations }));
    showToast('Auto-Match Selesai', `${matchedCount} mutasi bank berhasil dicocokkan otomatis.`);
  }, [state.bankMutations, state.journals, showToast]);

  // AP & Corporate AR
  const payVendorPayable = useCallback(
    (apId: string, amount: number, sourceAcc: '1-101' | '1-102'): boolean => {
      if (!canSupervisorAction) {
        showToast('Akses Ditolak', 'Pembayaran hutang vendor khusus Supervisor/Manajer.', 'error');
        return false;
      }
      const ap = state.vendorPayables.find((v) => v.id === apId);
      if (!ap) return false;
      const rem = ap.totalTagihan - ap.terbayar;
      const payAmt = Math.min(rem, Math.max(1, Math.round(amount)));
      const tgl = getCurrentTimestamp();

      const journalRows = [
        { tanggal: tgl, noRef: `PAY-${ap.id}`, kodeAkun: '2-101', keterangan: `Pelunasan Hutang Vendor ${ap.vendor} (${ap.id})`, debit: payAmt, kredit: 0 },
        { tanggal: tgl, noRef: `PAY-${ap.id}`, kodeAkun: sourceAcc, keterangan: `Pembayaran Hutang ${ap.id}`, debit: 0, kredit: payAmt },
      ];

      const sourceLabel =
        sourceAcc === '1-101' ? '1-101 — Kas Tunai Toko' : '1-102 — Transfer Bank Operasional';

      setState((prev) => ({
        ...prev,
        vendorPayables: prev.vendorPayables.map((v) => {
          if (v.id !== apId) return v;
          const nextPaid = v.terbayar + payAmt;
          return {
            ...v,
            terbayar: nextPaid,
            status: nextPaid >= v.totalTagihan ? 'Lunas' : 'Dibayar Sebagian',
            payments: [
              ...(v.payments || []),
              {
                tanggal: tgl,
                noRef: `PAY-${ap.id}`,
                nominal: payAmt,
                sumberDana: sourceLabel,
                petugas: currentUser ? currentUser.nama : 'Supervisor',
              },
            ],
          };
        }),
        journals: createJournals(prev.journals, prev.coaList, journalRows),
        auditLogs: appendAudit(
          prev,
          `Pembayaran hutang vendor ${ap.vendor} (${ap.id}) sebesar ${formatRp(payAmt)}`,
          currentUser ? currentUser.nama : 'Supervisor'
        ),
      }));

      showToast('Hutang Dibayar', `Pembayaran ${formatRp(payAmt)} kepada ${ap.vendor} telah dijurnal.`);
      return true;
    },
    [canSupervisorAction, state.vendorPayables, appendAudit, currentUser, showToast]
  );

  const addInstansi = useCallback(
    (nama: string, pic: string) => {
      const id = `INST-${String(state.instansiList.length + 1).padStart(2, '0')}`;
      setState((prev) => ({
        ...prev,
        instansiList: [...prev.instansiList, { id, nama: nama.trim(), pic: pic.trim() }],
      }));
      showToast('Instansi Ditambahkan', `${nama} berhasil didaftarkan sebagai mitra.`);
    },
    [state.instansiList.length, showToast]
  );

  const addInstansiEmployee = useCallback(
    (instansiId: string, nip: string, nama: string, monthlyLimit: number) => {
      const id = `EMP-${String(state.instansiEmployees.length + 1).padStart(3, '0')}`;
      setState((prev) => ({
        ...prev,
        instansiEmployees: [
          ...prev.instansiEmployees,
          { id, instansiId, nip: nip.trim(), nama: nama.trim(), monthlyLimit },
        ],
      }));
      showToast('Karyawan Terdaftar', `${nama} (${nip}) siap menggunakan fasilitas kredit instansi.`);
    },
    [state.instansiEmployees.length, showToast]
  );

  const settleCorporateAr = useCallback(
    (params: {
      instansiId: string;
      period: string;
      settleDate: string;
      channel: 'TUNAI' | 'BANK_MANDIRI' | 'BANK_BCA' | 'BANK_BRI' | 'BANK_BNI';
      refNote: string;
    }) => {
      const inst = state.instansiList.find((i) => i.id === params.instansiId);
      const unpaid = state.corporateReceivables.filter(
        (r) => r.instansiId === params.instansiId && r.period === params.period && r.status === 'Belum Lunas'
      );
      const total = unpaid.reduce((s, r) => s + r.amount, 0);
      if (total <= 0) return;

      const channelLabels: Record<string, string> = {
        TUNAI: 'Tunai (Kas Laci)',
        BANK_MANDIRI: 'Bank Mandiri',
        BANK_BCA: 'Bank BCA',
        BANK_BRI: 'Bank BRI',
        BANK_BNI: 'Bank BNI',
      };
      const debitAcc = params.channel === 'TUNAI' ? '1-101' : '1-102';
      const infoText = `Lunas ${params.settleDate} via ${channelLabels[params.channel]}${params.refNote ? ` (${params.refNote})` : ''}`;
      const tgl = `${params.settleDate} 15:00`;
      const ref = `PELUNASAN-${params.instansiId}-${params.period}`;

      const journalRows = [
        { tanggal: tgl, noRef: ref, kodeAkun: debitAcc, keterangan: `Pelunasan Piutang ${inst ? inst.nama : params.instansiId} (${infoText})`, debit: total, kredit: 0 },
        { tanggal: tgl, noRef: ref, kodeAkun: '1-103', keterangan: `Penyelesaian Piutang Instansi ${inst ? inst.nama : params.instansiId}`, debit: 0, kredit: total },
      ];

      setState((prev) => ({
        ...prev,
        corporateReceivables: prev.corporateReceivables.map((r) =>
          r.instansiId === params.instansiId && r.period === params.period && r.status === 'Belum Lunas'
            ? { ...r, status: 'Lunas', settledInfo: infoText }
            : r
        ),
        journals: createJournals(prev.journals, prev.coaList, journalRows),
        auditLogs: appendAudit(
          prev,
          `Pelunasan piutang instansi ${inst ? inst.nama : params.instansiId} (${formatRp(total)}) · ${infoText}`,
          currentUser ? currentUser.nama : 'Kasir'
        ),
      }));

      showToast('Pelunasan Piutang Dicatat', `${infoText} sebesar ${formatRp(total)} telah dijurnal.`);
    },
    [state.instansiList, state.corporateReceivables, appendAudit, currentUser, showToast]
  );

  // Vouchers
  const generateVouchers = useCallback(
    (params: { title: string; value: number; qty: number; minSpend: number; expiry: string; prefix: string }) => {
      const batchId = `BATCH-${Date.now().toString().slice(-5)}`;
      const prefix = params.prefix.trim().toUpperCase() || 'VCR';
      const qty = Math.min(120, Math.max(1, params.qty));

      setState((prev) => {
        const added = Array.from({ length: qty }, (_, idx) => {
          const serial = String(prev.vouchers.length + idx + 1).padStart(4, '0');
          return {
            code: `${prefix}-${serial}`,
            batchId,
            title: params.title.trim().toUpperCase(),
            value: params.value,
            minSpend: params.minSpend,
            expiry: params.expiry,
            status: 'Aktif' as const,
            usedInInvoice: null,
          };
        });
        return {
          ...prev,
          vouchers: [...added.reverse(), ...prev.vouchers],
          auditLogs: appendAudit(
            prev,
            `Menerbitkan ${qty} lembar voucher barcode @${formatRp(params.value)} (${batchId})`,
            currentUser ? currentUser.nama : 'Admin'
          ),
        };
      });
      showToast('Voucher Diterbitkan', `${qty} voucher barcode siap digunakan atau dicetak ukuran A3.`);
    },
    [appendAudit, currentUser, showToast]
  );

  const setVoucherLogo = useCallback((url: string | null, name: string) => {
    setState((prev) => ({ ...prev, voucherLogoUrl: url, voucherLogoName: name }));
  }, []);

  // Users & Outlets CRUD
  const saveUser = useCallback(
    (user: Omit<UserAccount, 'id'>, editId?: string): boolean => {
      if (!canManageUsersAndOutlets) {
        showToast('Akses Ditolak', 'Hanya Manajer atau Super Admin yang dapat mengelola user.', 'error');
        return false;
      }
      const duplicate = state.users.find(
        (u) => u.username.toLowerCase() === user.username.trim().toLowerCase() && u.id !== editId
      );
      if (duplicate) {
        showToast('Username Sudah Terdaftar', `Username "${user.username}" sudah digunakan.`, 'error');
        return false;
      }

      if (editId) {
        setState((prev) => ({
          ...prev,
          users: prev.users.map((u) => (u.id === editId ? { ...user, id: editId } : u)),
          auditLogs: appendAudit(prev, `Memperbarui user ${editId}: ${user.nama} (${user.role})`, currentUser!.nama),
        }));
        if (currentUser && currentUser.id === editId) {
          setCurrentUser({ ...user, id: editId });
        }
        showToast('User Diperbarui', `Data pengguna ${user.nama} berhasil diperbarui.`);
      } else {
        const newId = `USR-${String(state.users.length + 1).padStart(2, '0')}`;
        setState((prev) => ({
          ...prev,
          users: [...prev.users, { ...user, id: newId }],
          auditLogs: appendAudit(prev, `Menambahkan user baru ${newId}: ${user.nama} (${user.role})`, currentUser!.nama),
        }));
        showToast('User Baru Ditambahkan', `${user.nama} (${user.username}) siap digunakan untuk login.`);
      }
      return true;
    },
    [canManageUsersAndOutlets, state.users, appendAudit, currentUser, showToast]
  );

  const deleteUser = useCallback(
    (id: string) => {
      if (!canManageUsersAndOutlets) return;
      if (currentUser && currentUser.id === id) {
        showToast('Tidak Dapat Dihapus', 'Anda tidak dapat menghapus akun yang sedang login.', 'warning');
        return;
      }
      if (state.users.length <= 1) return;
      const target = state.users.find((u) => u.id === id);
      if (!target) return;
      setState((prev) => ({
        ...prev,
        users: prev.users.filter((u) => u.id !== id),
        auditLogs: appendAudit(prev, `Menghapus pengguna ${target.id}: ${target.nama}`, currentUser!.nama),
      }));
      showToast('Pengguna Dihapus', `Akun ${target.nama} telah dihapus.`);
    },
    [canManageUsersAndOutlets, currentUser, state.users, appendAudit, showToast]
  );

  const saveOutlet = useCallback(
    (outlet: Outlet, editId?: string): boolean => {
      if (!canManageUsersAndOutlets) {
        showToast('Akses Ditolak', 'Hanya Manajer atau Super Admin yang dapat mengelola outlet.', 'error');
        return false;
      }
      const code = outlet.id.trim().toUpperCase();
      if (!editId && state.outlets.some((o) => o.id === code)) {
        showToast('Kode Outlet Duplikat', `Kode ${code} sudah terdaftar.`, 'error');
        return false;
      }

      if (editId) {
        setState((prev) => ({
          ...prev,
          outlets: prev.outlets.map((o) => (o.id === editId ? { ...outlet, id: editId } : o)),
          auditLogs: appendAudit(prev, `Memperbarui outlet ${editId}: ${outlet.nama}`, currentUser!.nama),
        }));
        showToast('Outlet Diperbarui', `Cabang ${editId} — ${outlet.nama} diperbarui.`);
      } else {
        setState((prev) => ({
          ...prev,
          outlets: [...prev.outlets, { ...outlet, id: code }],
          auditLogs: appendAudit(prev, `Menambahkan cabang/outlet baru ${code}: ${outlet.nama}`, currentUser!.nama),
        }));
        showToast('Outlet Ditambahkan', `Cabang ${code} — ${outlet.nama} berhasil ditambahkan.`);
      }
      return true;
    },
    [canManageUsersAndOutlets, state.outlets, appendAudit, currentUser, showToast]
  );

  const deleteOutlet = useCallback(
    (id: string) => {
      if (!canManageUsersAndOutlets) return;
      if (state.currentOutlet === id) {
        showToast('Cabang Sedang Aktif', 'Pindah cabang aktif terlebih dahulu sebelum menghapus.', 'warning');
        return;
      }
      if (state.outlets.length <= 1) return;
      const target = state.outlets.find((o) => o.id === id);
      if (!target) return;
      setState((prev) => ({
        ...prev,
        outlets: prev.outlets.filter((o) => o.id !== id),
        auditLogs: appendAudit(prev, `Menghapus outlet ${target.id}: ${target.nama}`, currentUser!.nama),
      }));
      showToast('Outlet Dihapus', `Cabang ${target.id} — ${target.nama} telah dihapus.`);
    },
    [canManageUsersAndOutlets, state.currentOutlet, state.outlets, appendAudit, currentUser, showToast]
  );

  const exportBackupJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `RetailPOS_Backup_${getTodayIsoDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup Diunduh', 'Seluruh database ERP berhasil diekspor ke file JSON.');
  }, [state, showToast]);

  const importBackupJson = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText) as Partial<ErpPersistedState>;
        if (!parsed.products || !parsed.journals || !parsed.coaList) {
          showToast('Format Tidak Valid', 'File JSON bukan backup RetailPOS ERP yang valid.', 'error');
          return false;
        }
        const seed = createInitialSeedState();
        setState({ ...seed, ...parsed });
        showToast('Restore Berhasil', 'Database RetailPOS ERP berhasil dipulihkan dari backup JSON.');
        return true;
      } catch {
        showToast('Gagal Membaca JSON', 'Pastikan berkas backup JSON tidak rusak.', 'error');
        return false;
      }
    },
    [showToast]
  );

  const setServiceFeeEnabled = useCallback(
    (enabled: boolean) => {
      setState((prev) => ({
        ...prev,
        serviceFeeEnabled: enabled,
        auditLogs: [
          {
            waktu: getCurrentTimestamp(),
            pelaku: currentUser?.nama || 'Sistem',
            aksi: enabled
              ? 'Mengaktifkan Biaya Layanan Pembayaran (QRIS/EDC/E-Wallet)'
              : 'Menonaktifkan Biaya Layanan Pembayaran (Semua metode Rp 0)',
            otorisasi: currentUser?.role || 'Pengaturan POS',
          },
          ...prev.auditLogs,
        ],
      }));
      showToast(
        enabled ? 'Biaya Layanan Diaktifkan' : 'Biaya Layanan Dinonaktifkan',
        enabled
          ? 'Biaya layanan QRIS (0,7%), E-Wallet (1%), dan EDC (1,5%) kembali berlaku.'
          : 'Biaya layanan dinonaktifkan — seluruh metode pembayaran dikenakan Rp 0.',
        'success'
      );
    },
    [currentUser, showToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createInitialSeedState();
    setState(fresh);
    showToast('Data Direset', 'Database dikembalikan ke kondisi awal standar RetailPOS ERP.');
  }, [showToast]);

  const value: ErpContextValue = {
    state,
    currentUser,
    activeTab,
    setActiveTab,
    toasts,
    dismissToast,
    showToast,
    printPayload,
    triggerPrint,
    clearPrint,
    login,
    logout,
    verifyPin,
    canManageUsersAndOutlets,
    canSupervisorAction,
    switchActiveOutlet,
    toggleNetworkMode,
    syncOfflineQueue,
    saveGasWebhookUrl,
    setServiceFeeEnabled,
    processCheckout,
    parkCart,
    removeParkedCart,
    voidTransaction,
    processBlindShiftClosing,
    addCustomerMember,
    updateLoyaltyConfig,
    addProduct,
    updateProduct,
    addVendor,
    submitPurchaseOrder,
    submitQuickOpname,
    createMonthlySoSession,
    selectMonthlySoSession,
    updateMonthlySoLine,
    syncMonthlySoSnapshot,
    saveMonthlySoDraft,
    submitMonthlySoToChecker,
    verifyMonthlySoByChecker,
    approveMonthlySo,
    addCoaAccount,
    postManualJournal,
    addBankMutation,
    importBankMutations,
    reconcileBankMutation,
    autoMatchBankMutations,
    payVendorPayable,
    addInstansi,
    addInstansiEmployee,
    settleCorporateAr,
    generateVouchers,
    setVoucherLogo,
    saveUser,
    deleteUser,
    saveOutlet,
    deleteOutlet,
    exportBackupJson,
    importBackupJson,
    resetDemoData,
  };

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
};

export function useErp(): ErpContextValue {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used within ErpProvider');
  return ctx;
}
