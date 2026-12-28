import { headers } from 'next/headers'

import { getAdminClient } from '@/lib/supabase/admin'

/** Fixed-window limit per client IP, stored in Postgres so it works across instances. */
export async function allowRequest(action: string, max: number, windowSeconds: number): Promise<boolean> {
  const h = await headers()
  const ip = h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  const { data, error } = await getAdminClient().rpc('hit_rate_limit', {
    p_key: `${action}:${ip}`,
    p_max: max,
    p_window: windowSeconds,
  })
  // Fail open (and log) so a missing migration never blocks real customers.
  if (error) console.error('[rate-limit]', error.message)
  return data !== false
}
