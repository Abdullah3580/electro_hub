import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

import { env } from '@/lib/env'

// Order numbers are sequential, so knowing one must not be enough to view an order.
const cookieName = (orderNo: string) => `eh_order_${orderNo.replace(/[^A-Za-z0-9_-]/g, '')}`

const sign = (orgId: string, orderNo: string) =>
  createHmac('sha256', env.SUPABASE_SERVICE_ROLE_KEY).update(`${orgId}:${orderNo}`).digest('hex')

export async function grantOrderAccess(orgId: string, orderNo: string): Promise<void> {
  const store = await cookies()
  store.set(cookieName(orderNo), sign(orgId, orderNo), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
}

export async function hasOrderAccess(orgId: string, orderNo: string): Promise<boolean> {
  const store = await cookies()
  const got = Buffer.from(store.get(cookieName(orderNo))?.value ?? '')
  const want = Buffer.from(sign(orgId, orderNo))
  return got.length === want.length && timingSafeEqual(got, want)
}
