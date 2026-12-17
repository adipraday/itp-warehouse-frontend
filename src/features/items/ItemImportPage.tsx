import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { WarehouseSelect } from '../../components/WarehouseSelect'
import { SelectField } from '../../components/FormField'
import { useToast } from '../../hooks/useToast'
import { usePermissions } from '../../auth/permissions'
import { ApiError, getErrorMessage } from '../../api/errors'
import { downloadBlob } from '../../utils/download'
import { downloadItemsImportTemplate, exportItems, importItems } from '../../api/items'
import type { ExportFormat } from '../../api/items'
import type { ImportValidationDetail, ItemImportResult } from '../../types/item'
import { useI18n } from '../../i18n/useI18n'

/**
 * Import + export item (§25/§26 frontend-integration-guide.md, 2026-09-14). Halaman terpisah
 * dari `ItemListPage` (bukan modal) — cukup banyak konten penjelasan ("all-or-nothing",
 * "full replace", kolom export sengaja beda dari import) yang butuh ruang, dan bukan aksi cepat
 * sekali klik seperti modal-modal lain di app ini.
 */
export default function ItemImportPage() {
  const { t } = useI18n()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { role, canWrite } = usePermissions()
  // Import (§25) eksplisit nolak super-admin — `400 BU_REQUIRED`, karena tidak ada satu BU
  // tunggal yang jelas jadi tujuan import (super-admin lintas semua BU/company). Export TIDAK
  // punya pembatasan yang sama (tidak didokumentasikan), jadi section itu tetap tampil normal.
  // Import juga MENAMBAH/mengubah item, jadi ikut aturan data master item (backend 2026-10-12): hanya
  // admin-bu dan purchasing. Export tetap boleh untuk yang bisa membuka halaman ini.
  const canImport = role !== 'super-admin' && canWrite('items')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [importResult, setImportResult] = useState<ItemImportResult | null>(null)
  const [validationErrors, setValidationErrors] = useState<ImportValidationDetail[] | null>(null)

  const [exportFormat, setExportFormat] = useState<ExportFormat>('csv')
  const [exportWarehouseId, setExportWarehouseId] = useState<number | null>(null)

  const importMutation = useMutation({
    mutationFn: (file: File) => importItems(file),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['items'] })
      queryClient.invalidateQueries({ queryKey: ['inbounds'] })
      setImportResult(res.data)
      setValidationErrors(null)
      setSelectedFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      toast.show(t('Import berhasil.'), 'success')
    },
    onError: (err) => {
      setImportResult(null)
      // Validasi per-baris ditampilkan sebagai tabel (§25: "jangan cuma tampilkan message di
      // level atas, detail per barisnya yang paling berguna") — bukan toast generik.
      if (err instanceof ApiError && err.code === 'IMPORT_VALIDATION_FAILED') {
        setValidationErrors(err.details as ImportValidationDetail[])
      } else {
        setValidationErrors(null)
        toast.show(getErrorMessage(err), 'error')
      }
    },
  })

  const templateMutation = useMutation({
    mutationFn: (format: ExportFormat) => downloadItemsImportTemplate(format),
    onSuccess: ({ blob, filename }, format) => {
      downloadBlob(blob, filename ?? `items-import-template.${format}`)
    },
    onError: (err) => toast.show(getErrorMessage(err), 'error'),
  })

  const exportMutation = useMutation({
    mutationFn: () => exportItems({ format: exportFormat, warehouse_id: exportWarehouseId ?? undefined }),
    onSuccess: ({ blob, filename }) => {
      downloadBlob(blob, filename ?? `items-export.${exportFormat}`)
      toast.show(t('Export berhasil diunduh.'), 'success')
    },
    onError: (err) => toast.show(getErrorMessage(err), 'error'),
  })

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setSelectedFile(e.target.files?.[0] ?? null)
    setImportResult(null)
    setValidationErrors(null)
  }

  function handleImportSubmit() {
    if (!selectedFile) {
      toast.show(t('Pilih file CSV/.xlsx dulu.'), 'error')
      return
    }
    importMutation.mutate(selectedFile)
  }

  return (
    <div>
      <Link to="/items" className="text-sm text-blue-600 hover:underline">
        {t('← Kembali ke daftar item')}
      </Link>
      <h1 className="mt-2 mb-6 text-xl font-semibold text-slate-900">{t('Import & Export Item')}</h1>

      {!canImport && (
        <div className="mb-6 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          {role === 'super-admin'
            ? t('Import butuh akun dengan BU tunggal (admin-bu/purchasing) — super-admin lintas semua BU jadi tidak ada tujuan import yang jelas.')
            : t('Hanya admin-bu dan purchasing yang boleh menambah atau mengubah item, termasuk lewat import.')}{' '}
          {t('Bagian Export di bawah tetap bisa dipakai.')}
        </div>
      )}

      {canImport && (
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-slate-700">{t('Import Item + Stok Awal')}</h2>
        <p className="mt-1 text-sm text-slate-500">
          {t('Upload file CSV/.xlsx buat bikin atau update banyak item sekaligus — opsional langsung isi stok awal per warehouse (otomatis jadi dokumen Barang Masuk COMPLETED, bukan angka yang muncul tanpa jejak). Maks 5000 baris, 10MB.')}
        </p>

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => templateMutation.mutate('csv')}
            disabled={templateMutation.isPending}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {t('Download Template CSV')}
          </button>
          <button
            type="button"
            onClick={() => templateMutation.mutate('xlsx')}
            disabled={templateMutation.isPending}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {t('Download Template XLSX')}
          </button>
        </div>

        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <p className="font-medium">{t('Penting sebelum upload:')}</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            <li>{t('Ada 1 baris aja yang salah → SELURUH file ditolak, tidak ada yang ke-import sebagian.')}</li>
            <li>
              {t('Update ke item yang sudah ada itu')} <strong>{t('full replace')}</strong> {t('— kolom yang dikosongkan di file akan ikut ter-reset ke default, bukan dibiarkan seperti semula.')}
            </li>
            <li>{t('Satu SKU cuma boleh muncul sekali per file.')}</li>
          </ul>
        </div>

        <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          <p className="font-medium text-slate-700">{t('Kolom satuan & desimal (opsional):')}</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            <li>
              <code>satuan_2</code>, <code>isi_2</code>, <code>barcode_2</code>, <code>harga_2</code>{' '}
              {t('sampai')} <code>_4</code>{' '}
              {t('— maks 3 satuan tambahan. Isi = jumlah satuan dasar per satuan itu (mis. DUS isi 24). Harga kosong = harga dasar × isi.')}
            </li>
            <li>{t('Satuan dicocokkan lewat namanya: yang sudah ada di-update, yang baru ditambah, yang tidak ditulis di file tetap dipertahankan (tidak dihapus).')}</li>
            <li>
              <code>boleh_desimal</code>{' '}
              {t('= ya / tidak, untuk barang kg/liter. Kalau kosong, pengaturan item yang sudah ada tidak berubah. Qty desimal ditulis pakai titik, mis. 2.5.')}
            </li>
          </ul>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx"
            onChange={handleFileChange}
            className="text-sm text-slate-700"
          />
          <button
            type="button"
            onClick={handleImportSubmit}
            disabled={!selectedFile || importMutation.isPending}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {importMutation.isPending ? t('Mengimpor...') : t('Upload & Import')}
          </button>
        </div>

        {importResult && (
          <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            <p className="font-medium">{t('Import berhasil:')}</p>
            <ul className="mt-1 space-y-0.5">
              <li>{importResult.rows_processed} {t('baris diproses')}</li>
              <li>{importResult.items_created} {t('item baru dibuat')}</li>
              <li>{importResult.items_updated} {t('item di-update')}</li>
              {(importResult.units_created ?? 0) + (importResult.units_updated ?? 0) > 0 && (
                <li>
                  {importResult.units_created ?? 0} {t('satuan baru')}, {importResult.units_updated ?? 0} {t('satuan di-update')}
                </li>
              )}
              <li>{importResult.warehouses_stocked} {t('warehouse ke-isi stok')}</li>
            </ul>
            {importResult.inbound_ids.length > 0 && (
              <p className="mt-2">
                {t('Dokumen barang masuk yang otomatis dibuat:')}{' '}
                {importResult.inbound_ids.map((id, i) => (
                  <span key={id}>
                    {i > 0 && ', '}
                    <Link to={`/inbounds/${id}`} className="underline">
                      #{id}
                    </Link>
                  </span>
                ))}
              </p>
            )}
          </div>
        )}

        {validationErrors && validationErrors.length > 0 && (
          <div className="mt-4">
            <p className="text-sm font-medium text-red-700">
              {validationErrors.length} {t('baris gagal validasi — perbaiki file lalu upload ulang dari awal (tidak ada yang ke-import sebagian).')}
            </p>
            <div className="mt-2 overflow-x-auto rounded-md border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {t('No. Baris')}
                    </th>
                    <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {t('Pesan Error')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {validationErrors.map((d, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2 text-slate-700">{d.row}</td>
                      <td className="px-3 py-2 text-slate-700">{d.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
      )}

      <div className="mt-6 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-slate-700">{t('Export Item')}</h2>
        <p className="mt-1 text-sm text-slate-500">
          {t('Unduh data item saat ini — kolom-nya sengaja beda dari kolom Import (tidak ada')}{' '}
          <code>{t('quantity')}</code>/<code>{t('unit_cost')}</code>{t('), jadi export-lalu-reimport-langsung')}
          <strong> {t('aman')}</strong>{t(', tidak bikin stok dobel keitung.')}
        </p>

        <div className="mt-3 grid grid-cols-1 gap-4 sm:max-w-md sm:grid-cols-2">
          <SelectField
            label={t('Format')}
            value={exportFormat}
            onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
          >
            <option value="csv">{t('CSV')}</option>
            <option value="xlsx">{t('XLSX')}</option>
          </SelectField>
          <WarehouseSelect
            label={t('Warehouse (opsional)')}
            placeholder={t('Semua warehouse')}
            value={exportWarehouseId}
            onChange={setExportWarehouseId}
          />
        </div>

        <button
          type="button"
          onClick={() => exportMutation.mutate()}
          disabled={exportMutation.isPending}
          className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {exportMutation.isPending ? t('Mengunduh...') : t('Export')}
        </button>

        {exportWarehouseId != null && (
          <p className="mt-2 text-xs text-slate-400">
            {t('Kolom stok di file ini ("Stok Saat Ini") cuma buat referensi — namanya sengaja beda dari kolom yang dikenali Import, jadi tetap aman kalau file ini di-upload balik tanpa diedit.')}
          </p>
        )}
      </div>
    </div>
  )
}
