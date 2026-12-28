import { getAdminClient } from '@/lib/supabase/admin'
import { formatMoney } from '@/lib/money'
import { notify } from '@/lib/notify'

/**
 * The single place that flips a payment to verified. Callers MUST authorise first
 * (manager role, or a gateway-confirmed invoice). actorId is null for webhooks.
 */
export async function verifyPayment(
  orgId: string,
  paymentId: string,
  actorId: string | null,
): Promise<{ ok: true; orderId: string } | { ok: false; error: string }> {
  const admin = getAdminClient()
  const { data: payment, error } = await admin
    .from('payments')
    .update({ status: 'verified', verified_by: actorId, verified_at: new Date().toISOString() })
    .eq('org_id', orgId)
    .eq('id', paymentId)
    .eq('status', 'pending')
    .select('id, order_id, kind, amount, method')
    .single()
  if (error || !payment) return { ok: false, error: 'Payment not found or already processed' }

  const { data: order } = await admin
    .from('orders')
    .select('id, order_no, total, payment_status')
    .eq('org_id', orgId)
    .eq('id', payment.order_id)
    .single()
  if (!order) return { ok: false, error: 'Order not found' }

  const { data } = await admin.from('payments').select('kind, amount').eq('order_id', order.id).eq('status', 'verified')
  const rows = (data ?? []) as { kind: string; amount: number }[]
  const advance = rows.filter((p) => p.kind === 'advance').reduce((s, p) => s + p.amount, 0)
  const intake = rows.filter((p) => p.kind !== 'refund').reduce((s, p) => s + p.amount, 0)
  const paymentStatus = intake >= order.total ? 'paid' : advance > 0 ? 'advance_paid' : order.payment_status

  const { error: orderError } = await admin
    .from('orders')
    .update({ advance_paid: advance, payment_status: paymentStatus })
    .eq('id', order.id)
  if (orderError) return { ok: false, error: orderError.message }

  await admin.from('order_events').insert({
    org_id: orgId,
    order_id: order.id,
    type: 'payment',
    message: `Payment verified: ${payment.kind} ${formatMoney(payment.amount)} via ${payment.method}`,
    data: { paymentId, amount: payment.amount, kind: payment.kind },
    actor_id: actorId,
  })
  await notify(orgId, 'payment_received', {
    title: `Payment verified for ${order.order_no}`,
    body: `${formatMoney(payment.amount)} via ${payment.method}`,
    link: `/admin/orders/${order.id}`,
  })
  return { ok: true, orderId: order.id }
}
