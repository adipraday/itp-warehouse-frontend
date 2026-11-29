import { useQuery } from '@tanstack/react-query'
import { getMySubscription } from '../../api/subscriptions'
import { usePermissions } from '../../auth/permissions'

export const MY_SUBSCRIPTION_KEY = ['subscription', 'me'] as const

/**
 * Langganan company user yang login. Tidak dipanggil untuk super-admin (tidak punya company).
 * Gagal diam-diam (mis. backend lama tanpa endpoint ini): banner cukup tidak tampil.
 */
export function useMySubscription() {
  const { role } = usePermissions()
  return useQuery({
    queryKey: MY_SUBSCRIPTION_KEY,
    queryFn: getMySubscription,
    enabled: !!role && role !== 'super-admin',
    retry: false,
    staleTime: 5 * 60_000,
  })
}
