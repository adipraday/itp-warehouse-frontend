import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { WarehouseSelect } from '../../components/WarehouseSelect'
import { ContactSelect } from '../../components/ContactSelect'
import { ItemPicker } from '../../components/ItemPicker'
import { UnitSelect } from '../../components/UnitSelect'
import { defaultSellingPrice } from '../../utils/units'
import { TextField, TextareaField } from '../../components/FormField'
import { useToast } from '../../hooks/useToast'
import { getErrorMessage, ApiError } from '../../api/errors'
import { todayISO } from '../../utils/date'
import { formatRupiah } from '../../utils/money'
import { createInvoiceByKind, getInvoiceByKind, updateInvoiceByKind } from '../../api/invoices'
import type { InvoiceKind } from '../../api/invoices'
import type { InvoiceDetailInput } from '../../types/invoice'
import { getItemByBarcode } from '../../api/items'
import type { Item, ItemUnit } from '../../types/item'
import { ItemFormModal } from '../items/ItemFormModal'
import { usePermissions } from '../../auth/permissions'
import { uploadSupplierInvoiceFile } from '../../api/purchases'
import { validateSupplierInvoiceFile } from '../purchases/supplierInvoiceFile'
import { useI18n } from '../../i18n/useI18n'

interface DetailRow {
  key: number
  item_id: number | null
  // Multi-satuan (2026-12): null = satuan dasar item. `quantity` & `unit_price` dalam satuan ini.
  unit_id: number | null
  quantity: string
  unit_price: string
}

let rowKeySeq = 1
function emptyRow(): DetailRow {
  return { key: rowKeySeq++, item_id: null, unit_id: null, quantity: '1', unit_price: '0' }
}

interface InvoiceFormPageProps {
  kind: InvoiceKind
  title: string
}

export default function InvoiceFormPage({ kind, title }: InvoiceFormPageProps) {
  const { t } = useI18n()
  const { id } = useParams<{ id: string }>()
  const isEdit = !!id
  const invoiceId = isEdit ? Number(id) : null
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()
  const basePath = kind === 'sales' ? '/sales' : '/purchases'
  const contactType = kind === 'sales' ? 'customer' : 'supplier'
  const { canWrite } = usePermissions()
  const canCreateItem = canWrite('items')

  const [warehouseId, setWarehouseId] = useState<number | null>(null)
  const [contactId, setContactId] = useState<number | null>(null)
  const [invoiceDate, setInvoiceDate] = useState(todayISO())
  const [dueDate, setDueDate] = useState('')
  // PPN default 0% untuk Sales & Purchase (permintaan user, 2026-09-18 — sebelumnya 11%) —
  // tetap bisa diisi manual per transaksi lewat field Tax Rate di bawah.
  const [taxRatePercent, setTaxRatePercent] = useState('0')
  // Diskon level transaksi, nominal (bukan persen) — §21 frontend-integration-guide.md
  // (2026-09-13), diterapkan sebelum pajak: taxable_base = subtotal - discount.
  const [discountAmount, setDiscountAmount] = useState('0')
  const [notes, setNotes] = useState('')
  // Invoice asli dari supplier (Purchase saja): nomor opsional + salinan PDF. PDF diunggah sesudah
  // dokumennya tersimpan (butuh id pembelian); kalau unggahannya gagal, dokumen tetap tersimpan dan
  // PDF bisa diunggah ulang dari halaman detail.
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('')
  const [supplierFile, setSupplierFile] = useState<File | null>(null)
  const [supplierFileError, setSupplierFileError] = useState<string | null>(null)
  const [isReversal, setIsReversal] = useState(false)
  const [reversalOfId, setReversalOfId] = useState('')
  const [reversalReason, setReversalReason] = useState('')
  const [rows, setRows] = useState<DetailRow[]>([emptyRow()])
  // Scan barcode (§18 frontend-integration-guide.md, 2026-09-13) — `notFoundBarcode` non-null
  // buka `ItemFormModal` mode create dengan barcode itu udah ke-prefill, buat kasus item belum
  // terdaftar sama sekali.
  const [barcodeInput, setBarcodeInput] = useState('')
  const [notFoundBarcode, setNotFoundBarcode] = useState<string | null>(null)

  const { data: existing, isLoading: loadingExisting } = useQuery({
    queryKey: [kind, invoiceId],
    queryFn: () => getInvoiceByKind(kind, invoiceId as number),
    enabled: isEdit,
  })

  useEffect(() => {
    if (existing?.data) {
      const doc = existing.data
      setWarehouseId(doc.warehouse_id)
      setContactId(doc.contact_id)
      setInvoiceDate(doc.invoice_date)
      setDueDate(doc.due_date ?? '')
      setDiscountAmount(doc.discount_amount ?? '0')
      setNotes(doc.notes ?? '')
      setSupplierInvoiceNo(doc.supplier_invoice_number ?? '')
      setIsReversal(!!doc.reversal_of_invoice_id)
      setReversalOfId(doc.reversal_of_invoice_id ? String(doc.reversal_of_invoice_id) : '')
      setReversalReason(doc.reversal_reason ?? '')
      if (doc.details && doc.details.length > 0) {
        setRows(
          doc.details.map((d) => ({
            key: rowKeySeq++,
            item_id: d.item_id,
            unit_id: d.unit_id ?? null,
            quantity: String(d.unit_quantity ?? d.quantity),
            unit_price: d.unit_price,
          })),
        )
      }
    }
  }, [existing])

  const subtotal = rows.reduce((sum, r) => sum + (Number(r.quantity) || 0) * (Number(r.unit_price) || 0), 0)
  const taxRate = (Number(taxRatePercent) || 0) / 100
  const discountNum = Number(discountAmount) || 0
  // Sama persis urutan hitung backend (§21 frontend-integration-guide.md) — diskon diterapkan
  // SEBELUM pajak, jadi preview di sini match dengan yang bakal dihitung ulang server.
  const taxableBase = Math.max(subtotal - discountNum, 0)
  const taxAmount = taxableBase * taxRate
  const total = taxableBase + taxAmount

  const mutation = useMutation({
    mutationFn: async () => {
      const details: InvoiceDetailInput[] = rows
        .filter((r) => r.item_id !== null)
        .map((r) => ({
          item_id: r.item_id as number,
          unit_id: r.unit_id,
          quantity: Number(r.quantity) || 0,
          unit_price: Number(r.unit_price) || 0,
        }))
      const body = {
        warehouse_id: warehouseId as number,
        contact_id: contactId,
        invoice_date: invoiceDate,
        due_date: dueDate || null,
        tax_rate: taxRate,
        discount_amount: discountNum,
        notes: notes.trim() || null,
        ...(kind === 'purchase' ? { supplier_invoice_number: supplierInvoiceNo.trim() || null } : {}),
        reversal_of_invoice_id: isReversal && reversalOfId ? Number(reversalOfId) : null,
        reversal_reason: isReversal ? reversalReason.trim() || null : null,
        details,
      }
      const res = await (isEdit
        ? updateInvoiceByKind(kind, invoiceId as number, body)
        : createInvoiceByKind(kind, body))
      let uploadError: string | null = null
      if (kind === 'purchase' && supplierFile) {
        try {
          await uploadSupplierInvoiceFile(res.data.id, supplierFile)
        } catch (err) {
          uploadError = getErrorMessage(err)
        }
      }
      return { res, uploadError }
    },
    onSuccess: ({ res, uploadError }) => {
      queryClient.invalidateQueries({ queryKey: [kind] })
      toast.show(isEdit ? t('{title} berhasil diupdate.', { title }) : t('{title} berhasil dibuat.', { title }), 'success')
      if (uploadError) {
        toast.show(t('PDF invoice supplier belum terunggah: {uploadError}. Unggah ulang dari halaman detail.', { uploadError }), 'error')
      }
      navigate(`${basePath}/${res.data.id}`)
    },
    onError: (err) => {
      toast.show(getErrorMessage(err), 'error')
    },
  })

  // Scan barcode (§18) — item yang sama nambah qty (bukan bikin baris baru), baris kosong yang
  // ada diisi duluan sebelum bikin baris baru, harga jual dari master data langsung diisikan ke
  // Unit Price (bisa diedit manual kalau perlu) — meniru alur real POS: scan-scan-scan, harga
  // udah kepasang otomatis.
  // Barcode satuan tambahan (mis. barcode DUS) langsung menambah 1 DUS, bukan 1 PCS.
  function addScannedItem(item: Item, scannedUnit: ItemUnit | null = null) {
    const unitId = scannedUnit?.id ?? null
    setRows((prev) => {
      const existingIdx = prev.findIndex((r) => r.item_id === item.id && r.unit_id === unitId)
      if (existingIdx !== -1) {
        const updated = [...prev]
        const row = updated[existingIdx]
        updated[existingIdx] = { ...row, quantity: String((Number(row.quantity) || 0) + 1) }
        return updated
      }
      const emptyIdx = prev.findIndex((r) => r.item_id === null)
      const filledRow: DetailRow = {
        key: emptyIdx !== -1 ? prev[emptyIdx].key : rowKeySeq++,
        item_id: item.id,
        unit_id: unitId,
        quantity: '1',
        unit_price: defaultSellingPrice(item, unitId),
      }
      if (emptyIdx !== -1) {
        const updated = [...prev]
        updated[emptyIdx] = filledRow
        return updated
      }
      return [...prev, filledRow]
    })
    toast.show(
      t('{sku} — {name} ditambahkan.', { sku: item.sku, name: scannedUnit ? `${item.name} (${scannedUnit.name})` : item.name }),
      'success',
    )
  }

  const scanMutation = useMutation({
    mutationFn: (barcode: string) => getItemByBarcode(barcode, warehouseId as number),
    onSuccess: (res) => {
      addScannedItem(res.data, res.data.scanned_unit ?? null)
      setBarcodeInput('')
    },
    onError: (err, barcode) => {
      if (err instanceof ApiError && err.status === 404) {
        setBarcodeInput('')
        // Backend nolak 403 create item buat role yang bukan super-admin/admin-bu/purchasing
        // (§5 WRITE_MATRIX, sama gating kayak `ItemPicker` di Fase 18) — jangan buka form yang
        // ujungnya cuma bakal ditolak, kasih tahu langsung.
        if (canCreateItem) {
          setNotFoundBarcode(barcode)
        } else {
          toast.show(t('Barcode belum terdaftar. Minta admin-bu/purchasing daftarkan item ini.'), 'error')
        }
      } else {
        toast.show(getErrorMessage(err), 'error')
      }
    },
  })

  // Bukan `<form onSubmit>` terpisah SENGAJA — input ini duduk di dalam `<form>` besar milik
  // halaman, dan `<form>` bersarang itu HTML tidak valid (lihat catatan Fase 18 di
  // `Modal.tsx`/`ItemPicker.tsx`). Enter di sini ditangkap manual + `preventDefault()` biar tidak
  // ikut men-trigger submit form utama.
  function submitScan() {
    const code = barcodeInput.trim()
    if (!code) return
    if (!warehouseId) {
      toast.show(t('Pilih warehouse dulu sebelum scan barcode.'), 'error')
      return
    }
    scanMutation.mutate(code)
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!warehouseId) {
      toast.show(t('Warehouse wajib dipilih.'), 'error')
      return
    }
    const validRows = rows.filter((r) => r.item_id !== null && Number(r.quantity) > 0)
    if (validRows.length === 0) {
      toast.show(t('Minimal 1 baris item dengan quantity valid.'), 'error')
      return
    }
    if (isReversal && !reversalReason.trim()) {
      toast.show(t('Alasan reversal wajib diisi.'), 'error')
      return
    }
    if (discountNum > subtotal) {
      toast.show(t('Diskon tidak boleh melebihi subtotal.'), 'error')
      return
    }
    mutation.mutate()
  }

  function updateRow(key: number, patch: Partial<DetailRow>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  }

  function removeRow(key: number) {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev))
  }

  if (isEdit && loadingExisting) {
    return <p className="text-sm text-slate-400">{t('Memuat data...')}</p>
  }

  // Purchase yang sudah dibayar / diajukan ke gudang terkunci: totalnya sudah jadi dasar pembayaran.
  const purchaseLocked =
    kind === 'purchase' &&
    !!existing &&
    (!!existing.data.receipt_status || Number(existing.data.paid_amount ?? 0) > 0)

  if (isEdit && existing && purchaseLocked) {
    return (
      <div>
        <p className="text-sm text-red-600">
          {t('Purchase ini sudah dibayar atau sudah diajukan ke gudang, jadi tidak bisa diedit lagi. Batalkan lalu buat purchase baru bila ada yang keliru.')}
        </p>
        <Link to={`${basePath}/${invoiceId}`} className="mt-2 inline-block text-sm text-blue-600 hover:underline">
          {t('← Kembali ke detail')}
        </Link>
      </div>
    )
  }

  if (isEdit && existing && existing.data.status !== 'DRAFT') {
    return (
      <div>
        <p className="text-sm text-red-600">
          {t('Dokumen ini berstatus')} <strong>{existing.data.status}</strong> {t('dan tidak bisa diedit lagi.')}
        </p>
        <Link to={`${basePath}/${invoiceId}`} className="mt-2 inline-block text-sm text-blue-600 hover:underline">
          {t('← Kembali ke detail')}
        </Link>
      </div>
    )
  }

  return (
    <div>
      <Link to={basePath} className="text-sm text-blue-600 hover:underline">
        {t('← Kembali ke daftar {title}', { title: title.toLowerCase() })}
      </Link>
      <h1 className="mt-2 mb-6 text-xl font-semibold text-slate-900">
        {isEdit ? t('Edit {title}', { title }) : t('Tambah {title}', { title })}
      </h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <WarehouseSelect
            label={t('Warehouse')}
            required
            placeholder={t('-- pilih warehouse --')}
            value={warehouseId}
            onChange={setWarehouseId}
          />
          <ContactSelect
            label={kind === 'sales' ? t('Customer (opsional)') : t('Supplier (opsional)')}
            type={contactType}
            value={contactId}
            onChange={setContactId}
          />
          <TextField
            label={t('Tanggal Invoice')}
            type="date"
            required
            value={invoiceDate}
            onChange={(e) => setInvoiceDate(e.target.value)}
          />
          <TextField label={t('Jatuh Tempo (opsional)')} type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          <TextField
            label={t('Tax Rate (%)')}
            type="number"
            min={0}
            max={100}
            step="0.01"
            value={taxRatePercent}
            onChange={(e) => setTaxRatePercent(e.target.value)}
          />
          <TextField
            label={t('Diskon (nominal, opsional)')}
            type="number"
            min={0}
            max={subtotal}
            value={discountAmount}
            onChange={(e) => setDiscountAmount(e.target.value)}
          />
        </div>

        <TextareaField label={t('Catatan')} value={notes} onChange={(e) => setNotes(e.target.value)} />

        {kind === 'purchase' && (
          <div className="grid gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2">
            <TextField
              label={t('No. Invoice Supplier (opsional)')}
              maxLength={100}
              placeholder={t('mis. INV/2026/10/0042')}
              value={supplierInvoiceNo}
              onChange={(e) => setSupplierInvoiceNo(e.target.value)}
            />
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">{t('PDF Invoice Asli Supplier (opsional)')}</label>
              <input
                type="file"
                accept="application/pdf,.pdf"
                className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-50"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null
                  const problem = file ? validateSupplierInvoiceFile(file) : null
                  setSupplierFileError(problem)
                  setSupplierFile(problem ? null : file)
                  if (problem) e.target.value = ''
                }}
              />
              {supplierFileError && <p className="mt-1 text-xs text-red-600">{supplierFileError}</p>}
              {isEdit && existing?.data.has_supplier_invoice_file && !supplierFile && (
                <p className="mt-1 text-xs text-slate-500">
                  {t('Saat ini:')} {existing.data.supplier_invoice_file_name}{t('. Pilih file baru untuk menggantinya.')}
                </p>
              )}
              <p className="mt-1 text-xs text-slate-400">{t('Hanya PDF, maksimal 10 MB.')}</p>
            </div>
          </div>
        )}

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={isReversal}
              onChange={(e) => setIsReversal(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            {t('Ini adalah dokumen reversal/koreksi')}
          </label>
          {isReversal && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                label={t('ID Invoice Asal')}
                type="number"
                min={1}
                required
                value={reversalOfId}
                onChange={(e) => setReversalOfId(e.target.value)}
              />
              <TextField
                label={t('Alasan Reversal')}
                required
                value={reversalReason}
                onChange={(e) => setReversalReason(e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
          <label className="block text-sm font-medium text-blue-900">{t('Scan Barcode')}</label>
          <input
            type="text"
            value={barcodeInput}
            onChange={(e) => setBarcodeInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                submitScan()
              }
            }}
            disabled={scanMutation.isPending}
            placeholder={t('Arahkan scanner ke sini, atau ketik manual lalu Enter')}
            className="mt-1 block w-full rounded-md border border-blue-300 px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-slate-100"
          />
          <p className="mt-1 text-xs text-blue-700">
            {t('Item ketemu langsung nambah baris (atau nambah qty kalau item-nya sudah ada di daftar di bawah). Belum ada warehouse dipilih? Pilih dulu — stok yang divalidasi khusus warehouse itu.')}
          </p>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">{t('Detail Item')}</h2>
            <button
              type="button"
              onClick={() => setRows((prev) => [...prev, emptyRow()])}
              className="text-sm font-medium text-blue-600 hover:underline"
            >
              {t('+ Tambah Baris')}
            </button>
          </div>

          <div className="space-y-3">
            {rows.map((row) => (
              <div key={row.key} className="grid grid-cols-12 items-end gap-3 rounded-lg border border-slate-200 p-3">
                <div className="col-span-4">
                  <ItemPicker
                    value={row.item_id}
                    onChange={(itemId, item) =>
                      updateRow(row.key, {
                        item_id: itemId,
                        unit_id: null,
                        // Sales: memilih item mengisi Unit Price dengan harga jual item (default, tetap bisa
                        // diedit; edit manual sesudahnya bertahan sampai item diganti). Purchase tidak —
                        // harga beli beda dari harga jual. Mengosongkan item membiarkan harga apa adanya.
                        ...(item && kind === 'sales' ? { unit_price: item.selling_price } : {}),
                      })
                    }
                    allowCreate
                  />
                </div>
                <div className="col-span-2">
                  <UnitSelect
                    itemId={row.item_id}
                    value={row.unit_id}
                    onChange={(unitId, _unit, item) =>
                      updateRow(row.key, {
                        unit_id: unitId,
                        // Sales: harga ikut satuan (harga DUS, bukan harga PCS). Purchase: harga beli
                        // per satuan diisi manual.
                        ...(kind === 'sales' ? { unit_price: defaultSellingPrice(item, unitId) } : {}),
                      })
                    }
                  />
                </div>
                <div className="col-span-1">
                  <TextField
                    label={t('Qty')}
                    type="number"
                    min={0}
                    step="any"
                    value={row.quantity}
                    onChange={(e) => updateRow(row.key, { quantity: e.target.value })}
                  />
                </div>
                <div className="col-span-2">
                  <TextField
                    label={t('Unit Price')}
                    type="number"
                    min={0}
                    value={row.unit_price}
                    onChange={(e) => updateRow(row.key, { unit_price: e.target.value })}
                  />
                </div>
                <div className="col-span-1 pb-2 text-sm text-slate-500">
                  {formatRupiah((Number(row.quantity) || 0) * (Number(row.unit_price) || 0))}
                </div>
                <div className="col-span-1 pb-2 text-right">
                  <button
                    type="button"
                    onClick={() => removeRow(row.key)}
                    disabled={rows.length === 1}
                    className="text-sm text-red-600 hover:underline disabled:opacity-30"
                  >
                    {t('Hapus')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="ml-auto max-w-xs space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
          <p className="text-xs text-slate-400">{t('Preview (dihitung ulang oleh server saat disimpan)')}</p>
          <div className="flex justify-between">
            <span className="text-slate-500">{t('Subtotal')}</span>
            <span>{formatRupiah(subtotal)}</span>
          </div>
          {discountNum > 0 && (
            <div className="flex justify-between text-red-600">
              <span>{t('Diskon')}</span>
              <span>-{formatRupiah(discountNum)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-slate-500">{t('Tax (')}{taxRatePercent || 0}%)</span>
            <span>{formatRupiah(taxAmount)}</span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-1 font-semibold">
            <span>{t('Total')}</span>
            <span>{formatRupiah(total)}</span>
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <Link
            to={basePath}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {t('Batal')}
          </Link>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {mutation.isPending ? t('Menyimpan...') : t('Simpan')}
          </button>
        </div>
      </form>

      {canCreateItem && (
        <ItemFormModal
          open={notFoundBarcode !== null}
          onClose={() => setNotFoundBarcode(null)}
          initialBarcode={notFoundBarcode ?? undefined}
          onCreated={(item) => {
            addScannedItem(item)
            setNotFoundBarcode(null)
          }}
        />
      )}
    </div>
  )
}
