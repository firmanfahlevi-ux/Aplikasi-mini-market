import React, { useMemo, useState } from 'react';
import {
  Building2,
  ClipboardCheck,
  Download,
  Pencil,
  ScanBarcode,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { Product } from '../types/erp';
import { exportSheetsToExcel, formatRp, generateEan13 } from '../utils/format';

export const InventoryTab: React.FC = () => {
  const {
    state,
    addProduct,
    updateProduct,
    addVendor,
    submitPurchaseOrder,
    submitQuickOpname,
    verifyPin,
    showToast,
  } = useErp();

  const [searchTerm, setSearchTerm] = useState('');
  const [catFilter, setCatFilter] = useState('Semua');

  // Modals
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingSku, setEditingSku] = useState<string | null>(null);
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [opnameModalOpen, setOpnameModalOpen] = useState(false);

  // Product Form
  const [pBarcode, setPBarcode] = useState('');
  const [pNama, setPNama] = useState('');
  const [pKategori, setPKategori] = useState('Minuman');
  const [pSatBeli, setPSatBeli] = useState('Dus');
  const [pKonversi, setPKonversi] = useState('12');
  const [pSatJual, setPSatJual] = useState('Pcs');
  const [pPpn, setPPpn] = useState<'BKP' | 'Non-BKP'>('BKP');
  const [pHpp, setPHpp] = useState('');
  const [pHarga, setPHarga] = useState('');
  const [pStok, setPStok] = useState('0');
  const [pMinStok, setPMinStok] = useState('10');

  // Vendor Form
  const [vNama, setVNama] = useState('');
  const [vTerm, setVTerm] = useState('30');
  const [vKontak, setVKontak] = useState('');
  const [vKategori, setVKategori] = useState('');
  const [vAlamat, setVAlamat] = useState('');

  // PO Form
  const [poBarcode, setPoBarcode] = useState('');
  const [poVendorId, setPoVendorId] = useState(state.vendors[0]?.id || '');
  const [poSku, setPoSku] = useState(state.products[0]?.sku || '');
  const [poQtyBeli, setPoQtyBeli] = useState('1');
  const [poHargaBeli, setPoHargaBeli] = useState('');
  const [poPayAcc, setPoPayAcc] = useState<'2-101' | '1-101'>('2-101');
  const [poDueDays, setPoDueDays] = useState('30');

  // Quick Opname Form
  const [opSku, setOpSku] = useState(state.products[0]?.sku || '');
  const [opPhysical, setOpPhysical] = useState('');
  const [opReason, setOpReason] = useState('');
  const [opPin, setOpPin] = useState('');

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(state.products.map((p) => p.kategori)))],
    [state.products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return state.products.filter((p) => {
      const okCat = catFilter === 'Semua' || p.kategori === catFilter;
      const okQ =
        !q ||
        p.nama.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.includes(q);
      return okCat && okQ;
    });
  }, [state.products, searchTerm, catFilter]);

  const openCreateProduct = (prefillBarcode = '') => {
    setEditingSku(null);
    setPBarcode(prefillBarcode);
    setPNama('');
    setPKategori('Minuman');
    setPSatBeli('Dus');
    setPKonversi('12');
    setPSatJual('Pcs');
    setPPpn('BKP');
    setPHpp('');
    setPHarga('');
    setPStok('0');
    setPMinStok('10');
    setProductModalOpen(true);
  };

  const openEditProduct = (prod: Product) => {
    setEditingSku(prod.sku);
    setPBarcode(prod.barcode);
    setPNama(prod.nama);
    setPKategori(prod.kategori);
    setPSatBeli(prod.satuanBeli);
    setPKonversi(String(prod.konversi));
    setPSatJual(prod.satuanJual);
    setPPpn(prod.statusPpn);
    setPHpp(String(prod.hpp));
    setPHarga(String(prod.hargaJual));
    setPStok(String(prod.stok));
    setPMinStok(String(prod.minStok));
    setProductModalOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      barcode: pBarcode.trim(),
      nama: pNama.trim(),
      kategori: pKategori.trim(),
      satuanBeli: pSatBeli.trim(),
      konversi: Math.max(1, Number(pKonversi) || 1),
      satuanJual: pSatJual.trim(),
      statusPpn: pPpn,
      hpp: Math.max(1, Number(pHpp) || 0),
      hargaJual: Math.max(1, Number(pHarga) || 0),
      stok: Math.max(0, Number(pStok) || 0),
      minStok: Math.max(1, Number(pMinStok) || 5),
    };
    if (editingSku) {
      updateProduct(editingSku, payload);
    } else {
      addProduct(payload);
    }
    setProductModalOpen(false);
  };

  const handleSaveVendor = (e: React.FormEvent) => {
    e.preventDefault();
    const created = addVendor({
      nama: vNama.trim(),
      terminDefault: Number(vTerm) || 30,
      kontak: vKontak.trim(),
      kategori: vKategori.trim(),
      alamat: vAlamat.trim(),
    });
    setPoVendorId(created.id);
    setPoDueDays(String(created.terminDefault));
    setVNama('');
    setVKontak('');
    setVKategori('');
    setVAlamat('');
    setVendorModalOpen(false);
  };

  const handlePoBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const code = poBarcode.trim();
    const found = state.products.find(
      (p) => p.barcode === code || p.sku.toLowerCase() === code.toLowerCase()
    );
    if (found) {
      setPoSku(found.sku);
      setPoBarcode('');
      showToast('Produk Ditemukan', `${found.nama} dipilih pada form PO.`);
    } else {
      setPoModalOpen(false);
      openCreateProduct(code);
    }
  };

  const handlePoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = submitPurchaseOrder({
      vendorId: poVendorId || state.vendors[0]?.id || '',
      sku: poSku || state.products[0]?.sku || '',
      qtyBeli: Number(poQtyBeli) || 0,
      hargaBeli: Number(poHargaBeli) || 0,
      payAcc: poPayAcc,
      dueDays: Number(poDueDays) || 30,
    });
    if (ok) {
      setPoHargaBeli('');
      setPoQtyBeli('1');
      setPoModalOpen(false);
    }
  };

  const openOpnameModal = () => {
    const first = state.products[0];
    if (first) {
      setOpSku(first.sku);
      setOpPhysical(String(first.stok));
    }
    setOpReason('');
    setOpPin('');
    setOpnameModalOpen(true);
  };

  const handleQuickOpnameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const approver = verifyPin(opPin, 'CHECKER');
    if (!approver) {
      showToast('PIN Tidak Valid', 'Penyesuaian stok memerlukan PIN Supervisor/Manajer.', 'error');
      return;
    }
    const ok = submitQuickOpname({
      sku: opSku,
      physicalStock: Math.max(0, Number(opPhysical) || 0),
      reason: opReason.trim() || 'Penyesuaian Opname',
      approver,
    });
    if (ok) setOpnameModalOpen(false);
  };

  const selectedPoProd = state.products.find((p) => p.sku === poSku) || state.products[0];
  const selectedOpProd = state.products.find((p) => p.sku === opSku) || state.products[0];

  const totalInventoryVal = state.products.reduce((s, p) => s + p.stok * p.hpp, 0);
  const lowStockCount = state.products.filter((p) => p.stok <= p.minStok).length;

  return (
    <div className="space-y-6">
      {/* Header & Action Bar */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 font-mono-code">
            {state.products.length} SKU · Nilai Persediaan {formatRp(totalInventoryVal)} ·{' '}
            <span className={lowStockCount > 0 ? 'text-amber-700 font-semibold' : ''}>
              {lowStockCount} Stok Menipis
            </span>
          </p>
          <h2 className="font-display text-base font-bold text-slate-900 mt-0.5">
            Master Produk, Multi-UoM &amp; Moving Average HPP
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setVendorModalOpen(true)}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Building2 className="w-4 h-4" />
            <span>Vendor ({state.vendors.length})</span>
          </button>
          <button
            type="button"
            onClick={() => openCreateProduct('')}
            className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <ScanBarcode className="w-4 h-4" />
            <span>Tambah Produk</span>
          </button>
          <button
            type="button"
            onClick={() => setPoModalOpen(true)}
            className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Truck className="w-4 h-4" />
            <span>Terima PO Supplier</span>
          </button>
          <button
            type="button"
            onClick={openOpnameModal}
            className="px-3 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>Opname Cepat</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportSheetsToExcel(
                [{ name: 'Master_Persediaan', data: state.products as unknown as Record<string, unknown>[] }],
                'Stok_Persediaan_RetailPOS.xlsx'
              )
            }
            className="px-3 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Product Table */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari SKU, barcode, atau nama produk..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  catFilter === c
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-slate-500">
                <th className="py-2.5 px-3 font-semibold">SKU / Barcode</th>
                <th className="py-2.5 px-3 font-semibold">Nama Produk &amp; Kategori</th>
                <th className="py-2.5 px-3 font-semibold">Konversi Multi-UoM</th>
                <th className="py-2.5 px-3 font-semibold text-center">Pajak</th>
                <th className="py-2.5 px-3 font-semibold text-right">HPP Moving Avg</th>
                <th className="py-2.5 px-3 font-semibold text-right">Harga Jual</th>
                <th className="py-2.5 px-3 font-semibold text-right">Stok Aktual</th>
                <th className="py-2.5 px-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.map((p) => {
                const isLow = p.stok <= p.minStok;
                return (
                  <tr key={p.sku} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono-code">
                      <p className="font-bold text-slate-900">{p.sku}</p>
                      <p className="text-[11px] text-slate-400">{p.barcode}</p>
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-semibold text-slate-900">{p.nama}</p>
                      <p className="text-[11px] text-slate-500">{p.kategori}</p>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 font-mono-code">
                      1 {p.satuanBeli} = <strong>{p.konversi}</strong> {p.satuanJual}
                    </td>
                    <td className="py-2.5 px-3 text-center font-semibold text-slate-700">
                      {p.statusPpn}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-code">{formatRp(p.hpp)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-code font-bold text-emerald-700">
                      {formatRp(p.hargaJual)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono-code font-bold ${
                        isLow ? 'text-rose-600' : 'text-slate-900'
                      }`}
                    >
                      {p.stok} {p.satuanJual}
                      {isLow && <span className="block text-[10px] font-normal text-rose-600">Stok Menipis</span>}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        className="inline-flex items-center gap-1 text-slate-700 hover:text-emerald-700 font-semibold cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 border border-slate-200 shadow-xl space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display font-bold text-slate-900 text-base">
                  {editingSku ? `Edit Produk ${editingSku}` : 'Tambah Produk Baru (Scan Barcode)'}
                </h3>
                <p className="text-xs text-slate-500">
                  {editingSku
                    ? 'Perbarui harga jual, satuan konversi, status pajak, atau minimum stok.'
                    : `SKU Baru: SKU-${String(state.products.length + 1).padStart(3, '0')}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3.5 text-xs">
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="block font-semibold text-slate-700 mb-1">Kode Barcode (EAN-13) *</label>
                  <input
                    type="text"
                    required
                    value={pBarcode}
                    onChange={(e) => setPBarcode(e.target.value)}
                    placeholder="Scan atau ketik barcode..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono-code font-bold"
                  />
                </div>
                <div className="self-end">
                  <button
                    type="button"
                    onClick={() => setPBarcode(generateEan13())}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg font-semibold cursor-pointer"
                  >
                    Auto EAN-13
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Nama Produk *</label>
                  <input
                    type="text"
                    required
                    value={pNama}
                    onChange={(e) => setPNama(e.target.value)}
                    placeholder="Contoh: Teh Botol Kotak 250ml"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kategori *</label>
                  <input
                    type="text"
                    required
                    value={pKategori}
                    onChange={(e) => setPKategori(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Satuan Beli</label>
                  <input
                    type="text"
                    required
                    value={pSatBeli}
                    onChange={(e) => setPSatBeli(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Isi Konversi</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={pKonversi}
                    onChange={(e) => setPKonversi(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono-code font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Satuan Jual</label>
                  <input
                    type="text"
                    required
                    value={pSatJual}
                    onChange={(e) => setPSatJual(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status Pajak</label>
                  <select
                    value={pPpn}
                    onChange={(e) => setPPpn(e.target.value as 'BKP' | 'Non-BKP')}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                  >
                    <option value="BKP">BKP (PPN 11%)</option>
                    <option value="Non-BKP">Non-BKP</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">HPP (Rp) *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={pHpp}
                    onChange={(e) => setPHpp(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono-code font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Harga Jual *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={pHarga}
                    onChange={(e) => setPHarga(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono-code font-bold text-emerald-700"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {editingSku ? 'Stok Saat Ini' : 'Stok Awal'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={Boolean(editingSku)}
                    value={pStok}
                    onChange={(e) => setPStok(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono-code font-bold disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Min. Stok</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={pMinStok}
                    onChange={(e) => setPMinStok(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono-code font-bold"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg"
                >
                  {editingSku ? 'Simpan Perubahan' : 'Simpan Produk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PO Supplier Modal */}
      {poModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display font-bold text-slate-900 text-base">
                  Penerimaan Purchase Order (PO)
                </h3>
                <p className="text-xs text-slate-500">Konversi Multi-UoM &amp; Moving Average HPP otomatis.</p>
              </div>
              <button
                type="button"
                onClick={() => setPoModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePoSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Scan Barcode Barang Masuk</label>
                <input
                  type="text"
                  value={poBarcode}
                  onChange={(e) => setPoBarcode(e.target.value)}
                  onKeyDown={handlePoBarcodeEnter}
                  placeholder="Scan barcode lalu Enter..."
                  className="w-full px-3 py-2 bg-emerald-50/50 border border-emerald-300 rounded-lg font-mono-code font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Vendor / Supplier</label>
                  <select
                    value={poVendorId}
                    onChange={(e) => {
                      setPoVendorId(e.target.value);
                      const v = state.vendors.find((x) => x.id === e.target.value);
                      if (v) setPoDueDays(String(v.terminDefault));
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                  >
                    {state.vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.nama} (NET {v.terminDefault})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Termin Tempo</label>
                  <select
                    value={poDueDays}
                    onChange={(e) => setPoDueDays(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                  >
                    <option value="14">NET 14 Hari</option>
                    <option value="30">NET 30 Hari</option>
                    <option value="45">NET 45 Hari</option>
                    <option value="60">NET 60 Hari</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pilih Produk</label>
                <select
                  value={poSku}
                  onChange={(e) => setPoSku(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                >
                  {state.products.map((p) => (
                    <option key={p.sku} value={p.sku}>
                      {p.sku} — {p.nama} (1 {p.satuanBeli} = {p.konversi} {p.satuanJual})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Qty Beli ({selectedPoProd?.satuanBeli || 'Dus'})
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={poQtyBeli}
                    onChange={(e) => setPoQtyBeli(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono-code font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Harga per {selectedPoProd?.satuanBeli || 'Dus'} (Rp)
                  </label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={poHargaBeli}
                    onChange={(e) => setPoHargaBeli(e.target.value)}
                    placeholder="Contoh: 112000"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono-code font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pembayaran Supplier</label>
                <select
                  value={poPayAcc}
                  onChange={(e) => setPoPayAcc(e.target.value as '2-101' | '1-101')}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                >
                  <option value="2-101">Kredit / Tempo (Utang Usaha 2-101)</option>
                  <option value="1-101">Tunai Langsung (Kas 1-101)</option>
                </select>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPoModalOpen(false)}
                  className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg"
                >
                  Simpan PO &amp; Jurnal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Vendor Modal */}
      {vendorModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 border border-slate-200 shadow-xl space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display font-bold text-slate-900 text-base">
                Master Vendor / Supplier
              </h3>
              <button
                type="button"
                onClick={() => setVendorModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveVendor} className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Nama Perusahaan *</label>
                  <input
                    type="text"
                    required
                    value={vNama}
                    onChange={(e) => setVNama(e.target.value)}
                    placeholder="Contoh: PT Unilever Distribusi"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Termin</label>
                  <select
                    value={vTerm}
                    onChange={(e) => setVTerm(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="14">NET 14</option>
                    <option value="30">NET 30</option>
                    <option value="45">NET 45</option>
                    <option value="60">NET 60</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kontak Sales *</label>
                  <input
                    type="text"
                    required
                    value={vKontak}
                    onChange={(e) => setVKontak(e.target.value)}
                    placeholder="0812-xxxx (Bpk. Andi)"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kategori</label>
                  <input
                    type="text"
                    value={vKategori}
                    onChange={(e) => setVKategori(e.target.value)}
                    placeholder="Sembako / FMCG"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Alamat</label>
                <input
                  type="text"
                  value={vAlamat}
                  onChange={(e) => setVAlamat(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg"
              >
                Simpan Vendor Baru
              </button>
            </form>

            <div className="pt-3 border-t border-slate-200 max-h-44 overflow-y-auto divide-y divide-slate-100 text-xs">
              {state.vendors.map((v) => (
                <div key={v.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {v.id} — {v.nama}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {v.kategori || 'Umum'} · {v.kontak}
                    </p>
                  </div>
                  <span className="font-mono-code font-semibold text-slate-600">NET {v.terminDefault}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quick Stock Opname Modal */}
      {opnameModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display font-bold text-slate-900 text-base">
                Opname Cepat &amp; Barang Rusak
              </h3>
              <button
                type="button"
                onClick={() => setOpnameModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleQuickOpnameSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pilih Produk</label>
                <select
                  value={opSku}
                  onChange={(e) => {
                    setOpSku(e.target.value);
                    const found = state.products.find((p) => p.sku === e.target.value);
                    if (found) setOpPhysical(String(found.stok));
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                >
                  {state.products.map((p) => (
                    <option key={p.sku} value={p.sku}>
                      {p.sku} — {p.nama} (Stok: {p.stok})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Stok Sistem</label>
                  <input
                    type="text"
                    readOnly
                    value={`${selectedOpProd?.stok ?? 0} ${selectedOpProd?.satuanJual || ''}`}
                    className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg font-mono-code font-bold text-slate-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Stok Fisik Aktual</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={opPhysical}
                    onChange={(e) => setOpPhysical(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono-code font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Alasan Selisih / Kerusakan</label>
                <input
                  type="text"
                  required
                  value={opReason}
                  onChange={(e) => setOpReason(e.target.value)}
                  placeholder="Contoh: Kemasan bocor / kedaluwarsa"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">PIN Otorisasi Supervisor/Manajer</label>
                <input
                  type="password"
                  maxLength={4}
                  required
                  value={opPin}
                  onChange={(e) => setOpPin(e.target.value)}
                  placeholder="••••"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-center tracking-[0.5em] font-mono-code font-bold"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpnameModalOpen(false)}
                  className="flex-1 py-2.5 px-4 bg-slate-100 text-slate-700 font-semibold rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold rounded-lg"
                >
                  Proses Opname &amp; Jurnal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
