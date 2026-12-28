import { notFound } from 'next/navigation'

import { type Lang } from '@/lib/i18n'
import { mediaUrl } from '@/lib/media-url'
import { getOrgSettings, settingStr } from '@/lib/settings'
import { getAnonClient } from '@/lib/supabase/anon'
import type { PageProps } from '@/lib/types'
import type { Product, ProductVariant } from '@/types/db'

import { getStoreOrg } from '@/components/store/get-store-org'
import { ProductDetails } from '@/components/store/product-details'
import { ReviewsSection } from '@/components/store/reviews-section'

export const dynamic = 'force-dynamic'

interface ImageJoinRow {
  id: string
  position: number
  variant_id: string | null
  media: { path: string } | { path: string }[] | null
}

export default async function ProductPage({ params }: PageProps<{ org: string; slug: string }>) {
  const { org: orgSlug, slug } = await params
  const org = await getStoreOrg(orgSlug)
  if (!org) notFound()

  const settings = await getOrgSettings(org.id)
  const lang = settingStr(settings, 'localization.language') as Lang

  const supabase = getAnonClient()
  const { data: productRow } = await supabase
    .from('products')
    // Explicit columns: cost_price is not readable by the public (migration 0005).
    .select(
      'id, org_id, name, slug, description, brand, category_id, status, price, compare_at_price, sku, barcode, hs_code, track_stock, stock_qty, low_stock_threshold, allow_backorder, weight_grams, tags, attributes, seo, is_featured, position, created_at, updated_at',
    )
    .eq('org_id', org.id)
    .eq('slug', slug)
    .eq('status', 'active')
    .maybeSingle()

  if (!productRow) notFound()
  const product = productRow as Product

  const [{ data: variantRows }, { data: imageRows }] = await Promise.all([
    supabase
      .from('product_variants')
      .select('*')
      .eq('org_id', org.id)
      .eq('product_id', product.id)
      .order('position', { ascending: true }),
    supabase
      .from('product_images')
      .select('id, position, variant_id, media:media_id(path)')
      .eq('org_id', org.id)
      .eq('product_id', product.id)
      .order('position', { ascending: true }),
  ])

  const variants = (variantRows ?? []) as ProductVariant[]

  const productImages = ((imageRows ?? []) as unknown as ImageJoinRow[])
    .map((row) => {
      const media = Array.isArray(row.media) ? row.media[0] : row.media
      return media?.path
        ? { url: mediaUrl(media.path), variantId: row.variant_id }
        : null
    })
    .filter((image): image is { url: string; variantId: string | null } => image !== null)

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-8 sm:px-6">
      <ProductDetails
        product={product}
        variants={variants}
        images={productImages}
        lang={lang}
      />

      <ReviewsSection orgId={org.id} orgSlug={org.slug} productId={product.id} />
    </div>
  )
}
