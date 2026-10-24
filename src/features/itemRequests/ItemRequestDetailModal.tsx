import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Modal } from '../../components/Modal'
import { StatusBadge } from '../../components/StatusBadge'
import { TextareaField } from '../../components/FormField'
import { useToast } from '../../hooks/useToast'
import { getErrorMessage } from '../../api/errors'
import { cancelItemRequest, changeItemRequestStatus, getItemRequest } from '../../api/itemRequests'
import { usePermissions } from '../../auth/permissions'
import { formatTimestamp } from '../../utils/date'
import { useI18n } from '../../i18n/useI18n'

interface ItemRequestDetailModalProps {
  requestId: number | null
  onClose: () => void
}

type NoteAction = 'REJECTED' | 'CANCELLED'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-3 py-1.5 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="col-span-2 text-slate-900">{children}</dd>
    </div>
  )
}

export function ItemRequestDetailModal({ requestId, onClose }: ItemRequestDetailModalProps) {
  const { t } = useI18n()
  const { userId, canHandleItemRequests } = usePermissions()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [noteAction, setNoteAction] = useState<NoteAction | null>(null)
  const [note, setNote] = useState('')

  const open = requestId !== null
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['item-requests', 'detail', requestId],
    queryFn: () => getItemRequest(requestId as number),
    enabled: open,
  })
  const request = data?.data

  useEffect(() => {
    setNoteAction(null)
    setNote('')
  }, [requestId])

  const mutation = useMutation({
    mutationFn: async (action: 'IN_PROGRESS' | 'FULFILLED' | 'REJECTED' | 'CANCELLED') => {
      const text = note.trim()
      return action === 'CANCELLED'
        ? cancelItemRequest(requestId as number, text)
        : changeItemRequestStatus(requestId as number, action, text)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['item-requests'] })
      toast.show(t('Permintaan diperbarui.'), 'success')
      setNoteAction(null)
      setNote('')
    },
    onError: (err) => toast.show(getErrorMessage(err), 'error'),
  })

  const active = request?.status === 'OPEN' || request?.status === 'IN_PROGRESS'
  const isHandler = canHandleItemRequests()
  const isRequester = !!request && request.requested_by != null && request.requested_by === userId
  // Peminta hanya boleh menarik permintaannya selama belum disentuh gudang; gudang boleh kapan saja.
  const canCancel = !!request && active && (isHandler || (isRequester && request.status === 'OPEN'))
  const rejectNeedsNote = noteAction === 'REJECTED' && !note.trim()

  return (
    <Modal open={open} onClose={onClose} title={request ? request.request_number : t('Permintaan Barang')}>
      {isLoading && <p className="text-sm text-slate-500">{t('Memuat...')}</p>}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      {request && (
        <div>
          <div className="mb-3 flex items-start justify-between gap-3">
            <h3 className="text-base font-semibold text-slate-900">{request.subject}</h3>
            <StatusBadge status={request.status} />
          </div>

          <p className="whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800">
            {request.description}
          </p>

          <dl className="mt-3 divide-y divide-slate-100">
            <Row label={t('Peminta')}>{request.requester_name ?? '-'}</Row>
            <Row label={t('Diajukan')}>{formatTimestamp(request.created_at)}</Row>
            <Row label={t('Gudang tujuan')}>{request.warehouse_name ?? t('Gudang mana saja')}</Row>
            <Row label={t('Sumber')}>{request.source === 'app' ? t('Aplikasi') : request.source}</Row>
            {request.external_ref && <Row label={t('Referensi eksternal')}>{request.external_ref}</Row>}
            {request.handled_at && <Row label={t('Terakhir ditangani')}>{formatTimestamp(request.handled_at)}</Row>}
            {request.response_note && <Row label={t('Catatan gudang')}>{request.response_note}</Row>}
          </dl>

          {noteAction && (
            <div className="mt-4">
              <TextareaField
                label={noteAction === 'REJECTED' ? t('Alasan penolakan (wajib)') : t('Alasan pembatalan (opsional)')}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                autoFocus
              />
            </div>
          )}

          {active && (
            <div className="mt-5 flex flex-wrap justify-end gap-3">
              {noteAction ? (
                <>
                  <button
                    type="button"
                    onClick={() => setNoteAction(null)}
                    disabled={mutation.isPending}
                    className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {t('Kembali')}
                  </button>
                  <button
                    type="button"
                    onClick={() => mutation.mutate(noteAction)}
                    disabled={mutation.isPending || rejectNeedsNote}
                    className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {noteAction === 'REJECTED' ? t('Tolak Permintaan') : t('Batalkan Permintaan')}
                  </button>
                </>
              ) : (
                <>
                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => setNoteAction('CANCELLED')}
                      className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {t('Batalkan')}
                    </button>
                  )}
                  {isHandler && (
                    <>
                      <button
                        type="button"
                        onClick={() => setNoteAction('REJECTED')}
                        className="rounded-md border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                      >
                        {t('Tolak')}
                      </button>
                      {request.status === 'OPEN' && (
                        <button
                          type="button"
                          onClick={() => mutation.mutate('IN_PROGRESS')}
                          disabled={mutation.isPending}
                          className="rounded-md border border-blue-300 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                        >
                          {t('Proses')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => mutation.mutate('FULFILLED')}
                        disabled={mutation.isPending}
                        className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {t('Tandai Terpenuhi')}
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
