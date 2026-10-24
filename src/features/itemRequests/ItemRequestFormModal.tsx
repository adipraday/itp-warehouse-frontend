import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Modal } from '../../components/Modal'
import { TextareaField } from '../../components/FormField'
import { WarehouseSelect } from '../../components/WarehouseSelect'
import { useToast } from '../../hooks/useToast'
import { getErrorMessage } from '../../api/errors'
import { createItemRequest } from '../../api/itemRequests'
import { useAuth } from '../../auth/useAuth'
import { useI18n } from '../../i18n/useI18n'

interface ItemRequestFormModalProps {
  open: boolean
  onClose: () => void
}

// Kebutuhan ditulis bebas di deskripsi (satu-satunya kolom wajib); gudang tujuan boleh dikosongkan
// (= gudang mana saja di BU). Subjek dibuat backend dari baris pertama deskripsi; peminta diambil dari
// akun yang login.
export function ItemRequestFormModal({ open, onClose }: ItemRequestFormModalProps) {
  const { t } = useI18n()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [description, setDescription] = useState('')
  const [warehouseId, setWarehouseId] = useState<number | null>(null)

  useEffect(() => {
    if (open) {
      setDescription('')
      setWarehouseId(null)
    }
  }, [open])

  const mutation = useMutation({
    mutationFn: () => createItemRequest({ description: description.trim(), requester_name: user?.name ?? null, warehouse_id: warehouseId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['item-requests'] })
      toast.show(t('Permintaan barang terkirim ke gudang.'), 'success')
      onClose()
    },
    onError: (err) => toast.show(getErrorMessage(err), 'error'),
  })

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (description.trim()) mutation.mutate()
  }

  return (
    <Modal open={open} onClose={onClose} title={t('Ajukan Permintaan Barang')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <WarehouseSelect
          label={t('Gudang tujuan')}
          scope="bu"
          placeholder={t('Gudang mana saja')}
          value={warehouseId}
          onChange={setWarehouseId}
        />
        <TextareaField
          label={t('Deskripsi kebutuhan')}
          required
          rows={6}
          maxLength={5000}
          autoFocus
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('mis. Butuh 20 dus kardus ukuran L untuk acara Jumat')}
        />
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={mutation.isPending}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {t('Batal')}
          </button>
          <button
            type="submit"
            disabled={!description.trim() || mutation.isPending}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {mutation.isPending ? t('Mengirim...') : t('Kirim Permintaan')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
