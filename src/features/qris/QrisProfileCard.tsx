import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QRCodeSVG } from 'qrcode.react'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { Modal } from '../../components/Modal'
import { useToast } from '../../hooks/useToast'
import { getErrorMessage } from '../../api/errors'
import { deleteQrisProfile, getWarehouseQris, listQrisProfiles, previewQris, saveQrisProfile } from '../../api/qris'
import { readQrFromImage } from '../../utils/qrisImage'
import { usePermissions } from '../../auth/permissions'
import type { QrisPreview, QrisProfile } from '../../types/qris'
import { useI18n } from '../../i18n/useI18n'

interface QrisProfileCardProps {
  // Angka = QRIS khusus warehouse itu. null = QRIS default business unit (`buId`).
  warehouseId: number | null
  buId?: number | null
}

// QRIS statis toko (docs/desain-qris.md Fase 1). Admin mengunggah foto/screenshot stiker QRIS;
// QR dibaca di browser, backend memeriksa isinya dan membaca nama merchant, lalu admin memastikan
// itu QRIS tokonya sebelum disimpan. Yang disimpan cuma isi QR, bukan gambarnya.
export function QrisProfileCard({ warehouseId, buId = null }: QrisProfileCardProps) {
  const { t } = useI18n()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { canWrite } = usePermissions()
  const fileInput = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ qrString: string; preview: QrisPreview } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [reading, setReading] = useState(false)
  const isDefault = warehouseId == null

  const { data: profile, isLoading } = useQuery({
    queryKey: ['qris-profiles', isDefault ? 'bu' : 'warehouse', warehouseId ?? buId],
    queryFn: async (): Promise<QrisProfile | null> => {
      if (!isDefault) return (await getWarehouseQris(warehouseId)).data
      const { data } = await listQrisProfiles(buId != null ? { bu_id: buId } : undefined)
      return data.find((row) => row.warehouse_id == null) ?? null
    },
  })

  const own = profile != null && (isDefault || profile.warehouse_id === warehouseId)
  const canEdit = canWrite('qris-profiles')

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ['qris-profiles'] })
  }

  const saveMutation = useMutation({
    mutationFn: (qrString: string) =>
      saveQrisProfile({ warehouse_id: warehouseId, ...(isDefault && buId != null ? { bu_id: buId } : {}), qr_string: qrString }),
    onSuccess: () => {
      toast.show(t('QRIS toko disimpan.'), 'success')
      setPending(null)
      refresh()
    },
    onError: (err) => toast.show(getErrorMessage(err), 'error'),
  })

  const deleteMutation = useMutation({
    mutationFn: () => deleteQrisProfile(profile!.id),
    onSuccess: () => {
      setConfirmDelete(false)
      refresh()
    },
    onError: (err) => toast.show(getErrorMessage(err), 'error'),
  })

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setReading(true)
    try {
      const qrString = await readQrFromImage(file)
      if (!qrString) {
        toast.show(t('QR tidak terbaca. Coba foto yang lebih jelas dan lurus, atau screenshot QRIS dari aplikasi bank.'), 'error')
        return
      }
      const { data } = await previewQris(qrString)
      setPending({ qrString, preview: data })
    } catch (err) {
      toast.show(getErrorMessage(err), 'error')
    } finally {
      setReading(false)
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      {isLoading ? (
        <p className="text-sm text-slate-500">{t('Memuat...')}</p>
      ) : profile == null ? (
        <p className="text-sm text-slate-500">
          {isDefault
            ? t('Belum ada QRIS default. Warehouse tanpa QRIS sendiri akan mencatat pembayaran QRIS secara manual.')
            : t('Belum ada QRIS. Kasir mencatat pembayaran QRIS secara manual.')}
        </p>
      ) : (
        <div className="flex items-start gap-4">
          <div className="rounded border border-slate-200 bg-white p-2">
            <QRCodeSVG value={profile.qr_string} size={112} level="M" />
          </div>
          <div className="text-sm">
            <p className="font-semibold text-slate-900">{profile.merchant_name}</p>
            {profile.merchant_city && <p className="text-slate-600">{profile.merchant_city}</p>}
            {profile.nmid && <p className="text-xs text-slate-500">NMID {profile.nmid}</p>}
            <p className="mt-2 text-xs text-slate-500">
              {isDefault
                ? t('Dipakai semua warehouse yang tidak punya QRIS sendiri.')
                : own
                  ? t('QRIS khusus warehouse ini')
                  : t('Memakai QRIS default business unit')}
            </p>
          </div>
        </div>
      )}

      {canEdit && (
        <div className="mt-4 flex flex-wrap gap-2">
          <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={handleFile} />
          <button
            type="button"
            disabled={reading || saveMutation.isPending}
            onClick={() => fileInput.current?.click()}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {reading ? t('Membaca QR...') : own ? t('Ganti QRIS') : t('Unggah Foto QRIS')}
          </button>
          {own && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t('Hapus')}
            </button>
          )}
        </div>
      )}

      <Modal open={pending != null} onClose={() => setPending(null)} title={t('Pakai QRIS ini?')}>
        {pending && (
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <div className="rounded border border-slate-200 bg-white p-2">
                <QRCodeSVG value={pending.qrString} size={112} level="M" />
              </div>
              <div className="text-sm">
                <p className="text-slate-500">{t('QRIS terbaca atas nama:')}</p>
                <p className="font-semibold text-slate-900">{pending.preview.merchant_name}</p>
                {pending.preview.merchant_city && <p className="text-slate-600">{pending.preview.merchant_city}</p>}
                {pending.preview.nmid && <p className="text-xs text-slate-500">NMID {pending.preview.nmid}</p>}
              </div>
            </div>
            <p className="text-sm text-slate-600">{t('Pastikan ini QRIS toko Anda. Uang pembayaran pelanggan akan masuk ke rekening pemilik QRIS ini.')}</p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPending(null)}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {t('Batal')}
              </button>
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate(pending.qrString)}
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saveMutation.isPending ? t('Menyimpan...') : t('Simpan')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        title={t('Hapus QRIS')}
        description={profile ? t('Hapus QRIS {name}?', { name: profile.merchant_name }) : ''}
        danger
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}
